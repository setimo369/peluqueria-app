import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { brand } from './src/brand.config'
import { themes } from './src/themes'

const theme = themes[brand.theme]
// Nombre bajo el ícono (máx. ~12 caracteres): si es largo, se usa la primera palabra
const firstWord = brand.name.split(/\s+/)[0]
const shortName =
  brand.name.length <= 12 ? brand.name : firstWord.length >= 4 && firstWord.length <= 12 ? firstWord : brand.name.slice(0, 12).trim()

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Inserta nombre, descripción y color de marca en index.html
const brandHtml: Plugin = {
  name: 'brand-html',
  transformIndexHtml(html) {
    return html
      .replace(/__BRAND_NAME__/g, escapeHtml(brand.name))
      .replace(/__BRAND_DESC__/g, escapeHtml(brand.tagline))
      .replace(/__THEME_COLOR__/g, theme.metaColor)
  },
}

export default defineConfig({
  plugins: [
    react(),
    brandHtml,
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'SETII Maestro',
        short_name: 'SETII',
        description: 'Panel Maestro Multi-Negocio SETII',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: theme.metaColor,
        theme_color: theme.metaColor,
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest}'],
        // Las consultas a Supabase NO se guardan en caché: los horarios siempre son en vivo
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
