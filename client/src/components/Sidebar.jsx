import React, { useState, useRef } from 'react';
import { MessageSquare, Plus, Trash2, BookOpen, UploadCloud, FilePlus, ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen, FileText, Sparkles } from 'lucide-react';

export default function Sidebar({
  conversations, activeConversationId, loreDocuments,
  onNewChat, onSelectConversation, onDeleteConversation,
  onUploadLore, onPasteLore, onDeleteLore, onSelectLore, isCollapsed, onToggleCollapse
}) {
  const [isLoreExpanded, setIsLoreExpanded] = useState(true);
  const [isConvsExpanded, setIsConvsExpanded] = useState(true);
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

  const truncateTitle = (title, maxLen = 28) => {
    if (!title) return 'New Conversation';
    return title.length > maxLen ? title.slice(0, maxLen) + '…' : title;
  };

  return (
    <div className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      {/* Toggle + New Chat Header */}
      <div className="sidebar-top-bar">
        <button className="btn-icon sidebar-toggle-btn" onClick={onToggleCollapse} title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}>
          {isCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
        {isCollapsed ? (
          <button className="btn-icon btn-new-chat-icon" onClick={onNewChat} title="New Chat">
            <Plus size={16} />
          </button>
        ) : (
          <button className="btn-new-chat-main" onClick={onNewChat} title="New Chat">
            <Plus size={14} />
            <span>New Chat</span>
          </button>
        )}
      </div>

      {/* Conversations Section */}
      <div className="sidebar-section sidebar-convs-section">
        <div
          className="sidebar-section-header"
          onClick={() => !isCollapsed && setIsConvsExpanded(!isConvsExpanded)}
        >
          <div className="section-label">
            <MessageSquare size={14} />
            <span className="hide-on-collapse">Conversations</span>
            {!isCollapsed && conversations.length > 0 && (
              <span className="count-badge">{conversations.length}</span>
            )}
          </div>
          {!isCollapsed && (
            <span className="section-chevron">
              {isConvsExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </span>
          )}
        </div>

        {(isConvsExpanded || isCollapsed) && (
          <div className="sidebar-list">
            {conversations.length === 0 ? (
              <div className="list-empty">
                <Sparkles size={16} style={{ marginBottom: '4px', opacity: 0.5 }} />
                <span className="hide-on-collapse">No conversations yet</span>
              </div>
            ) : (
              conversations.map(conv => {
                const cid = getConvId(conv);
                const isActive = cid === activeConversationId;
                return (
                  <div
                    key={cid}
                    className={`list-item ${isActive ? 'active' : ''}`}
                    onClick={() => onSelectConversation(cid)}
                    title={conv.title || 'Conversation'}
                  >
                    <MessageSquare size={16} className="list-item-icon" />
                    <div className="list-item-content hide-on-collapse">
                      <span className="list-item-title">{truncateTitle(conv.title)}</span>
                      <span className="list-item-meta">{timeAgo(conv.updatedAt || conv.createdAt)}</span>
                    </div>
                    <button
                      className="btn-delete hide-on-collapse"
                      onClick={(e) => { e.stopPropagation(); onDeleteConversation(cid); }}
                      title="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Lore Library Section */}
      <div className="sidebar-section sidebar-lore-section">
        <div
          className="sidebar-section-header"
          onClick={() => !isCollapsed && setIsLoreExpanded(!isLoreExpanded)}
        >
          <div className="section-label">
            <BookOpen size={14} />
            <span className="hide-on-collapse">Lore Library</span>
            {!isCollapsed && loreDocuments.length > 0 && (
              <span className="count-badge lore-badge">{loreDocuments.length}</span>
            )}
          </div>
          {!isCollapsed && (
            <span className="section-chevron">
              {isLoreExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </span>
          )}
        </div>

        {(isLoreExpanded || isCollapsed) && (
          <>
            {!isCollapsed && (
              <div className="lore-actions">
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  accept=".txt,.md,.json,.log,.csv"
                  onChange={handleFileChange}
                />
                <button
                  id="btn-upload-lore"
                  className="btn-lore-action btn-lore-upload"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadCloud size={13} /> Upload
                </button>
                <button
                  id="btn-paste-lore"
                  className="btn-lore-action btn-lore-paste"
                  onClick={onPasteLore}
                >
                  <FilePlus size={13} /> Paste
                </button>
              </div>
            )}

            <div className="sidebar-list">
              {loreDocuments.length === 0 ? (
                <div className="list-empty">
                  <FileText size={16} style={{ marginBottom: '4px', opacity: 0.5 }} />
                  <span className="hide-on-collapse">Upload lore to get started</span>
                </div>
              ) : (
                loreDocuments.map(doc => {
                  const did = getDocId(doc);
                  const count = doc.chunkCount || 0;
                  return (
                    <div
                      key={did}
                      className="list-item lore-item"
                      onClick={() => onSelectLore && onSelectLore(doc)}
                      title={`${doc.filename || 'Lore Document'} (${count} chunks)`}
                    >
                      <FileText size={16} className="list-item-icon lore-icon" />
                      <div className="list-item-content hide-on-collapse">
                        <div className="lore-title-row">
                          <span className="list-item-title">{doc.filename}</span>
                        </div>
                        <div className="lore-meta-row">
                          <span className="chunk-tag">{count} chunk{count === 1 ? '' : 's'}</span>
                          <span className="list-item-meta">{(Math.round((doc.sizeBytes || 0) / 1024 * 10) / 10)} KB</span>
                        </div>
                      </div>
                      <button
                        className="btn-delete hide-on-collapse"
                        onClick={(e) => { e.stopPropagation(); onDeleteLore(did); }}
                        title="Delete document"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
