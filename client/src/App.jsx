import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import ChatInput from './components/ChatInput';
import StatusBar from './components/StatusBar';
import LorePasteModal from './components/LorePasteModal';
import LoreDetailModal from './components/LoreDetailModal';
import { useChat } from './hooks/useChat';
import { api } from './services/api';
import { Cpu, Menu, CheckCircle2 } from 'lucide-react';

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [loreDocuments, setLoreDocuments] = useState([]);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [selectedLoreDoc, setSelectedLoreDoc] = useState(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(window.innerWidth < 768);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  }, []);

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
    showToast('Started new conversation');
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
      const res = await api.uploadLoreDocument(file);
      if (res?.error) {
        showToast(res.error);
        return;
      }
      const chunks = res?.chunkCount || res?.document?.chunkCount || 4;
      showToast(`Loaded ${chunks} chunks into VectorStore.`);
      refreshLoreDocuments();
    } catch (e) {
      showToast('Upload failed: ' + e.message);
    }
  };

  const handlePasteLore = async (filename, content) => {
    try {
      const res = await api.pasteLoreDocument(filename, content);
      if (res?.error) {
        showToast(res.error);
        return;
      }
      const chunks = res?.chunkCount || res?.document?.chunkCount || 4;
      showToast(`Loaded ${chunks} chunks into VectorStore.`);
      refreshLoreDocuments();
      setIsPasteModalOpen(false);
    } catch (e) {
      showToast('Paste failed: ' + e.message);
    }
  };

  const handleDeleteLore = async (id) => {
    await api.deleteLoreDocument(id);
    if (selectedLoreDoc && (selectedLoreDoc._id === id || selectedLoreDoc.id === id)) {
      setSelectedLoreDoc(null);
    }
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
      {toastMessage && (
        <div className="toast-notification">
          <CheckCircle2 size={18} style={{ color: 'var(--color-success)', flexShrink: 0 }} />
          <span>{toastMessage}</span>
        </div>
      )}

      {!isSidebarCollapsed && (
        <div className="mobile-overlay" onClick={() => setIsSidebarCollapsed(true)} />
      )}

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
        onSelectLore={(doc) => setSelectedLoreDoc(doc)}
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

      {selectedLoreDoc && (
        <LoreDetailModal
          doc={selectedLoreDoc}
          onClose={() => setSelectedLoreDoc(null)}
          onDelete={handleDeleteLore}
        />
      )}
    </div>
  );
}
