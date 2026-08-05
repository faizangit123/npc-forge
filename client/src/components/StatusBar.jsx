import React from 'react';
import { useOllamaStatus } from '../hooks/useOllamaStatus';
import { Cpu, Database, Activity, CheckCircle2, AlertCircle } from 'lucide-react';

export default function StatusBar() {
  const { isConnected, activeModel, embeddingStatus, isWarmingUp } = useOllamaStatus();

  return (
    <div className="status-bar" id="status-bar">
      <div className="status-node">
        {isConnected ? (
          <CheckCircle2 size={13} className="status-icon online" />
        ) : isWarmingUp ? (
          <Activity size={13} className="status-icon" style={{ color: 'var(--color-warning)' }} />
        ) : (
          <AlertCircle size={13} className="status-icon offline" />
        )}
        <span className="status-text">
          {isConnected ? 'Ollama Online' : isWarmingUp ? 'Backend warming up...' : 'Ollama Offline'}
        </span>
      </div>

      {isConnected && (
        <>
          <span className="status-divider">/</span>
          <div className="status-chip" title="Active Model">
            <Cpu size={12} className="status-chip-icon" />
            <span>{activeModel}</span>
          </div>
          <span className="status-divider">/</span>
          <div className="status-chip" title="Vector Embedding Engine">
            <Database size={12} className="status-chip-icon" />
            <span>{embeddingStatus}</span>
          </div>
        </>
      )}
    </div>
  );
}
