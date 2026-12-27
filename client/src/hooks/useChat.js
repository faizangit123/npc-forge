import { useState, useCallback, useRef, useEffect } from 'react';
import { api } from '../services/api';
import { readChatStream } from '../services/chatStream';

export function useChat() {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [streamingTool, setStreamingTool] = useState(null);
  const [streamingMetadata, setStreamingMetadata] = useState(null);
  const [conversationId, setConversationId] = useState(null);
  const active = useRef(null);

  const resetStream = useCallback(() => {
    setStreamingContent('');
    setStreamingTool(null);
    setStreamingMetadata(null);
  }, []);

  // Ignore late reads and tokens after switching conversations.
  const clearChat = useCallback(() => {
    active.current?.abort();
    active.current = null;
    setIsLoading(false);
    setMessages([]);
    setConversationId(null);
    resetStream();
  }, [resetStream]);

  useEffect(() => () => active.current?.abort(), []);

  const loadConversation = useCallback(async (id) => {
    clearChat();
    const request = new AbortController();
    active.current = request;
    setIsLoading(true);
    setConversationId(id);
    try {
      const data = await api.getConversation(id, request.signal);
      if (active.current === request) setMessages(data.messages);
    } catch (error) {
      if (active.current !== request) return;
      setConversationId(null);
      setMessages([{ _id: 'load-error', role: 'assistant', isError: true,
        content: 'Could not open conversation. ' + error.message }]);
    } finally {
      if (active.current === request) {
        setIsLoading(false);
        active.current = null;
      }
    }
  }, [clearChat]);

  const sendMessage = useCallback(async (text, attachments = []) => {
    if (!text.trim() || active.current) return;
    const request = new AbortController();
    active.current = request;
    // A lore request can include a 90s embedding load followed by 300s of generation.
    const timeout = setTimeout(() => request.abort(), 420000);
    setMessages(prev => [...prev, { role: 'user', content: text, _id: 'user-' + Date.now() }]);
    setIsLoading(true);

    try {
      const response = await api.sendChatMessage(conversationId, text, attachments, request.signal);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Server error ' + response.status);
      }
      if (!response.body) throw new Error('No response body');

      let content = '';
      let toolUsed = null;
      let toolMetadata = {};
      const done = await readChatStream(response.body, (event, data) => {
        if (active.current !== request) return;
        if (event === 'tool') {
          toolUsed = data.tool;
          setStreamingTool(data);
          setConversationId(data.conversationId);
        } else if (event === 'metadata') {
          toolMetadata = data;
          setStreamingMetadata(data);
        } else if (event === 'token') {
          content += data.token;
          setStreamingContent(content);
        }
      });
      if (active.current !== request) return;
      setMessages(prev => [...prev, {
        role: 'assistant', content, toolUsed, toolMetadata, _id: done.messageId
      }]);
    } catch (err) {
      if (active.current !== request) return;
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: request.signal.aborted ? 'The model timed out. Please retry.' : 'Error: ' + err.message,
        isError: true,
        retryPayload: { text, attachments },
        _id: 'error-' + Date.now()
      }]);
    } finally {
      clearTimeout(timeout);
      if (active.current === request) {
        active.current = null;
        resetStream();
        setIsLoading(false);
      }
    }
  }, [conversationId, resetStream]);

  return {
    messages, isLoading, streamingContent, streamingTool, streamingMetadata,
    sendMessage, loadConversation, clearChat, conversationId
  };
}
