const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const agentRouter = require('../services/agentRouter');
const loreDialogue = require('../tools/loreDialogue');
const loreChecker = require('../tools/loreChecker');
const crashAnalyzer = require('../tools/crashAnalyzer');
const balanceFlagger = require('../tools/balanceFlagger');
const vectorStore = require('../services/vectorStore');
const embeddingService = require('../services/embeddingService');
const ollamaClient = require('../services/ollamaClient');

const TOOLS = {
  'lore-dialogue': loreDialogue,
  'lore-checker': loreChecker,
  'crash-analyzer': crashAnalyzer,
  'balance-flagger': balanceFlagger
};

// In-memory fallback stores when Mongo is disconnected
const inMemoryConversations = new Map();
const inMemoryMessages = new Map();

router.post('/', async (req, res) => {
  try {
    let { conversationId, message, attachments = [] } = req.body;
    const isDbConnected = mongoose.connection.readyState === 1;

    // Create or update conversation
    if (!conversationId) {
      const title = message.substring(0, 50) + (message.length > 50 ? '...' : '');
      if (isDbConnected) {
        const conv = new Conversation({ title });
        await conv.save();
        conversationId = conv._id.toString();
      } else {
        conversationId = 'mem-conv-' + Date.now();
        inMemoryConversations.set(conversationId, {
          _id: conversationId,
          title,
          createdAt: new Date(),
          updatedAt: new Date()
        });
        inMemoryMessages.set(conversationId, []);
      }
    } else {
      if (isDbConnected) {
        await Conversation.findByIdAndUpdate(conversationId, { updatedAt: Date.now() });
      } else {
        const conv = inMemoryConversations.get(conversationId);
        if (conv) conv.updatedAt = new Date();
      }
    }

    // Save user message
    const userMessageObj = {
      _id: 'user-msg-' + Date.now(),
      conversationId,
      role: 'user',
      content: message,
      createdAt: new Date()
    };

    if (isDbConnected) {
      const userMessage = new Message({
        conversationId,
        role: 'user',
        content: message
      });
      await userMessage.save();
    } else {
      const msgs = inMemoryMessages.get(conversationId) || [];
      msgs.push(userMessageObj);
      inMemoryMessages.set(conversationId, msgs);
    }

    // Classify intent
    const classification = agentRouter.classify(message, attachments);
    const { tool, confidence, scores, runnerUp } = classification;

    // Set up SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    // Disable Nagle's algorithm for immediate TCP packet delivery
    if (res.socket) res.socket.setNoDelay(true);

    // Send initial SSE padding comment to force proxy/browser to open the stream
    res.write(`:ok\n\n`);

    // Send tool classification
    res.write(`event: tool\ndata: ${JSON.stringify({ tool, confidence, scores, conversationId })}\n\n`);
    if (typeof res.flush === 'function') res.flush();

    // Execute tool
    const context = { vectorStore, embeddingService, ollamaClient };
    
    let result;
    if (tool === 'general') {
      const system = `You are NPC Forge, an AI co-developer assistant specialized for game developers and narrative designers.
Your features include:
1. Lore-Accurate NPC Dialogue Generation
2. Canon Consistency Checking & Contradiction Auditing
3. Stack Trace & Crash Log Analysis
4. Stat Outlier & Game Balance Detection

When greeted or asked for help, respond warmly as NPC Forge, introducing your specialized game dev capabilities and asking how you can assist with their game project today.`;
      const stream = await ollamaClient.generate({ prompt: message, system, stream: true });
      result = {
        content: null,
        stream,
        retrievalConfidence: {
          avgSimilarity: 0,
          maxSimilarity: 0,
          chunksUsed: 0,
          uniqueDocuments: 0,
          confidenceLevel: 'none',
          suggestion: 'General response - no lore retrieval needed'
        },
        citations: []
      };
    } else {
      const selectedTool = TOOLS[tool];
      if (!selectedTool) {
        throw new Error(`Unknown tool: ${tool}`);
      }
      result = await selectedTool.execute(message, context);
    }

    // Build metadata (everything except stream and content)
    const metadata = { ...result };
    delete metadata.stream;
    delete metadata.content;
    if (runnerUp && runnerUp.score >= 50) {
      metadata.hint = `I also detected ${runnerUp.tool} content. Send it separately for dedicated analysis.`;
    }

    res.write(`event: metadata\ndata: ${JSON.stringify(metadata)}\n\n`);
    if (typeof res.flush === 'function') res.flush();

    // Stream or send content
    let finalContent = '';

    if (result.stream) {
      // Ollama streaming response - pipe through SSE token-by-token
      const reader = result.stream.getReader();
      const decoder = new TextDecoder();
      let streamBuffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          streamBuffer += decoder.decode(value, { stream: true });
          const lines = streamBuffer.split('\n');
          streamBuffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const data = JSON.parse(trimmed);
              if (data.response) {
                finalContent += data.response;
                res.write(`event: token\ndata: ${JSON.stringify({ token: data.response })}\n\n`);
                if (typeof res.flush === 'function') res.flush();
              }
            } catch (e) {
              // Ignore invalid JSON lines
            }
          }
        }

        if (streamBuffer.trim()) {
          try {
            const data = JSON.parse(streamBuffer.trim());
            if (data.response) {
              finalContent += data.response;
              res.write(`event: token\ndata: ${JSON.stringify({ token: data.response })}\n\n`);
              if (typeof res.flush === 'function') res.flush();
            }
          } catch (e) {}
        }
      } catch (streamErr) {
        console.error('Stream error:', streamErr);
        finalContent += '\n[Stream interrupted]';
      }
    } else {
      // Non-streaming response (e.g. lore-checker)
      finalContent = result.content || '';
      const words = finalContent.split(' ');
      for (let i = 0; i < words.length; i += 3) {
        const chunk = words.slice(i, i + 3).join(' ') + (i + 3 < words.length ? ' ' : '');
        res.write(`event: token\ndata: ${JSON.stringify({ token: chunk })}\n\n`);
        if (typeof res.flush === 'function') res.flush();
      }
    }

    // Save assistant message
    let assistantMessageId = 'asst-msg-' + Date.now();
    if (isDbConnected) {
      const assistantMessage = new Message({
        conversationId,
        role: 'assistant',
        content: finalContent,
        toolUsed: tool,
        toolMetadata: metadata
      });
      await assistantMessage.save();
      assistantMessageId = assistantMessage._id;
    } else {
      const msgs = inMemoryMessages.get(conversationId) || [];
      msgs.push({
        _id: assistantMessageId,
        conversationId,
        role: 'assistant',
        content: finalContent,
        toolUsed: tool,
        toolMetadata: metadata,
        createdAt: new Date()
      });
      inMemoryMessages.set(conversationId, msgs);
    }

    // Send done event
    res.write(`event: done\ndata: ${JSON.stringify({ messageId: assistantMessageId, conversationId })}\n\n`);
    res.end();

  } catch (err) {
    console.error('Chat error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    } else {
      res.write(`event: error\ndata: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    }
  }
});

module.exports = router;
