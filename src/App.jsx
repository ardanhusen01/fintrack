// Mengimpor AuthProvider agar data login dan profil user bisa diakses di seluruh aplikasi
import { AuthProvider } from './context/AuthContext';
// Mengimpor FeedbackProvider agar pop-up toast notifikasi transaksi bisa muncul di seluruh halaman
import { FeedbackProvider } from './context/FeedbackContext';
// Mengimpor ThemeProvider agar pengaturan tema terang/gelap bisa diakses di seluruh aplikasi
import { ThemeProvider } from './context/ThemeContext';
// Mengimpor banner status PWA (notifikasi pembaruan & indikator offline)
import PwaStatusBanner from './components/pwa/PwaStatusBanner';
// Mengimpor AppRouter yang mengatur perpindahan halaman (routing) aplikasi
import AppRouter from './router/AppRouter';

/**
 * Root komponen aplikasi FinTrack.
 */
// Komponen utama yang membungkus seluruh aplikasi dengan provider global
export default function App() {
  // Mengembalikan susunan provider dan router utama aplikasi
  return (
    // Menyediakan state autentikasi (session, user, profile, status kantong) ke semua komponen di dalamnya
    <AuthProvider>
      {/* Menyediakan state tema light/dark dan fungsi pengubah tema ke semua komponen */}
      <ThemeProvider>
        {/* Menyediakan sistem notifikasi toast transaksi global lintas halaman */}
        <FeedbackProvider>
          {/* Mengatur halaman mana yang ditampilkan sesuai URL browser */}
          <AppRouter />
          {/* Menampilkan banner update/offline PWA ringan khusus platform web */}
          <PwaStatusBanner />
        </FeedbackProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
