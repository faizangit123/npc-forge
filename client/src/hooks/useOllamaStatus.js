import { useState, useEffect } from 'react';
import { api } from '../services/api';

export function useOllamaStatus(onReady) {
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
    let reachable = false;

    async function checkHealth() {
      const data = await api.getHealth();
      if (!mounted) return;
      
      let nextInterval = 10000;

      if (data.status === 'ok') {
        if (!reachable) onReady?.();
        reachable = true;
        const ollamaOnline = data.ollama?.available || false;
        const models = data.ollama?.models || [];
        const genModel = data.ollama?.generationModel || 'none';
        const embLabel = data.embeddingService?.label?.text || 'Unknown';
        
        setStatus({
          isConnected: ollamaOnline,
          temporary: data.mongodb !== 'connected',
          models,
          activeModel: genModel,
          embeddingStatus: embLabel,
          isLoading: false,
          isWarmingUp: false
        });

        if (!ollamaOnline) nextInterval = 3000;
      } else {
        reachable = false;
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
  }, [onReady]);

  return status;
}
