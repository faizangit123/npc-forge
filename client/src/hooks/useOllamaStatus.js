import { useState, useEffect } from 'react';
import { api } from '../services/api';

export function useOllamaStatus() {
  const [status, setStatus] = useState({
    isConnected: false,
    models: [],
    activeModel: 'Loading...',
    embeddingStatus: 'Unknown',
    isLoading: true
  });

  useEffect(() => {
    let mounted = true;

    async function checkHealth() {
      const data = await api.getHealth();
      if (!mounted) return;
      
      if (data.status === 'ok') {
        const ollamaOnline = data.ollama?.available || false;
        const models = data.ollama?.models || [];
        // Find the generation model (not embed)
        const genModel = models.find(m => !m.includes('embed') && !m.includes('nomic')) || models[0] || 'none';
        const embLabel = data.embeddingService?.label?.text || 'Unknown';
        
        setStatus({
          isConnected: ollamaOnline,
          models,
          activeModel: genModel,
          embeddingStatus: embLabel,
          isLoading: false
        });
      } else {
        setStatus(s => ({ ...s, isConnected: false, isLoading: false }));
      }
    }

    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return status;
}
