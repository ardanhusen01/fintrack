import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import PageLoader from '../ui/PageLoader';

/**
 * Mencegah user yang sudah login mengakses ulang halaman tamu (/login, /register, /forgot-password).
 */
export function GuestRoute() {
  const { user, hasPocket, loading } = useAuth();

  if (loading) {
    return <PageLoader label="Memeriksa sesi akun..." />;
  }

  if (user) {
    return <Navigate to={hasPocket ? '/dashboard' : '/onboarding/pocket'} replace />;
  }

  return <Outlet />;
}

/**
 * Melindungi seluruh rute privat agar hanya bisa diakses oleh user yang sudah login.
 */
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader label="Memeriksa sesi akun..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

/**
 * Memastikan user sudah memiliki minimal 1 kantong aktif sebelum masuk area utama aplikasi.
 */
export function OnboardingGuard() {
  const { hasPocket, loading } = useAuth();

  if (loading) {
    return <PageLoader label="Menyiapkan ruang kerja..." />;
  }

  if (!hasPocket) {
    return <Navigate to="/onboarding/pocket" replace />;
  }

  return <Outlet />;
}
