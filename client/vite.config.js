import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function attachApiProxyErrorHandler(proxy) {
  proxy.on('error', (_err, _req, res) => {
    if (res && !res.headersSent) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: false,
          message: 'Unable to connect to the workshop server. Please make sure the backend is running.',
        })
      );
    }
  });
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        configure: attachApiProxyErrorHandler,
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        configure: attachApiProxyErrorHandler,
      },
    },
  },
});
