import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Приложение живёт на GitHub Pages по адресу /time-tracker/.
export default defineConfig({
  base: '/time-tracker/',
  define: {
    __APP_VERSION__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? 'dev'),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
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
        start_url: '/time-tracker/',
        scope: '/time-tracker/',
        background_color: '#14161a',
        theme_color: '#14161a',
        icons: [
          { src: 'icon-64.png', sizes: '64x64', type: 'image/png' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
