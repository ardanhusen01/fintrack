// Mengimpor Navigate (pengalihan halaman), Outlet (penampung rute anak), dan useLocation (info URL saat ini)
import { Navigate, Outlet, useLocation } from 'react-router-dom';
// Mengimpor hook useAuth untuk mengetahui status login, kantong aktif, dan loading autentikasi
import { useAuth } from '../../context/AuthContext';
// Mengimpor layar loading yang tampil selama status autentikasi masih diperiksa
import PageLoader from '../ui/PageLoader';

/**
 * Mencegah user yang sudah login mengakses ulang halaman tamu (/login, /register, /forgot-password).
 */
export function GuestRoute() {
  // Mengambil status user, status kepemilikan kantong (hasPocket), dan loading dari AuthContext
  const { user, hasPocket, loading } = useAuth();

  // Selama status login masih dicek, tampilkan layar loading agar tidak terjadi kedipan halaman
  if (loading) {
    return <PageLoader label="Memeriksa sesi akun..." />;
  }

  // Jika user sudah login, arahkan ke dashboard bila sudah punya kantong, atau ke onboarding jika belum
  if (user) {
    return <Navigate to={hasPocket ? '/dashboard' : '/onboarding/pocket'} replace />;
  }

  // Jika belum login, izinkan tampilnya halaman tamu di dalam rute anak (<Outlet />)
  return <Outlet />;
}

/**
 * Melindungi seluruh rute privat agar hanya bisa diakses oleh user yang sudah login.
 */
export function ProtectedRoute() {
  // Mengambil data user aktif dan status loading dari AuthContext
  const { user, loading } = useAuth();
  // Menyimpan alamat URL yang sedang dicoba diakses pengguna agar bisa dikembalikan setelah login
  const location = useLocation();

  // Tampilkan layar loading selagi status autentikasi belum selesai diperiksa
  if (loading) {
    return <PageLoader label="Memeriksa sesi akun..." />;
  }

  // Jika user belum login, pindahkan ke halaman /login sambil menyimpan lokasi asal di state
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Jika sudah login, tampilkan halaman privat yang diminta
  return <Outlet />;
}

/**
 * Memastikan user sudah memiliki minimal 1 kantong aktif sebelum masuk area utama aplikasi.
 */
export function OnboardingGuard() {
  // Mengambil status apakah user sudah punya kantong aktif dan status loading
  const { hasPocket, loading } = useAuth();

  // Tampilkan layar loading selama pengecekan data kantong berlangsung
  if (loading) {
    return <PageLoader label="Menyiapkan ruang kerja..." />;
  }

  // Jika user belum memiliki kantong aktif sama sekali, arahkan ke halaman pembuatan kantong pertama
  if (!hasPocket) {
    return <Navigate to="/onboarding/pocket" replace />;
  }

  // Jika sudah punya minimal 1 kantong aktif, lanjutkan ke halaman utama aplikasi
  return <Outlet />;
}
