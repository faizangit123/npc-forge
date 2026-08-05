import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import ChatInput from './components/ChatInput';
import StatusBar from './components/StatusBar';
import LorePasteModal from './components/LorePasteModal';
import { useChat } from './hooks/useChat';
import { api } from './services/api';
import { Cpu, Menu } from 'lucide-react';

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [loreDocuments, setLoreDocuments] = useState([]);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setIsSidebarCollapsed(true);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const {
    messages, isLoading, streamingContent, streamingTool, streamingMetadata,
    sendMessage, loadConversation, clearChat, conversationId, setConversationId
  } = useChat();

  const refreshConversations = useCallback(async () => {
    const convs = await api.getConversations();
    setConversations(convs || []);
  }, []);

  const refreshLoreDocuments = useCallback(async () => {
    const docs = await api.getLoreDocuments();
    setLoreDocuments(docs || []);
  }, []);

  useEffect(() => {
    refreshConversations();
    refreshLoreDocuments();
  }, [refreshConversations, refreshLoreDocuments]);

  const handleNewChat = () => {
    clearChat();
  };

  const handleSelectConversation = (id) => {
    if (id !== conversationId) {
      loadConversation(id);
    }
  };

  const handleDeleteConversation = async (id) => {
    await api.deleteConversation(id);
    if (id === conversationId) {
      clearChat();
    }
    refreshConversations();
  };

  const handleUploadLore = async (file) => {
    try {
      await api.uploadLoreDocument(file);
      refreshLoreDocuments();
    } catch (e) {
      console.error('Upload failed:', e);
    }
  };

  const handlePasteLore = async (filename, content) => {
    try {
      await api.pasteLoreDocument(filename, content);
      refreshLoreDocuments();
      setIsPasteModalOpen(false);
    } catch (e) {
      console.error('Paste failed:', e);
    }
  };

  const handleDeleteLore = async (id) => {
    await api.deleteLoreDocument(id);
    refreshLoreDocuments();
  };

  const handleSend = async (text, attachments) => {
    await sendMessage(text, attachments);
    setTimeout(refreshConversations, 500);
  };

  const handleRetry = async (payload) => {
    if (payload && payload.text) {
      await sendMessage(payload.text, payload.attachments);
      setTimeout(refreshConversations, 500);
    }
  };

  return (
    <div className={`app-container ${isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar
        conversations={conversations}
        activeConversationId={conversationId}
        loreDocuments={loreDocuments}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onUploadLore={handleUploadLore}
        onPasteLore={() => setIsPasteModalOpen(true)}
        onDeleteLore={handleDeleteLore}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
      />

      <div className="main-content">
        <div className="top-bar">
          <div className="brand">
            <button className="btn-icon mobile-menu-btn" onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}>
              <Menu size={20} />
            </button>
            <Cpu className="brand-icon-svg" size={20} />
            <span className="brand-text">NPC Forge</span>
            <span className="brand-tag">LOCAL AI</span>
          </div>
          <StatusBar />
        </div>

        <ChatWindow
          messages={messages}
          isLoading={isLoading}
          streamingContent={streamingContent}
          streamingTool={streamingTool}
          streamingMetadata={streamingMetadata}
          onRetry={handleRetry}
        />

        <ChatInput
          onSend={handleSend}
          isLoading={isLoading}
        />
      </div>

      <LorePasteModal
        isOpen={isPasteModalOpen}
        onClose={() => setIsPasteModalOpen(false)}
        onSubmit={handlePasteLore}
      />
    </div>
  );
}
