// Mengimpor fungsi createClient dari SDK Supabase untuk terhubung ke database dan autentikasi
import { createClient } from '@supabase/supabase-js';

// Membaca alamat URL proyek Supabase dari file environment (.env.local)
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
// Membaca kunci publik (publishable/anon key) Supabase dari file environment (.env.local)
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Memeriksa apakah kedua konfigurasi Supabase sudah terisi
if (!supabaseUrl || !supabasePublishableKey) {
  // Menghentikan aplikasi lebih awal dengan pesan error jelas jika konfigurasi belum lengkap
  throw new Error(
    'Konfigurasi Supabase belum lengkap. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY terisi di .env.local.'
  );
}

/**
 * Instance tunggal Supabase client untuk seluruh aplikasi FinTrack.
 */
// Membuat dan mengekspor satu koneksi Supabase agar dipakai bersama di seluruh file
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  // Pengaturan autentikasi pengguna
  auth: {
    // Menyimpan sesi login di browser agar user tidak logout saat halaman di-refresh
    persistSession: true,
    // Memperbarui token akses secara otomatis sebelum masa berlakunya habis
    autoRefreshToken: true,
    // Mendeteksi token autentikasi yang dikirim lewat URL (misalnya saat klik tautan reset kata sandi)
    detectSessionInUrl: true,
  },
});
