import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// In development the API runs on port 5000; the proxy avoids CORS setup.
// For a deployed build, set VITE_API_URL (see .env.example) to the public API address.
const API_TARGET = process.env.API_TARGET || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': API_TARGET } },
  preview: { port: 5173, proxy: { '/api': API_TARGET } },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    include: ['src/**/*.test.{js,jsx}'],
    css: false,
  },
});
