import React, { useState, useRef, useEffect } from 'react';
import { Paperclip, Send, X, Loader2 } from 'lucide-react';

export default function ChatInput({ onSend, isLoading }) {
  const [text, setText] = useState('');
  const [attachedFile, setAttachedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [reading, setReading] = useState(false);
  const currentReader = useRef(null);
  useEffect(() => () => currentReader.current?.abort(), []);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const adjustHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = '24px';
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = Math.min(scrollHeight, 120) + 'px';
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [text]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    if ((text.trim() || attachedFile) && !isLoading && !reading) {
      setFileError('');
      if (attachedFile) {
        setReading(true);
        const reader = new FileReader();
        currentReader.current = reader;
        reader.onload = (e) => {
          const fileContent = e.target.result;
          if (!fileContent.trim()) { setFileError('The file is empty. Choose a different file.'); return; }
          const label = '--- Attached: ' + attachedFile.name + ' ---';
          onSend(text.trim() ? text + '\n\n' + label : label, [{ name: attachedFile.name, content: fileContent }]);
          setText('');
          setAttachedFile(null);
          if (textareaRef.current) textareaRef.current.style.height = '24px';
        };
        reader.onerror = () => setFileError('Cannot read this file. Choose another file.');
        reader.onloadend = () => { currentReader.current = null; setReading(false); };
        reader.readAsText(attachedFile);
      } else {
        onSend(text);
        setText('');
        if (textareaRef.current) textareaRef.current.style.height = '24px';
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFileError('');
      setAttachedFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  return (
    <div className="chat-input-area">
      {fileError && <div role="alert" style={{ color: 'var(--color-warning)' }}>{fileError}</div>}
      {attachedFile && (
        <div className="file-chip">
          <Paperclip size={13} className="file-chip-icon" />
          <span className="file-chip-name">{attachedFile.name}</span>
          <button
            className="file-chip-remove"
            disabled={reading}
            onClick={() => { setAttachedFile(null); setFileError(''); }}
            title="Remove file"
          >
            <X size={13} />
          </button>
        </div>
      )}
      <div className="input-container">
        <input
          type="file"
          ref={fileInputRef}
          style={{ display: 'none' }}
          accept=".txt,.md,.log,.json,.csv"
          onChange={handleFileChange}
        />
        <button
          id="btn-attach-file"
          className="btn-icon"
          disabled={reading || isLoading}
          title="Attach file (.txt, .md, .log, .json, .csv)"
          onClick={() => fileInputRef.current?.click()}
        >
          <Paperclip size={18} />
        </button>
        <textarea
          id="chat-input-textarea" aria-label="Message NPC Forge"
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about NPCs, check dialogue, paste crash logs, or upload balance data..."
          disabled={reading || isLoading}
        />
        <button
          id="btn-send-message"
          className="btn-send"
          onClick={handleSend}
          disabled={reading || isLoading || (!text.trim() && !attachedFile)}
          title="Send message"
        >
          {isLoading ? (
            <Loader2 size={16} className="spin-icon" />
          ) : (
            <Send size={15} style={{ marginLeft: '1px' }} />
          )}
        </button>
      </div>
    </div>
  );
}
