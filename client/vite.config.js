import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  preview: { proxy: { '/api': 'http://127.0.0.1:3000' } },
  server: {
    port: 5173,
    proxy: {
      '/api/chat': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
        // Disable response buffering for SSE streaming
        configure: (proxy) => {
          proxy.on('proxyRes', (proxyRes, req, res) => {
            if (proxyRes.headers['content-type']?.includes('text/event-stream')) {
              // Disable Node.js buffering on the outgoing socket
              res.socket?.setNoDelay?.(true);
            }
          });
        },
      },
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
});
