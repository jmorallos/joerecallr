import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons.svg'],
      manifest: {
        name: 'JiaRecallr',
        short_name: 'JiaRecallr',
        description:
          'Local-first flashcards and multiple-choice study — decks, spaced repetition, and notes → cards.',
        theme_color: '#0d7a6f',
        background_color: '#e8eef2',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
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
