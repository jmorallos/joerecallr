import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // Absolute base for web/PWA deep links (Vercel refresh). Capacitor overrides via --base=./
  base: '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons.svg', 'pwa-192.png', 'pwa-512.png'],
      manifest: {
        name: 'JiaRecallr',
        short_name: 'JiaRecallr',
        description:
          'Local-first spaced recall for developers — flashcards, MCQ, and fill-in from docs and snippets.',
        theme_color: '#0d7a6f',
        background_color: '#e8eef2',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App shell + fonts; PDF/docx extractors load on demand then cache.
        globPatterns: ['**/*.{js,css,html,ico,svg,woff,woff2}'],
        globIgnores: ['**/extractText*.js', '**/pdf.worker*.mjs', '**/pdf.worker*.js'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: /extractText|pdf\.worker/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'jiarecallr-extractors',
              expiration: {
                maxEntries: 6,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
})
