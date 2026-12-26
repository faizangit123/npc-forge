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

const { inMemoryConversations, inMemoryMessages } = require('../services/memoryStore');

router.post('/', async (req, res) => {
  try {
    let { conversationId, message, attachments = [] } = req.body;
    if (typeof message !== 'string' || !message.trim() || !Array.isArray(attachments) ||
        attachments.some(file => typeof file?.name !== 'string' || !file.name.trim() || typeof file.content !== 'string')) {
      return res.status(400).json({ error: 'Provide a message and named text attachments.' });
    }
    const isDbConnected = mongoose.connection.readyState === 1;

    // Create or update conversation
    if (!conversationId) {
      const title = message.substring(0, 50) + (message.length > 50 ? '...' : '');
      if (isDbConnected) {
        const conv = new Conversation({ title });
        await conv.save();
        conversationId = conv._id.toString();
      } else {
        conversationId = 'mem-conv-' + new mongoose.Types.ObjectId();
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
        if (!mongoose.isObjectIdOrHexString(conversationId) ||
            !await Conversation.findByIdAndUpdate(conversationId, { updatedAt: Date.now() })) {
          return res.status(404).json({ error: 'Conversation not found' });
        }
      } else {
        const conv = inMemoryConversations.get(conversationId);
        if (!conv) return res.status(404).json({ error: 'Conversation not found' });
        conv.updatedAt = new Date();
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
      if (!await Conversation.exists({ _id: conversationId })) {
        await userMessage.deleteOne();
        return res.status(404).json({ error: 'Conversation was deleted.' });
      }
    } else {
      const msgs = inMemoryMessages.get(conversationId) || [];
      msgs.push(userMessageObj);
      inMemoryMessages.set(conversationId, msgs);
    }

    // Keep large file bodies out of history. Older clients also appended the
    // contents to the message, so avoid adding them twice.
    const input = attachments.reduce((text, file) =>
      text.includes(file.content) ? text : text + '\n' + file.content, message);
    const classification = agentRouter.classify(input, attachments);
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
    const context = { vectorStore, embeddingService, ollamaClient, attachments };
    
    let result;
    if (tool === 'general') {
      const system = `You are NPC Forge, an AI assistant for game developers. Keep responses under 80 words.
Your tools: Lore Dialogue, Canon Consistency Checker, Crash Log Analyzer, Balance Outlier Detector.
When greeted, respond warmly in 1-2 sentences and ask how you can help with their game project. Be friendly but brief.`;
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
      result = await selectedTool.execute(tool === 'balance-flagger' ? message : input, context);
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

    let finalContent = '';
    function sendToken(token) {
      finalContent += token;
      res.write(`event: token\ndata: ${JSON.stringify({ token })}\n\n`);
    }
    if (result.stream) {
      if (res.destroyed) { await result.stream.cancel(); return; }
      // A socket closing is not proof that Ollama completed a generation.
      const decoder = new TextDecoder();
      let buffer = '';
      let finished = false;
      function consume(line) {
        if (!line.trim()) return;
        const data = JSON.parse(line);
        if (data.error) throw new Error(data.error);
        if (data.response) sendToken(data.response);
        if (data.done_reason === 'length') throw new Error('Reply reached the model limit. Try a shorter request.');
        if (data.done) finished = true;
      }
      for await (const chunk of result.stream) {
        if (res.destroyed) return;
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) consume(line);
      }
      consume(buffer + decoder.decode());
      if (!finished || !finalContent.trim()) throw new Error('Incomplete response from Ollama. Please retry.');
    } else {
      if (!result.content?.trim()) throw new Error('No answer returned. Please retry.');
      sendToken(result.content);
    }

    if (res.destroyed) return;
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
      if (!await Conversation.exists({ _id: conversationId })) {
        await assistantMessage.deleteOne();
        throw new Error('Conversation was deleted.');
      }
      assistantMessageId = assistantMessage._id;
    } else {
      const msgs = inMemoryMessages.get(conversationId);
      if (!msgs) throw new Error('Conversation was deleted.');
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
