import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Приложение живёт на GitHub Pages по адресу /time-tracker/.
export default defineConfig({
  base: '/time-tracker/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Тайм-трекер',
        short_name: 'Трекер',
        description: 'Простой трекер времени',
        lang: 'ru',
        display: 'standalone',
        orientation: 'portrait',
        id: '/time-tracker/',
        start_url: '/time-tracker/',
        scope: '/time-tracker/',
        background_color: '#14161a',
        theme_color: '#14161a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
