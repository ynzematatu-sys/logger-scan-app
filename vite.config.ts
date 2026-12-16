/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// BASE_PATH is set by the GitHub Pages workflow (e.g. "/logger-scan-app/").
// `npm run dev:https` (mode "https") serves over https with a self-signed certificate,
// because phone browsers only allow the camera on https.
export default defineConfig(({ mode }) => ({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), ...(mode === 'https' ? [basicSsl()] : [])],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
}));
