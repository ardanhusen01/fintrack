// Mengimpor hook React untuk lazy loading Landing Page agar bundle aplikasi utama tetap ringan.
import { lazy, Suspense } from 'react';
// Mengimpor komponen inti routing dari React Router v7.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
// Mengimpor tiga penjaga rute (guest, wajib login, dan wajib selesai pengaturan awal).
import { GuestRoute, OnboardingGuard, ProtectedRoute } from '../components/guards/RouteGuards';
// Mengimpor indikator loading untuk rute yang dimuat secara lazy.
import PageLoader from '../components/ui/PageLoader';
// Mengimpor helper deteksi platform (siap untuk Capacitor Android di masa mendatang).
import { isNativeApp } from '../utils/platform';
// Mengimpor kerangka tampilan utama aplikasi (sidebar desktop + navigasi mobile).
import AppLayout from '../layouts/AppLayout';
// Mengimpor halaman autentikasi: Lupa Kata Sandi.
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
// Mengimpor halaman autentikasi: Masuk.
import LoginPage from '../pages/auth/LoginPage';
// Mengimpor halaman autentikasi: Daftar Akun.
import RegisterPage from '../pages/auth/RegisterPage';
// Mengimpor halaman autentikasi: Atur Ulang Kata Sandi.
import ResetPasswordPage from '../pages/auth/ResetPasswordPage';
// Mengimpor halaman utama Beranda.
import DashboardPage from '../pages/dashboard/DashboardPage';
// Mengimpor halaman rincian Target Tabungan.
import GoalDetailPage from '../pages/goals/GoalDetailPage';
// Mengimpor halaman daftar Target Tabungan.
import GoalsPage from '../pages/goals/GoalsPage';
// Mengimpor halaman rincian Catatan Keuangan.
import NoteDetailPage from '../pages/notes/NoteDetailPage';
// Mengimpor halaman formulir buat/ubah Catatan Keuangan.
import NoteEditorPage from '../pages/notes/NoteEditorPage';
// Mengimpor halaman daftar Pencatatan terpisah.
import NotesPage from '../pages/notes/NotesPage';
// Mengimpor halaman pengaturan awal langkah 2 (Alokasi pertama).
import InitialAllocationPage from '../pages/onboarding/InitialAllocationPage';
// Mengimpor halaman pengaturan awal langkah 1 (Kantong pertama).
import InitialPocketPage from '../pages/onboarding/InitialPocketPage';
// Mengimpor halaman kelola pembagian pos Alokasi di dalam kantong.
import ManageAllocationsPage from '../pages/pockets/ManageAllocationsPage';
// Mengimpor halaman Pengaturan profil, kategori, preferensi, dan akun.
import SettingsPage from '../pages/settings/SettingsPage';
// Mengimpor halaman Tempat Sampah (Soft Delete — Retensi 30 hari).
import TrashPage from '../pages/trash/TrashPage';
// Mengimpor halaman rincian Kantong.
import PocketDetailPage from '../pages/pockets/PocketDetailPage';
// Mengimpor halaman daftar Kantong & Alokasi.
import PocketsPage from '../pages/pockets/PocketsPage';
// Mengimpor halaman ubah Transaksi.
import EditTransactionPage from '../pages/transactions/EditTransactionPage';
// Mengimpor halaman rincian Transaksi.
import TransactionDetailPage from '../pages/transactions/TransactionDetailPage';
// Mengimpor halaman daftar riwayat Transaksi dan ekspor CSV/Excel.
import TransactionsPage from '../pages/transactions/TransactionsPage';

// Memuat Landing Page 3D secara lazy agar tidak membebani bundle halaman aplikasi utama.
const LandingPage = lazy(() => import('../features/landing/LandingPage'));

// Konfigurasi seluruh rute halaman FinTrack beserta pembungkus guard masing-masing.
export default function AppRouter() {
  // Merender BrowserRouter untuk mengelola URL di sisi klien (SPA).
  return (
    <BrowserRouter>
      {/* Daftar seluruh kemungkinan rute aplikasi FinTrack. */}
      <Routes>
        {/* Area Tamu: hanya dapat diakses oleh pengguna yang belum masuk. */}
        <Route element={<GuestRoute />}>
          {/* Halaman masuk akun. */}
          <Route path="/login" element={<LoginPage />} />
          {/* Halaman pendaftaran akun baru. */}
          <Route path="/register" element={<RegisterPage />} />
          {/* Halaman permintaan tautan reset kata sandi. */}
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Rute Pemulihan Kata Sandi (dibuka langsung dari tautan email Supabase). */}
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Area Terproteksi: wajib sudah login. */}
        <Route element={<ProtectedRoute />}>
          {/* Pengaturan Awal 2 Langkah sebelum masuk ke aplikasi utama. */}
          <Route path="/onboarding/pocket" element={<InitialPocketPage />} />
          <Route path="/onboarding/allocation/:pocketId" element={<InitialAllocationPage />} />

          {/* Area Aplikasi Utama: wajib sudah memiliki minimal 1 Kantong aktif. */}
          <Route element={<OnboardingGuard />}>
            {/* Kerangka navigasi bersama (sidebar desktop & bilah bawah mobile). */}
            <Route element={<AppLayout />}>
              {/* Beranda utama dengan Hero Navy, grafik, ringkasan alokasi, dan tombol transaksi cepat. */}
              <Route path="/dashboard" element={<DashboardPage />} />

              {/* Modul Transaksi: riwayat, rincian, ubah transaksi, dan ekspor CSV/Excel. */}
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/transactions/:id" element={<TransactionDetailPage />} />
              <Route path="/transactions/:id/edit" element={<EditTransactionPage />} />

              {/* Modul Kantong & Alokasi: daftar kantong, rincian, dan editor pos alokasi. */}
              <Route path="/pockets" element={<PocketsPage />} />
              <Route path="/pockets/:id" element={<PocketDetailPage />} />
              <Route path="/pockets/:id/allocations" element={<ManageAllocationsPage />} />

              {/* Modul Pencatatan: daftar catatan terpisah, buat baru, rincian, dan ubah catatan. */}
              <Route path="/notes" element={<NotesPage />} />
              <Route path="/notes/new" element={<NoteEditorPage />} />
              <Route path="/notes/:id" element={<NoteDetailPage />} />
              <Route path="/notes/:id/edit" element={<NoteEditorPage />} />

              {/* Modul Target Tabungan (Goals): daftar target, pengingat tenggat, dan rincian setoran. */}
              <Route path="/goals" element={<GoalsPage />} />
              <Route path="/goals/:id" element={<GoalDetailPage />} />

              {/* Modul Pengaturan: profil, foto, kategori, preferensi, kata sandi, dan keluar. */}
              <Route path="/settings" element={<SettingsPage />} />

              {/* Modul Tempat Sampah: pulihkan atau hapus permanen data (retensi 30 hari). */}
              <Route path="/trash" element={<TrashPage />} />
            </Route>
          </Route>
        </Route>

        {/* Halaman utama (/): arahkan ke Dashboard jika berjalan sebagai APK native, selain itu tampilkan Landing Page lazy. */}
        <Route
          path="/"
          element={
            isNativeApp() ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Suspense fallback={<PageLoader label="Memuat FinTrack..." />}>
                <LandingPage />
              </Suspense>
            )
          }
        />
        {/* Pengalihan seluruh alamat tidak dikenal kembali ke Beranda (guard akan mengarahkan jika belum login). */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
