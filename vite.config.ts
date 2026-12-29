import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: { chunkSizeWarningLimit: 700 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // la actualización se aplica en src/actualizar.ts
      injectRegister: false,
      // Lo que se guarda para abrir sin señal. De las tipografías, solo el alfabeto que usamos.
      workbox: {
        globPatterns: ['**/*.{html,js,css,svg,png}', '**/inter-latin-wght-*.woff2', '**/bebas-neue-latin-400-*.woff2'],
      },
      manifest: {
        name: 'JB PERFORMANCE SYSTEM',
        short_name: 'JB Training',
        description: 'Del Gimnasio al Campo',
        lang: 'es-AR',
        start_url: '/',
        display: 'standalone',
        background_color: '#0a0b0a',
        theme_color: '#0a0b0a',
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icono-recortable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
