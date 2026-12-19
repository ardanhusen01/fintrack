import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Checkbox } from '@heroui/react';
import AuthLayout, {
  AUTH_INPUT_CLASS,
  AuthAlert,
  AuthField,
  PasswordInput,
} from '../../layouts/AuthLayout';
import { supabase } from '../../lib/supabaseClient';
import { translateAuthError } from '../../utils/authErrors';

const REMEMBER_EMAIL_KEY = 'fintrack-remember-email';

function readRememberedEmail() {
  try {
    return window.localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

/**
 * Halaman Masuk (/login) dengan validasi Bahasa Indonesia dan fitur Ingat Saya.
 */
export default function LoginPage() {
  const initialEmail = readRememberedEmail();

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(Boolean(initialEmail));
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Mohon masukkan alamat email yang valid.');
      return;
    }

    if (!password) {
      setErrorMessage('Mohon masukkan kata sandi Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setErrorMessage(translateAuthError(error));
        return;
      }

      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
        } else {
          window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // Abaikan jika penyimpanan lokal tidak tersedia
      }
    } catch (err) {
      setErrorMessage(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      headline="Kendalikan Setiap Rupiah Dengan Tenang"
      subtitle="Pisahkan kantong keuangan, atur pos alokasi, dan pantau perkembangan target tabungan Anda dalam satu tempat."
      previewVariant="wealth"
    >
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Selamat datang kembali!
          </h1>
          <p className="text-sm text-muted">
            Masuk untuk memantau kantong, transaksi, dan target tabungan Anda.
          </p>
        </div>

        <AuthAlert variant="error" message={errorMessage} />

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <AuthField id="login-email" label="Alamat Email">
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              autoComplete="email"
              disabled={submitting}
              className={AUTH_INPUT_CLASS}
            />
          </AuthField>

          <AuthField id="login-password" label="Kata Sandi">
            <PasswordInput
              id="login-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              autoComplete="current-password"
              isDisabled={submitting}
            />
          </AuthField>

          <div className="flex items-center justify-between gap-3 pt-1">
            <Checkbox
              id="remember-me"
              isSelected={rememberMe}
              onChange={setRememberMe}
              isDisabled={submitting}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <span className="text-sm text-foreground">Ingat Saya</span>
              </Checkbox.Content>
            </Checkbox>

            <Link
              to="/forgot-password"
              className="text-sm font-medium text-accent transition-colors hover:underline"
            >
              Lupa Kata Sandi?
            </Link>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="mt-2 h-11 w-full rounded-xl font-semibold"
            isDisabled={submitting}
          >
            {submitting ? 'Sedang memproses...' : 'Masuk'}
          </Button>
        </form>

        <p className="text-center text-sm text-muted">
          Belum punya akun?{' '}
          <Link to="/register" className="font-semibold text-accent hover:underline">
            Daftar sekarang.
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
