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
      
      if (data.status === 'ok' || data.status === 'ready') {
        setStatus({
          isConnected: true,
          models: data.models || [],
          activeModel: data.activeModel || 'llama3',
          embeddingStatus: data.embeddingStatus || 'Ready',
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
