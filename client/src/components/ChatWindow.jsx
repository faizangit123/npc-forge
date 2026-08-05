import React, { useRef, useEffect } from 'react';
import MessageBubble from './MessageBubble';
import ToolBadge from './ToolBadge';
import RetrievalConfidence from './RetrievalConfidence';
import { BookOpen, ShieldCheck, FileWarning, Scale, Bot } from 'lucide-react';

export default function ChatWindow({ messages, isLoading, streamingContent, streamingTool, streamingMetadata, onRetry }) {
  const endOfMessagesRef = useRef(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent, streamingTool]);

  return (
    <div className="chat-window">
      {messages.length === 0 && !streamingContent && !streamingTool && !isLoading ? (
        <div className="empty-state">
          <div className="hero-banner">
            <img src="/assets/hero-NPC.jpg" alt="NPC Forge Legendary Blacksmith Banner" className="hero-banner-img" />
            <div className="hero-banner-overlay" />
            <div className="hero-banner-content">
              <div className="hero-badge">
                <span className="hero-badge-pulse" />
                <span>OFFLINE LOCAL AI CO-DEVELOPER</span>
              </div>
              <h1 className="hero-title">Forge Worlds. Audit Lore. Balance Stats.</h1>
              <p className="hero-subtitle">
                100% private, offline AI agent engine for indie game creators. Zero cloud API dependencies.
              </p>
            </div>
          </div>

          <div className="empty-state-hints">
            <div className="hint-card">
              <div className="hint-card-icon lore">
                <BookOpen size={20} />
              </div>
              <div className="hint-card-body">
                <h4>Grounded NPC Dialogue</h4>
                <p>Generate authentic character lines rooted directly in your game's lore library</p>
              </div>
            </div>
            <div className="hint-card">
              <div className="hint-card-icon check">
                <ShieldCheck size={20} />
              </div>
              <div className="hint-card-body">
                <h4>Canon Consistency Check</h4>
                <p>Verify dialogue drafts against canonical facts & highlight contradictions</p>
              </div>
            </div>
            <div className="hint-card">
              <div className="hint-card-icon crash">
                <FileWarning size={20} />
              </div>
              <div className="hint-card-body">
                <h4>Crash Log Analysis</h4>
                <p>Analyze Unity & Godot stack traces to pinpoint root cause null references</p>
              </div>
            </div>
            <div className="hint-card">
              <div className="hint-card-icon balance">
                <Scale size={20} />
              </div>
              <div className="hint-card-body">
                <h4>Stat Outlier Detection</h4>
                <p>Scan weapon stats, item prices, or enemy HP for mathematical z-score anomalies</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {messages.map((msg) => (
            <MessageBubble key={msg._id || msg.id} message={msg} onRetry={onRetry} />
          ))}

          {(streamingContent || streamingTool) && (
            <div className="message-container message-assistant" style={{ animation: 'fadeIn 0.3s ease' }}>
              {streamingTool && <ToolBadge tool={streamingTool?.tool || streamingTool} />}
              <div className="message-content">
                {streamingContent ? (
                  <>
                    {streamingContent}
                    <span className="cursor-blink">▎</span>
                  </>
                ) : (
                  <span className="thinking-dots">
                    <span>●</span><span>●</span><span>●</span>
                  </span>
                )}
              </div>
              {streamingMetadata?.retrievalConfidence && (
                <RetrievalConfidence retrievalConfidence={streamingMetadata.retrievalConfidence} />
              )}
            </div>
          )}

          {isLoading && !streamingContent && !streamingTool && (
            <div className="message-container message-assistant">
              <div className="message-content">
                <span className="thinking-dots">
                  <span>●</span><span>●</span><span>●</span>
                </span>
              </div>
            </div>
          )}
          <div ref={endOfMessagesRef} />
        </>
      )}
    </div>
  );
}
