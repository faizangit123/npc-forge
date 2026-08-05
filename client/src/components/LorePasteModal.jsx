import React, { useState } from 'react';
import { FilePlus, X } from 'lucide-react';

export default function LorePasteModal({ isOpen, onClose, onSubmit }) {
  const [filename, setFilename] = useState('');
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!filename.trim() || !content.trim()) return;
    
    setIsSubmitting(true);
    await onSubmit(
      filename.endsWith('.txt') || filename.endsWith('.md') ? filename : `${filename}.txt`,
      content
    );
    setIsSubmitting(false);
    setFilename('');
    setContent('');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FilePlus size={18} style={{ color: 'var(--color-lore)' }} />
            <span>Paste Lore Document</span>
          </h2>
          <button onClick={onClose} className="btn-icon" style={{ opacity: 0.6 }}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 500 }}>Filename</label>
            <input 
              type="text" 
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
            <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 500 }}>Content</label>
            <textarea 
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
            <button type="button" onClick={onClose} className="btn-secondary" style={{ padding: '8px 16px' }}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmitting} style={{ padding: '8px 18px' }}>
              {isSubmitting ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
