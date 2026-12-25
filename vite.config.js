// Mengimpor fungsi defineConfig dari Vite untuk membuat konfigurasi dengan bantuan autocomplete
import { defineConfig } from 'vite';
// Mengimpor plugin React agar Vite bisa memproses file JSX dan fitur Fast Refresh
import react from '@vitejs/plugin-react';
// Mengimpor plugin Tailwind CSS v4 agar styling Tailwind terintegrasi langsung dengan Vite
import tailwindcss from '@tailwindcss/vite';

// Mengimpor plugin VitePWA untuk menghasilkan Web App Manifest dan Service Worker (Workbox)
import { VitePWA } from 'vite-plugin-pwa';

// Mengekspor konfigurasi utama Vite yang dipakai saat development dan build
export default defineConfig({
  // Memastikan path aset selalu absolut dari root agar aman saat refresh di sub-route
  base: '/',
  // Mendaftarkan plugin React, Tailwind CSS, dan PWA agar ketiganya aktif
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Mode prompt agar pengguna tidak kehilangan input saat ada pembaruan aplikasi
      registerType: 'prompt',
      // Registrasi SW dilakukan oleh PwaStatusBanner via virtual:pwa-register/react
      injectRegister: false,
      // Ikon PNG statis yang wajib ikut diprecache (favicon.svg sudah masuk lewat globPatterns)
      includeAssets: [
        'icons/apple-touch-icon.png',
        'icons/pwa-192x192.png',
        'icons/pwa-512x512.png',
        'icons/pwa-maskable-512x512.png',
      ],
      manifest: {
        name: 'FinTrack',
        short_name: 'FinTrack',
        description:
          'Kelola keuangan pribadi, kantong, alokasi, transaksi, dan target tabungan dengan tenang dan terstruktur.',
        lang: 'id',
        // Mulai langsung di /dashboard (guard otomatis mengalihkan ke /login bila belum masuk)
        start_url: '/dashboard',
        // Scope root agar seluruh route (/login, /dashboard, /transactions, /settings, dll.) tetap standalone
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#142B4A',
        background_color: '#142B4A',
        icons: [
          {
            src: '/icons/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Hanya precache aset inti aplikasi (JS, CSS, HTML, font lokal, ikon SVG/ICO + includeAssets)
        globPatterns: ['**/*.{js,css,html,woff2,woff,ico,svg}'],
        // Kecualikan aset 3D dan gambar besar dari precache agar instalasi awal tetap ringan
        globIgnores: ['**/models/**', '**/images/**', '**/*.glb'],
        // Naikkan batas ukuran precache karena bundle utama index-*.js > 2 MiB
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        // Wajib false untuk registerType: 'prompt' agar versi baru menunggu aksi pengguna
        skipWaiting: false,
        clientsClaim: false,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/sw\.js$/,
          /^\/workbox-.*\.js$/,
          /^\/manifest\.webmanifest$/,
          /^\/models\//,
          /^\/icons\//,
          /^\/images\//,
          /^\/assets\//,
          /^\/api\//,
          /^\/auth\//,
          /^\/rest\//,
          /^\/storage\//,
        ],
        runtimeCaching: [
          // WAJIB NetworkOnly: seluruh endpoint Supabase (Auth, REST, Storage, Realtime)
          {
            urlPattern: /^https:\/\/[^/]+\.supabase\.co\/.*/i,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /\/(auth|rest|storage|realtime)\/.*/i,
            handler: 'NetworkOnly',
          },
          // Aset 3D (.glb) di-cache terpisah saat pertama kali dimuat (CacheFirst, 30 hari)
          {
            urlPattern: /\/models\/.*\.glb(\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fintrack-models-v1',
              expiration: {
                maxEntries: 5,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          // Gambar di public/images di-cache terpisah (CacheFirst, 30 hari)
          {
            urlPattern: /\/images\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fintrack-images-v1',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
