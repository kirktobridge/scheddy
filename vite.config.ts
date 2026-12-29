/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// The service worker's precache list. vite-plugin-pwa's default covers only
// js/css/html; woff2 is added so the bundled Geist font is saved for offline
// use (B-95: "offline → text is still Geist").
export const workboxGlobPatterns = ['**/*.{js,css,html,woff2}']

export default defineConfig({
  // `@/` is src/, shadcn/ui's import style (B-94). A root-relative path, so no
  // Node path helpers are needed here.
  resolve: { alias: [{ find: /^@\//, replacement: '/src/' }] },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: workboxGlobPatterns },
      manifest: {
        name: 'Scheddy',
        short_name: 'Scheddy',
        description: 'Your free time and calendar metrics at a glance',
        theme_color: '#171717',
        background_color: '#171717',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    env: { TZ: 'America/New_York' },
    setupFiles: ['./tests/setup.ts'],
    // The default of 5 s is about what the slowest app tests take on GitHub's machines,
    // so they failed at random. A test that hangs still fails, only later.
    testTimeout: 20_000,
  },
})
