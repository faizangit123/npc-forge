import React, { useState } from 'react';
import ToolBadge from './ToolBadge';
import RetrievalConfidence from './RetrievalConfidence';
import { AlertTriangle, CheckCircle2, FileText, FileWarning, Scale, ChevronDown, ChevronUp } from 'lucide-react';

export default function MessageBubble({ message }) {
  const [showCitations, setShowCitations] = useState(false);
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div className="message-container message-user">
        <div className="message-content">{message.content}</div>
      </div>
    );
  }

  const renderContent = (content) => {
    if (!content) return null;

    const parts = content.split(/(```[\s\S]*?```)/g);

    return parts.map((part, i) => {
      if (part.startsWith('```') && part.endsWith('```')) {
        const code = part.slice(3, -3).replace(/^[a-z]*\n/, '');
        return <pre key={i}><code>{code}</code></pre>;
      }

      const boldParts = part.split(/(\*\*.*?\*\*)/g);
      return (
        <span key={i}>
          {boldParts.map((bp, j) => {
            if (bp.startsWith('**') && bp.endsWith('**')) {
              return <strong key={j}>{bp.slice(2, -2)}</strong>;
            }
            return bp.split('\n').map((line, k) => (
              <React.Fragment key={k}>
                {line}
                {k < bp.split('\n').length - 1 && <br />}
              </React.Fragment>
            ));
          })}
        </span>
      );
    });
  };

  const renderMetadata = () => {
    if (!message.toolMetadata) return null;
    const { toolMetadata, toolUsed } = message;

    if (toolUsed === 'lore-dialogue' || toolUsed === 'lore-checker') {
      return (
        <>
          {toolMetadata.contradictions && toolMetadata.contradictions.length > 0 && (
            <div className="metadata-card contradiction-card">
              <div className="metadata-card-header" style={{ color: 'var(--color-warning)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={16} />
                <span>{toolMetadata.contradictions.length} Contradiction{toolMetadata.contradictions.length > 1 ? 's' : ''} Found</span>
              </div>
              {toolMetadata.contradictions.map((c, i) => (
                <div key={i} className="contradiction-item">
                  <div><strong>Claim:</strong> {c.claim}</div>
                  <div><strong>Source:</strong> {c.sourceDocument}</div>
                  <div><strong>Actual Lore:</strong> <em>{c.actualLore}</em></div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '4px' }}>{c.explanation}</div>
                </div>
              ))}
            </div>
          )}

          {toolUsed === 'lore-checker' && (!toolMetadata.contradictions || toolMetadata.contradictions.length === 0) && (
            <div className="metadata-card success-card">
              <div style={{ color: 'var(--color-success)', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={16} />
                <span>No contradictions found</span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                The dialogue is consistent with the provided lore.
              </div>
            </div>
          )}

          {toolMetadata.citations && toolMetadata.citations.length > 0 && (
            <div className="metadata-card">
              <button
                className="citations-toggle"
                onClick={() => setShowCitations(!showCitations)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <FileText size={14} />
                  <span>{toolMetadata.citations.length} Source{toolMetadata.citations.length > 1 ? 's' : ''} Referenced</span>
                </div>
                {showCitations ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              {showCitations && (
                <div className="citations-list">
                  {toolMetadata.citations.map((c, i) => (
                    <div key={i} className="citation-item">
                      <div className="citation-source">{c.documentName} — Passage {c.chunkIndex}</div>
                      <div className="citation-text">{c.text?.substring(0, 200)}{c.text?.length > 200 ? '...' : ''}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {toolMetadata.retrievalConfidence && (
            <RetrievalConfidence retrievalConfidence={toolMetadata.retrievalConfidence} />
          )}
        </>
      );
    }

    if (toolUsed === 'crash-analyzer') {
      return (
        <div className="metadata-card" style={{ borderColor: 'var(--color-crash)' }}>
          <div style={{ color: 'var(--color-crash)', fontWeight: 'bold', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FileWarning size={16} />
            <span>Detected Crash Patterns</span>
          </div>
          {toolMetadata.parsedPatterns && toolMetadata.parsedPatterns.map((p, i) => (
            <div key={i} className="crash-pattern-item">
              <span className="crash-pattern-type">{p.type}</span>
              <span className="crash-pattern-detail">{p.details?.substring(0, 120)}</span>
            </div>
          ))}
          {toolMetadata.stackFrames && toolMetadata.stackFrames.length > 0 && (
            <pre className="stack-trace">
              <code>{toolMetadata.stackFrames.map(f =>
                `at ${f.method} (${f.file}:${f.lineNumber})`
              ).join('\n')}</code>
            </pre>
          )}
        </div>
      );
    }

    if (toolUsed === 'balance-flagger') {
      return (
        <div className="metadata-card" style={{ borderColor: 'var(--color-balance)' }}>
          <div style={{ color: 'var(--color-balance)', fontWeight: 'bold', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Scale size={16} />
            <span>Balance Outliers</span>
          </div>
          {toolMetadata.outliers && toolMetadata.outliers.length > 0 ? (
            <table className="outlier-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Field</th>
                  <th>Value</th>
                  <th>Mean</th>
                  <th>Z-Score</th>
                </tr>
              </thead>
              <tbody>
                {toolMetadata.outliers.map((o, i) => (
                  <tr key={i}>
                    <td>{o.itemName}</td>
                    <td>{o.field}</td>
                    <td>{o.value}</td>
                    <td>{o.mean}</td>
                    <td style={{ color: Math.abs(o.zScore) > 2 ? 'var(--color-error)' : 'inherit', fontWeight: 'bold' }}>
                      {typeof o.zScore === 'number' ? o.zScore.toFixed(2) : o.zScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>No significant outliers found.</div>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="message-container message-assistant" style={{ animation: 'fadeIn 0.3s ease' }}>
      <ToolBadge tool={message.toolUsed} />
      <div className="message-content">
        {renderContent(message.content)}
      </div>
      {renderMetadata()}
    </div>
  );
}
