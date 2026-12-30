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
      includeManifestIcons: false, // los baja el celular al instalar; no hacen falta sin señal
      // Lo que se guarda para abrir sin señal. De las tipografías, solo el alfabeto que usamos.
      workbox: {
        // Las fotos no cambian nunca: se guardan en el celular para no gastar datos cada vez.
        // La dirección trae un permiso que se renueva; por eso se compara sin esa parte.
        runtimeCaching: [{
          urlPattern: /^https?:\/\/[^/]+\/storage\/v1\/object\/sign\/fotos\//, // desde el principio: es de otro sitio
          handler: 'CacheFirst',
          options: {
            cacheName: 'fotos',
            matchOptions: { ignoreSearch: true },
            expiration: { maxEntries: 200, maxAgeSeconds: 30 * 86_400, purgeOnQuotaError: true, matchOptions: { ignoreSearch: true } },
          },
        }],
        globPatterns: ['**/*.{html,js,css}', '**/inter-latin-wght-*.woff2', '**/bebas-neue-latin-400-*.woff2'],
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
          { src: '/logo-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/logo-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/logo-recortable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
