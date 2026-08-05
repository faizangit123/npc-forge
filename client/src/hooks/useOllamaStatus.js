import { useState, useEffect } from 'react';
import { api } from '../services/api';

export function useOllamaStatus() {
  const [status, setStatus] = useState({
    isConnected: false,
    models: [],
    activeModel: 'Loading...',
    embeddingStatus: 'Unknown',
    isLoading: true,
    isWarmingUp: false
  });

  useEffect(() => {
    let mounted = true;

    let timeoutId;

    async function checkHealth() {
      const data = await api.getHealth();
      if (!mounted) return;
      
      let nextInterval = 10000;

      if (data.status === 'ok') {
        const ollamaOnline = data.ollama?.available || false;
        const models = data.ollama?.models || [];
        const genModel = models.find(m => !m.includes('embed') && !m.includes('nomic')) || models[0] || 'none';
        const embLabel = data.embeddingService?.label?.text || 'Unknown';
        
        setStatus({
          isConnected: ollamaOnline,
          models,
          activeModel: genModel,
          embeddingStatus: embLabel,
          isLoading: false,
          isWarmingUp: !ollamaOnline
        });

        if (!ollamaOnline) nextInterval = 3000;
      } else {
        setStatus(s => ({ ...s, isConnected: false, isLoading: false, isWarmingUp: true }));
        nextInterval = 3000;
      }

      timeoutId = setTimeout(checkHealth, nextInterval);
    }

    checkHealth();
    return () => {
      mounted = false;
      clearTimeout(timeoutId);
    };
  }, []);

  return status;
}
