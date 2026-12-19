import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@heroui/react';
import { ArrowLeft, KeyRound } from 'lucide-react';
import AuthLayout, {
  AUTH_INPUT_CLASS,
  AuthAlert,
  AuthField,
} from '../../layouts/AuthLayout';
import { supabase } from '../../lib/supabaseClient';
import { translateAuthError } from '../../utils/authErrors';

/**
 * Halaman Lupa Kata Sandi (/forgot-password) untuk mengirim tautan pemulihan ke email user.
 */
export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [sentToEmail, setSentToEmail] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Mohon masukkan alamat email yang valid.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        setErrorMessage(translateAuthError(error));
        return;
      }

      setSentToEmail(trimmedEmail);
    } catch (err) {
      setErrorMessage(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      headline="Keamanan Akun Tetap Terjaga"
      subtitle="Kami memastikan hanya Anda yang dapat mengatur ulang akses ke catatan keuangan pribadi Anda."
      previewVariant="security"
    >
      <div className="space-y-6">
        <div className="space-y-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-info-soft text-accent">
            <KeyRound size={20} />
          </span>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Lupa Kata Sandi?</h1>
            <p className="text-sm leading-relaxed text-muted">
              Masukkan alamat email akun FinTrack Anda. Kami akan mengirimkan tautan aman untuk
              mengatur ulang kata sandi.
            </p>
          </div>
        </div>

        {sentToEmail ? (
          <div className="space-y-4">
            <AuthAlert
              variant="success"
              title="Tautan Pemulihan Terkirim"
              message={`Silakan periksa kotak masuk atau folder spam pada email ${sentToEmail}, lalu klik tautan untuk membuat kata sandi baru.`}
            />

            <Button
              variant="primary"
              className="h-11 w-full rounded-xl font-semibold"
              onPress={() => navigate('/login', { replace: true })}
            >
              Kembali ke Halaman Masuk
            </Button>

            <button
              type="button"
              onClick={() => setSentToEmail('')}
              className="block w-full text-center text-xs font-medium text-muted hover:text-foreground"
            >
              Belum menerima email? Kirim ulang dengan alamat lain
            </button>
          </div>
        ) : (
          <>
            <AuthAlert variant="error" message={errorMessage} />

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <AuthField id="forgot-email" label="Alamat Email Terdaftar">
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  autoComplete="email"
                  disabled={submitting}
                  className={AUTH_INPUT_CLASS}
                />
              </AuthField>

              <Button
                type="submit"
                variant="primary"
                className="h-11 w-full rounded-xl font-semibold"
                isDisabled={submitting}
              >
                {submitting ? 'Mengirim tautan...' : 'Kirim Tautan Atur Ulang Kata Sandi'}
              </Button>
            </form>

            <div className="pt-1 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
              >
                <ArrowLeft size={15} />
                <span>Kembali ke Halaman Masuk</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
