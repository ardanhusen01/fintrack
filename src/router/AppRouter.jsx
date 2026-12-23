// Mengimpor komponen inti routing dari React Router v7.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
// Mengimpor tiga penjaga rute (guest, wajib login, dan wajib selesai pengaturan awal).
import { GuestRoute, OnboardingGuard, ProtectedRoute } from '../components/guards/RouteGuards';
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

// Halaman placeholder sementara di dalam AppLayout untuk modul tahap berikutnya (Pengaturan).
function RoutePlaceholder({ title, description, area }) {
  // Merender kartu info sederhana dengan gaya ledger FinTrack.
  return (
    <section className="ft-ledger-sheet p-6 sm:p-8">
      {/* Lencana penanda area aplikasi. */}
      <span className="inline-flex rounded-full bg-info-soft px-3 py-1 text-xs font-semibold text-info-soft-text">
        {area}
      </span>
      {/* Judul halaman sementara. */}
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      {/* Deskripsi singkat modul yang akan dikerjakan pada tahap berikutnya. */}
      <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p>
    </section>
  );
}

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

              {/* Modul Pengaturan: masih placeholder untuk tahap selanjutnya. */}
              <Route
                path="/settings"
                element={
                  <RoutePlaceholder
                    area="Aplikasi Utama"
                    title="Pengaturan — FinTrack"
                    description="Pengaturan profil, foto profil, kategori, bahasa, mata uang, dan tema tampilan."
                  />
                }
              />
            </Route>
          </Route>
        </Route>

        {/* Pengalihan alamat utama (/) langsung ke halaman Beranda. */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        {/* Pengalihan seluruh alamat tidak dikenal kembali ke Beranda (guard akan mengarahkan jika belum login). */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
