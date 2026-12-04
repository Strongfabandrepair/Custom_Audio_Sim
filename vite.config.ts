import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

const useHttps = process.env.VITE_HTTPS === '1' || process.env.VITE_HTTPS === 'true';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), ...(useHttps ? [basicSsl()] : [])],
  server: {
    host: true,
    port: 5173,
    https: useHttps ? {} : undefined,
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
