import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@heroui/react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AuthLayout, {
  AuthAlert,
  AuthField,
  PasswordInput,
  PasswordStrengthMeter,
} from '../../layouts/AuthLayout';
import { supabase } from '../../lib/supabaseClient';
import { translateAuthError } from '../../utils/authErrors';

/**
 * Halaman Atur Ulang Kata Sandi (/reset-password) yang diakses lewat tautan pemulihan email.
 */
export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { session, loading, hasPocket } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [updated, setUpdated] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (password.length < 6) {
      setErrorMessage('Kata sandi baru minimal terdiri dari 6 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMessage(translateAuthError(error));
        return;
      }

      setUpdated(true);
    } catch (err) {
      setErrorMessage(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      headline="Perbarui Akses Dengan Aman"
      subtitle="Gunakan kombinasi kata sandi yang kuat agar akun dan data keuangan Anda tetap terlindungi."
      previewVariant="security"
    >
      <div className="space-y-6">
        <div className="space-y-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-income-soft text-income-soft-text">
            <ShieldCheck size={20} />
          </span>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Buat Kata Sandi Baru
            </h1>
            <p className="text-sm text-muted">
              Pastikan kata sandi baru Anda kuat dan mudah Anda ingat.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-secondary px-4 py-4">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-accent"
              aria-hidden="true"
            />
            <p className="text-sm text-muted">Memverifikasi tautan pemulihan akun...</p>
          </div>
        ) : updated ? (
          <div className="space-y-4">
            <AuthAlert
              variant="success"
              title="Kata Sandi Berhasil Diperbarui"
              message="Kata sandi baru Anda sudah aktif. Anda bisa langsung melanjutkan menggunakan FinTrack."
            />

            <Button
              variant="primary"
              className="h-11 w-full rounded-xl font-semibold"
              onPress={() =>
                navigate(hasPocket ? '/dashboard' : '/onboarding/pocket', { replace: true })
              }
            >
              {hasPocket ? 'Lanjut ke Beranda' : 'Lanjut ke Pengaturan Awal'}
            </Button>
          </div>
        ) : !session ? (
          <div className="space-y-4">
            <AuthAlert
              variant="error"
              title="Tautan Tidak Berlaku atau Kedaluwarsa"
              message="Sesi pemulihan kata sandi tidak ditemukan. Silakan ajukan tautan pemulihan baru melalui halaman Lupa Kata Sandi."
            />

            <Button
              variant="primary"
              className="h-11 w-full rounded-xl font-semibold"
              onPress={() => navigate('/forgot-password', { replace: true })}
            >
              Minta Tautan Baru
            </Button>

            <div className="text-center">
              <Link to="/login" className="text-sm font-medium text-muted hover:text-foreground">
                Kembali ke Halaman Masuk
              </Link>
            </div>
          </div>
        ) : (
          <>
            <AuthAlert variant="error" message={errorMessage} />

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <AuthField id="reset-password" label="Kata Sandi Baru">
                <PasswordInput
                  id="reset-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  autoComplete="new-password"
                  isDisabled={submitting}
                />
                <PasswordStrengthMeter password={password} />
              </AuthField>

              <AuthField id="reset-confirm-password" label="Konfirmasi Kata Sandi Baru">
                <PasswordInput
                  id="reset-confirm-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  autoComplete="new-password"
                  isDisabled={submitting}
                />
              </AuthField>

              <Button
                type="submit"
                variant="primary"
                className="mt-2 h-11 w-full rounded-xl font-semibold"
                isDisabled={submitting}
              >
                {submitting ? 'Menyimpan kata sandi...' : 'Simpan Kata Sandi Baru'}
              </Button>
            </form>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
