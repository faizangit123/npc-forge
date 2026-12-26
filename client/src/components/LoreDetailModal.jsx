import React, { useState, useEffect } from 'react';
import { BookOpen, X, FileText, Database, Trash2 } from 'lucide-react';
import { api } from '../services/api';

export default function LoreDetailModal({ doc, onClose, onDelete }) {
  const [docDetail, setDocDetail] = useState(doc);
  const [loading, setLoading] = useState(!doc?.originalText);

  useEffect(() => {
    if (!doc) return;
    setDocDetail(doc);
    if (doc.originalText) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fetchDetail = async () => {
      setLoading(true);
      const data = await api.getLoreDocument(doc._id || doc.id).catch(() => null);
      if (isMounted) {
        setDocDetail(data || doc);
        setLoading(false);
      }
    };
    fetchDetail();
    return () => { isMounted = false; };
  }, [doc]);

  if (!doc) return null;

  const docId = doc._id || doc.id;
  const chunkCount = docDetail?.chunkCount || doc.chunkCount || 0;
  const sizeKb = Math.round(((docDetail?.sizeBytes || doc.sizeBytes || 0) / 1024) * 10) / 10;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ width: '640px' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BookOpen size={20} style={{ color: 'var(--color-lore)' }} />
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>{doc.filename}</h3>
            <span className="chunk-tag">[{chunkCount} Chunks]</span>
          </div>
          <button aria-label="Close" className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
          <div className="hint-card" style={{ padding: '12px 14px' }}>
            <Database size={16} style={{ color: 'var(--color-lore)', flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Chunks Indexed</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)' }}>{chunkCount} Chunks</div>
            </div>
          </div>
          <div className="hint-card" style={{ padding: '12px 14px' }}>
            <FileText size={16} style={{ color: 'var(--color-balance)', flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>File Size</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)' }}>{sizeKb} KB</div>
            </div>
          </div>
        </div>

        <div style={{ marginBottom: '20px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '8px' }}>
            Original Text Preview:
          </div>
          <div style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            padding: '14px',
            maxHeight: '240px',
            overflowY: 'auto',
            fontSize: '13px',
            lineHeight: 1.6,
            color: 'var(--text-primary)',
            whiteSpace: 'pre-wrap',
            fontFamily: 'inherit'
          }}>
            {loading ? (
              <span className="thinking-dots"><span>●</span><span>●</span><span>●</span></span>
            ) : (
              docDetail?.originalText || 'Text preview unavailable.'
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            className="btn-secondary btn-sm"
            style={{ color: 'var(--color-error)', borderColor: 'rgba(239, 68, 68, 0.3)', gap: '6px' }}
            onClick={() => onDelete(docId)}
          >
            <Trash2 size={14} /> Delete Document
          </button>
          <button className="btn-primary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
