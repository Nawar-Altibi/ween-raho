/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apricot-180.png', 'apricot-192.png'],
      manifest: {
        name: 'وين راحوا؟',
        short_name: 'وين راحوا',
        description: 'مصروفك اليومي، سطر سطر',
        lang: 'ar',
        dir: 'rtl',
        theme_color: '#fffefb',
        background_color: '#fffefb',
        display: 'standalone',
        icons: [
          { src: 'apricot-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'apricot-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'apricot-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'], navigateFallbackDenylist: [/^\/__\//] },
    }),
  ],
  test: { environment: 'node' },
});
