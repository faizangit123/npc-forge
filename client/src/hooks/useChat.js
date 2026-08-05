import { useState, useCallback } from 'react';
import { api } from '../services/api';

export function useChat() {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [streamingTool, setStreamingTool] = useState(null);
  const [streamingMetadata, setStreamingMetadata] = useState(null);
  const [conversationId, setConversationId] = useState(null);

  const loadConversation = useCallback(async (id) => {
    setIsLoading(true);
    setConversationId(id);
    try {
      const data = await api.getConversation(id);
      if (data && data.messages) {
        setMessages(data.messages);
      } else {
        setMessages([]);
      }
    } catch (e) {
      console.error('Failed to load conversation:', e);
      setMessages([]);
    }
    setIsLoading(false);
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
    setConversationId(null);
    setStreamingContent('');
    setStreamingTool(null);
    setStreamingMetadata(null);
  }, []);

  const sendMessage = useCallback(async (text, attachments = []) => {
    if (!text.trim() && attachments.length === 0) return;

    const newUserMsg = { role: 'user', content: text, _id: 'user-' + Date.now() };
    setMessages(prev => [...prev, newUserMsg]);
    setIsLoading(true);
    setStreamingContent('');
    setStreamingTool(null);
    setStreamingMetadata(null);

    try {
      const abortController = new AbortController();
      const timeoutId = setTimeout(() => abortController.abort(), 90000);

      const response = await api.sendChatMessage(conversationId, text, attachments, abortController.signal);
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      if (!response.body) throw new Error('No response body');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let currentContent = '';
      let currentTool = null;
      let currentMeta = null;
      let newConvId = conversationId;
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop(); // keep the last potentially incomplete event

        for (const part of parts) {
          const lines = part.split('\n');
          let eventType = null;
          let dataStr = null;

          for (const line of lines) {
            if (line.startsWith('event: ')) {
              eventType = line.slice(7).trim();
            } else if (line.startsWith('data: ')) {
              dataStr = line.slice(6);
            }
          }

          if (!dataStr) continue;

          try {
            const data = JSON.parse(dataStr);

            switch (eventType) {
              case 'tool':
                currentTool = data;
                setStreamingTool(data);
                if (data.conversationId) {
                  newConvId = data.conversationId;
                  setConversationId(data.conversationId);
                }
                break;

              case 'metadata':
                currentMeta = data;
                setStreamingMetadata(data);
                break;

              case 'token':
                currentContent += data.token;
                setStreamingContent(currentContent);
                break;

              case 'done':
                // Finalize the assistant message
                setMessages(prev => [...prev, {
                  role: 'assistant',
                  content: currentContent,
                  toolUsed: currentTool?.tool || null,
                  toolMetadata: currentMeta || {},
                  _id: data.messageId || ('asst-' + Date.now())
                }]);
                if (data.conversationId) {
                  setConversationId(data.conversationId);
                }
                setStreamingContent('');
                setStreamingTool(null);
                setStreamingMetadata(null);
                break;

              case 'error':
                throw new Error(data.error || 'Unknown server error');

              default:
                break;
            }
          } catch (parseErr) {
            // Ignore JSON parse errors for partial chunks
          }
        }
      }

      // If streaming ended without a 'done' event, finalize anyway
      if (currentContent && !messages.find(m => m.content === currentContent)) {
        setMessages(prev => {
          // Only add if no assistant message was added yet
          const lastMsg = prev[prev.length - 1];
          if (lastMsg && lastMsg.role === 'assistant' && lastMsg.content === currentContent) {
            return prev;
          }
          return [...prev, {
            role: 'assistant',
            content: currentContent,
            toolUsed: currentTool?.tool || null,
            toolMetadata: currentMeta || {},
            _id: 'asst-' + Date.now()
          }];
        });
        setStreamingContent('');
        setStreamingTool(null);
        setStreamingMetadata(null);
      }

    } catch (e) {
      console.error('Chat error:', e);
      const isTimeout = e.name === 'AbortError' || e.message?.includes('timeout');
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: isTimeout ? 'Request timed out after 90 seconds. The model might be taking too long to generate.' : `Error: ${e.message}`,
        isError: true,
        retryPayload: { text, attachments },
        _id: 'error-' + Date.now()
      }]);
      setStreamingContent('');
      setStreamingTool(null);
      setStreamingMetadata(null);
    } finally {
      setIsLoading(false);
    }
  }, [conversationId, messages]);

  return {
    messages,
    isLoading,
    streamingContent,
    streamingTool,
    streamingMetadata,
    sendMessage,
    loadConversation,
    clearChat,
    conversationId,
    setConversationId
  };
}
