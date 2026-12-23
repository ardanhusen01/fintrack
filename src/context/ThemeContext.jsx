// Mengimpor hook React untuk Context, state, efek samping, dan optimasi memo/callback
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
// Mengimpor client Supabase untuk menyimpan pilihan tema ke profil user di database
import { supabase } from '../lib/supabaseClient';
// Mengimpor useAuth untuk mengetahui user aktif dan preferensi tema dari profilnya
import { useAuth } from './AuthContext';

// Nama kunci (key) yang dipakai untuk menyimpan tema di localStorage browser
const THEME_STORAGE_KEY = 'fintrack-theme';
// Daftar nilai tema yang diizinkan agar tidak ada nilai tema yang tidak valid
const VALID_THEMES = new Set(['light', 'dark']);

// Membuat objek Context global untuk tema aplikasi
const ThemeContext = createContext(null);

// Fungsi bantu untuk membaca tema terakhir yang tersimpan di localStorage browser
function readStoredTheme() {
  try {
    // Mengambil nilai tema dari localStorage
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    // Jika nilainya valid ('light' atau 'dark'), pakai nilai itu; jika tidak, pakai 'light'
    return VALID_THEMES.has(stored) ? stored : 'light';
  } catch {
    // Jika browser memblokir akses localStorage, gunakan mode terang sebagai default
    return 'light';
  }
}

// Fungsi bantu untuk menyimpan pilihan tema ke localStorage agar tetap ingat saat halaman di-refresh
function saveStoredTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Abaikan jika akses localStorage dibatasi browser
  }
}

// Fungsi bantu untuk menerapkan tema langsung ke elemen akar <html> di DOM
function applyThemeToDom(theme) {
  // Mengambil elemen <html>
  const root = document.documentElement;
  // Mengatur atribut data-theme agar variabel CSS HeroUI & FinTrack ikut berubah
  root.setAttribute('data-theme', theme);
  // Menambah atau menghapus kelas "dark" agar utilitas dark: milik Tailwind juga aktif
  root.classList.toggle('dark', theme === 'dark');
}

/**
 * Menyediakan pengaturan tema Light/Dark yang tersinkron ke DOM, localStorage, dan Supabase profile.
 */
// Komponen provider yang mengatur dan menyinkronkan tema terang/gelap di seluruh aplikasi
export function ThemeProvider({ children }) {
  // Mengambil info user login dan profil user dari AuthContext
  const { user, profile } = useAuth();
  // Menyimpan tema aktif saat ini; nilai awalnya dibaca dari localStorage
  const [theme, setThemeState] = useState(readStoredTheme);

  // Setiap kali state theme berubah, langsung terapkan ke elemen <html> di DOM
  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  // Jika profil user dari database memiliki preferensi tema yang valid, sinkronkan ke state dan localStorage
  useEffect(() => {
    if (profile?.theme && VALID_THEMES.has(profile.theme)) {
      setThemeState(profile.theme);
      saveStoredTheme(profile.theme);
    }
  }, [profile?.theme]);

  // Fungsi untuk mengganti tema ke 'light' atau 'dark' sekaligus menyimpannya
  const setTheme = useCallback(
    async (nextTheme) => {
      // Abaikan jika nilai tema yang diminta tidak valid
      if (!VALID_THEMES.has(nextTheme)) return;

      // Perbarui state React agar tampilan segera berubah
      setThemeState(nextTheme);
      // Simpan ke localStorage browser
      saveStoredTheme(nextTheme);

      // Jika user sedang login, simpan juga pilihan tema ke tabel "profiles" di Supabase
      if (user?.id) {
        const { error } = await supabase
          .from('profiles')
          .update({ theme: nextTheme })
          .eq('id', user.id);

        // Catat pesan di console jika penyimpanan ke database gagal
        if (error) {
          console.error('Gagal menyimpan preferensi tema ke profil:', error.message);
        }
      }
    },
    [user?.id]
  );

  // Fungsi praktis untuk membalik tema: dari gelap ke terang atau sebaliknya
  const toggleTheme = useCallback(() => {
    return setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  // Membungkus nilai context dengan useMemo agar efisien dan tidak memicu render ulang yang tidak perlu
  const value = useMemo(
    () => ({
      // Nilai tema saat ini ('light' atau 'dark')
      theme,
      // Boolean praktis untuk mengecek apakah sedang mode gelap
      isDark: theme === 'dark',
      // Fungsi untuk memilih tema secara langsung
      setTheme,
      // Fungsi untuk toggle terang/gelap
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  // Menyediakan state dan fungsi tema ke seluruh komponen di dalam provider
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Hook untuk membaca dan mengubah tema Light/Dark FinTrack.
 */
// Custom hook agar komponen lain cukup memanggil useTheme() untuk membaca atau mengganti tema
export function useTheme() {
  // Membaca nilai ThemeContext terdekat
  const context = useContext(ThemeContext);
  // Tampilkan error yang jelas jika dipanggil di luar <ThemeProvider>
  if (!context) {
    throw new Error('useTheme harus digunakan di dalam <ThemeProvider>.');
  }
  // Mengembalikan objek nilai dan fungsi tema
  return context;
}
