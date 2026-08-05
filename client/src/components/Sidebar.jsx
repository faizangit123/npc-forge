import React, { useState, useRef } from 'react';
import { MessageSquare, Plus, Trash2, BookOpen, UploadCloud, FilePlus, ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react';

export default function Sidebar({
  conversations, activeConversationId, loreDocuments,
  onNewChat, onSelectConversation, onDeleteConversation,
  onUploadLore, onPasteLore, onDeleteLore, onSelectLore, isCollapsed, onToggleCollapse
}) {
  const [isLoreExpanded, setIsLoreExpanded] = useState(true);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      onUploadLore(e.target.files[0]);
    }
    e.target.value = '';
  };

  const getConvId = (conv) => conv._id || conv.id;
  const getDocId = (doc) => doc._id || doc.id;

  const timeAgo = (dateStr) => {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <div className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-toggle-container" style={{ padding: '8px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn-icon" onClick={onToggleCollapse} title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}>
          {isCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
      <div className="sidebar-section" style={{ flex: 2, borderBottom: '1px solid var(--border)' }}>
        <div className="sidebar-header">
          <div className="header-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MessageSquare size={13} />
            <span className="hide-on-collapse">Conversations</span>
          </div>
          <button id="btn-new-chat" onClick={onNewChat} title="New Chat" className="btn-icon">
            <Plus size={15} />
          </button>
        </div>
        <div className="sidebar-list">
          {conversations.map(conv => {
            const cid = getConvId(conv);
            return (
              <div
                key={cid}
                className={`list-item ${cid === activeConversationId ? 'active' : ''}`}
                onClick={() => onSelectConversation(cid)}
              >
                <div className="list-item-content hide-on-collapse">
                  <span className="list-item-title">{conv.title || 'New Conversation'}</span>
                  <span className="list-item-meta">{timeAgo(conv.updatedAt || conv.createdAt)}</span>
                </div>
                {!isCollapsed && (
                  <button
                    className="btn-delete"
                    onClick={(e) => { e.stopPropagation(); onDeleteConversation(cid); }}
                    title="Delete conversation"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            );
          })}
          {conversations.length === 0 && (
            <div className="list-empty">No conversations yet</div>
          )}
        </div>
      </div>

      <div className="sidebar-section" style={{ flex: 1 }}>
        <div
          className="sidebar-header"
          style={{ cursor: 'pointer' }}
          onClick={() => !isCollapsed && setIsLoreExpanded(!isLoreExpanded)}
        >
          <div className="header-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <BookOpen size={13} />
            <span className="hide-on-collapse">Lore Library</span>
            <span className="count-badge hide-on-collapse">{loreDocuments.length}</span>
          </div>
          {!isCollapsed && (isLoreExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
        </div>

        {isLoreExpanded && !isCollapsed && (
          <>
            <div className="lore-actions">
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept=".txt,.md"
                onChange={handleFileChange}
              />
              <button
                id="btn-upload-lore"
                className="btn-primary btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadCloud size={13} style={{ marginRight: '4px' }} /> Upload
              </button>
              <button
                id="btn-paste-lore"
                className="btn-secondary btn-sm"
                onClick={onPasteLore}
              >
                <FilePlus size={13} style={{ marginRight: '4px' }} /> Paste
              </button>
            </div>

            <div className="sidebar-list">
              {loreDocuments.map(doc => {
                const did = getDocId(doc);
                const count = doc.chunkCount || 0;
                return (
                  <div
                    key={did}
                    className="list-item"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSelectLore && onSelectLore(doc)}
                    title="Click to view document details"
                  >
                    <div className="list-item-content">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span className="list-item-title">{doc.filename}</span>
                        <span className="chunk-tag">[{count} Chunk{count === 1 ? '' : 's'}]</span>
                      </div>
                      <span className="list-item-meta">
                        {Math.round((doc.sizeBytes || 0) / 1024 * 10) / 10} KB
                      </span>
                    </div>
                    <button
                      className="btn-delete"
                      onClick={(e) => { e.stopPropagation(); onDeleteLore(did); }}
                      title="Delete document"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
              {loreDocuments.length === 0 && (
                <div className="list-empty">Upload lore to get started</div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
