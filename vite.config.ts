/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // `@/` is src/, shadcn/ui's import style (B-94). A root-relative path, so no
  // Node path helpers are needed here.
  resolve: { alias: [{ find: /^@\//, replacement: '/src/' }] },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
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
  },
})
