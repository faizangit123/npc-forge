import React from 'react';
import { BarChart2, Lightbulb } from 'lucide-react';

export default function RetrievalConfidence({ retrievalConfidence }) {
  if (!retrievalConfidence) return null;

  const { avgSimilarity, maxSimilarity, chunksUsed, uniqueDocuments, confidenceLevel, suggestion } = retrievalConfidence;

  if (confidenceLevel === 'none' || chunksUsed === 0) {
    return (
      <div className="retrieval-card none" style={{ padding: '10px 14px', background: 'rgba(255, 255, 255, 0.02)', border: '1px dashed var(--border)', borderRadius: 'var(--radius-md)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
          <Lightbulb size={14} style={{ color: 'var(--color-lore)', flexShrink: 0 }} />
          <span>General response — no lore document retrieval needed.</span>
        </div>
      </div>
    );
  }

  const segments = 10;
  let filledSegments = 0;
  if (confidenceLevel === 'high') filledSegments = 9;
  else if (confidenceLevel === 'medium') filledSegments = 6;
  else if (confidenceLevel === 'low') filledSegments = 3;
  else filledSegments = 0; // 'none' level

  return (
    <div className="retrieval-card">
      <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <BarChart2 size={16} style={{ color: 'var(--color-lore)' }} />
        <strong>Retrieved Context Telemetry</strong>
      </div>
      
      <div className="retrieval-stats">
        <div className="stat-col">
          <span className="stat-label">Similarity</span>
          <span className="stat-value">{maxSimilarity ? `${Math.round(maxSimilarity * 100)}%` : 'N/A'}</span>
        </div>
        <div className="stat-col">
          <span className="stat-label">Chunks</span>
          <span className="stat-value">{chunksUsed || 0}</span>
        </div>
        <div className="stat-col">
          <span className="stat-label">Files</span>
          <span className="stat-value">{uniqueDocuments || 0}</span>
        </div>
      </div>

      <div style={{ marginTop: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <span className="stat-label">Confidence Level</span>
          <span className={`confidence-badge confidence-${confidenceLevel}`}>
            {confidenceLevel}
          </span>
        </div>
        <div className="confidence-bar">
          {Array.from({ length: segments }).map((_, i) => (
            <div 
              key={i} 
              className={`conf-segment ${i < filledSegments ? `filled ${confidenceLevel}` : ''}`}
            />
          ))}
        </div>
      </div>

      {suggestion && (
        <div style={{ marginTop: '14px', color: 'var(--text-muted)', display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px' }}>
          <Lightbulb size={14} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--color-crash)' }} />
          <span>{suggestion}</span>
        </div>
      )}
    </div>
  );
}
