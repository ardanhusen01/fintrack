// Mengimpor fungsi defineConfig dari Vite untuk membuat konfigurasi dengan bantuan autocomplete
import { defineConfig } from 'vite';
// Mengimpor plugin React agar Vite bisa memproses file JSX dan fitur Fast Refresh
import react from '@vitejs/plugin-react';
// Mengimpor plugin Tailwind CSS v4 agar styling Tailwind terintegrasi langsung dengan Vite
import tailwindcss from '@tailwindcss/vite';

// Mengekspor konfigurasi utama Vite yang dipakai saat development dan build
export default defineConfig({
  // Mendaftarkan plugin React dan Tailwind CSS agar keduanya aktif selama proyek berjalan
  plugins: [react(), tailwindcss()],
});
