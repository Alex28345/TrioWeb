import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En dev, on proxifie /socket.io vers le serveur Node pour partager l'origine.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
      },
    },
  },
});
