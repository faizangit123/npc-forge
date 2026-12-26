import React, { useState } from 'react';
import { FilePlus, X } from 'lucide-react';

export default function LorePasteModal({ isOpen, onClose, onSubmit }) {
  const [filename, setFilename] = useState('');
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || !filename.trim() || !content.trim()) return;
    setIsSubmitting(true);
    try {
      const name = filename.trim();
      if (await onSubmit(/\.(txt|md)$/i.test(name) ? name : name + '.txt', content)) {
        setFilename('');
        setContent('');
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={isSubmitting ? undefined : onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FilePlus size={18} style={{ color: 'var(--color-lore)' }} />
            <span>Paste Lore Document</span>
          </h2>
          <button aria-label="Close" onClick={isSubmitting ? undefined : onClose} className="btn-icon" style={{ opacity: 0.6 }}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}><fieldset disabled={isSubmitting} style={{ border: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label htmlFor="paste-name" style={{ display: 'block', marginBottom: '8px', color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 500 }}>Filename</label>
            <input 
              id="paste-name" type="text"
              value={filename} 
              onChange={e => setFilename(e.target.value)}
              placeholder="e.g., character_backstory.md"
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface-elevated)',
                color: 'var(--text-primary)',
                fontFamily: 'inherit',
                fontSize: '13px'
              }}
              required
            />
          </div>
          <div>
            <label htmlFor="paste-text" style={{ display: 'block', marginBottom: '8px', color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 500 }}>Content</label>
            <textarea id="paste-text"
              value={content} 
              onChange={e => setContent(e.target.value)}
              placeholder="Paste lore text here..."
              style={{
                width: '100%',
                height: '200px',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface-elevated)',
                color: 'var(--text-primary)',
                fontFamily: 'inherit',
                fontSize: '13px',
                resize: 'none'
              }}
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button type="button" onClick={isSubmitting ? undefined : onClose} className="btn-secondary" style={{ padding: '8px 16px' }}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmitting} style={{ padding: '8px 18px' }}>
              {isSubmitting ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </fieldset></form>
      </div>
    </div>
  );
}
