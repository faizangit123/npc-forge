import React, { useState, useEffect, useCallback, useRef } from 'react';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import ChatInput from './components/ChatInput';
import StatusBar from './components/StatusBar';
import LorePasteModal from './components/LorePasteModal';
import LoreDetailModal from './components/LoreDetailModal';
import { useChat } from './hooks/useChat';
import { api } from './services/api';
import { Cpu, Menu, CheckCircle2, AlertCircle } from 'lucide-react';

export default function App() {
  const [draftKey, setDraftKey] = useState(0);
  const [conversations, setConversations] = useState([]);
  const [loreDocuments, setLoreDocuments] = useState([]);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [selectedLoreDoc, setSelectedLoreDoc] = useState(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(window.innerWidth < 768);
  const [toastMessage, setToastMessage] = useState(null);

  const toastTimer = useRef();
  const showToast = useCallback((message, error = false) => {
    clearTimeout(toastTimer.current);
    setToastMessage({ message, error });
    toastTimer.current = setTimeout(() => setToastMessage(null), 5000);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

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
    sendMessage, loadConversation, clearChat, conversationId
  } = useChat();

  const convRequest = useRef(0);
  const loreRequest = useRef(0);
  const selectedId = useRef(null);
  selectedId.current = conversationId;

  const refreshConversations = useCallback(async () => {
    const request = ++convRequest.current;
    try {
      const data = await api.getConversations();
      if (request === convRequest.current) setConversations(data);
    } catch (error) {
      if (request === convRequest.current) showToast('Cannot load conversations. ' + error.message, true);
    }
  }, [showToast]);

  const refreshLoreDocuments = useCallback(async () => {
    const request = ++loreRequest.current;
    try {
      const data = await api.getLoreDocuments();
      if (request === loreRequest.current) setLoreDocuments(data);
    } catch (error) {
      if (request === loreRequest.current) showToast('Cannot load lore. ' + error.message, true);
    }
  }, [showToast]);

  const refreshLists = useCallback(() => {
    refreshConversations();
    refreshLoreDocuments();
  }, [refreshConversations, refreshLoreDocuments]);

  const closeMobileMenu = () => {
    if (window.innerWidth < 768) setIsSidebarCollapsed(true);
  };

  const handleNewChat = () => {
    closeMobileMenu();
    setDraftKey(n => n + 1);
    clearChat();
    showToast('Started new conversation');
  };

  const handleSelectConversation = (id) => {
    closeMobileMenu();
    if (id !== conversationId) {
      setDraftKey(n => n + 1);
      loadConversation(id);
    }
  };

  const handleDeleteConversation = async (id) => {
    try {
      await api.deleteConversation(id);
      if (id === selectedId.current) { setDraftKey(n => n + 1); clearChat(); }
      refreshConversations();
    } catch (error) {
      showToast('Cannot delete conversation. ' + error.message, true);
    }
  };

  const importLore = async (upload) => {
    try {
      const { chunkCount } = await upload();
      showToast('Indexed ' + chunkCount + (chunkCount === 1 ? ' passage.' : ' passages.'));
      refreshLoreDocuments();
      return true;
    } catch (error) {
      showToast('Upload failed. ' + error.message, true);
      return false;
    }
  };

  const handleUploadLore = file => importLore(() => api.uploadLoreDocument(file));
  const handlePasteLore = (filename, content) => importLore(() => api.pasteLoreDocument(filename, content));

  const handleDeleteLore = async (id) => {
    try {
      await api.deleteLoreDocument(id);
      setSelectedLoreDoc(doc => (doc?._id || doc?.id) === id ? null : doc);
      refreshLoreDocuments();
    } catch (error) {
      showToast('Cannot delete document. ' + error.message, true);
    }
  };

  const handleSend = async (text, attachments) => {
    await sendMessage(text, attachments);
    refreshConversations();
  };

  const handleRetry = async (payload) => {
    if (payload && payload.text) {
      await sendMessage(payload.text, payload.attachments);
      refreshConversations();
    }
  };

  return (
    <div className={`app-container ${isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {toastMessage && (
        <div className={toastMessage.error ? 'toast-notification error' : 'toast-notification'} role={toastMessage.error ? 'alert' : 'status'}>
          {toastMessage.error ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{toastMessage.message}</span>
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
            <button aria-label="Toggle sidebar" aria-expanded={!isSidebarCollapsed} className="btn-icon mobile-menu-btn" onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}>
              <Menu size={20} />
            </button>
            <Cpu className="brand-icon-svg" size={20} />
            <span className="brand-text">NPC Forge</span>
            <span className="brand-tag">LOCAL AI</span>
          </div>
          <StatusBar onReady={refreshLists} />
        </div>

        <ChatWindow
          messages={messages}
          isLoading={isLoading}
          streamingContent={streamingContent}
          streamingTool={streamingTool}
          streamingMetadata={streamingMetadata}
          onRetry={handleRetry}
        />

        <ChatInput key={draftKey}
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
