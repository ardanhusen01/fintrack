import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Checkbox } from '@heroui/react';
import LegalModal from '../../components/ui/LegalModal';
import AuthLayout, {
  AUTH_INPUT_CLASS,
  AuthAlert,
  AuthField,
  PasswordInput,
  PasswordStrengthMeter,
} from '../../layouts/AuthLayout';
import { supabase } from '../../lib/supabaseClient';
import {
  isValidUsernameFormat,
  normalizeUsername,
  translateAuthError,
} from '../../utils/authErrors';

function UsernameBadge({ status }) {
  if (status === 'checking') {
    return (
      <span className="rounded-full bg-surface-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted">
        Memeriksa...
      </span>
    );
  }

  if (status === 'available') {
    return (
      <span className="rounded-full bg-income-soft px-2.5 py-0.5 text-[11px] font-semibold text-income-soft-text">
        Tersedia
      </span>
    );
  }

  if (status === 'taken') {
    return (
      <span className="rounded-full bg-expense-soft px-2.5 py-0.5 text-[11px] font-semibold text-expense-soft-text">
        Sudah digunakan
      </span>
    );
  }

  return null;
}

/**
 * Halaman Pendaftaran Akun Baru (/register) dengan cek ketersediaan nama pengguna langsung.
 */
export default function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState('idle');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [needsEmailConfirmation, setNeedsEmailConfirmation] = useState(false);
  const [activeLegalDoc, setActiveLegalDoc] = useState(null);

  useEffect(() => {
    const normalized = normalizeUsername(username);
    if (!normalized) {
      setUsernameStatus('idle');
      return;
    }

    if (!isValidUsernameFormat(normalized)) {
      setUsernameStatus('invalid');
      return;
    }

    let cancelled = false;
    setUsernameStatus('checking');

    const timer = window.setTimeout(async () => {
      const { data, error } = await supabase.rpc('is_username_available', {
        p_username: normalized,
      });

      if (cancelled) return;
      if (error) {
        setUsernameStatus('idle');
        return;
      }

      setUsernameStatus(data ? 'available' : 'taken');
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username]);

  const usernameError =
    usernameStatus === 'invalid'
      ? 'Gunakan 3–24 karakter berupa huruf kecil, angka, atau garis bawah (_).'
      : usernameStatus === 'taken'
        ? 'Nama pengguna sudah digunakan. Silakan pilih yang lain.'
        : '';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    const trimmedName = fullName.trim();
    const normalizedUser = normalizeUsername(username);
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setErrorMessage('Nama lengkap minimal terdiri dari 2 huruf.');
      return;
    }

    if (!isValidUsernameFormat(normalizedUser)) {
      setErrorMessage(
        'Nama pengguna harus 3–24 karakter (huruf kecil, angka, atau garis bawah).'
      );
      return;
    }

    if (usernameStatus === 'checking') {
      setErrorMessage('Mohon tunggu sebentar, sistem sedang memeriksa nama pengguna.');
      return;
    }

    if (usernameStatus === 'taken') {
      setErrorMessage('Nama pengguna sudah digunakan. Silakan pilih nama pengguna lain.');
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Mohon masukkan alamat email yang valid.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    if (!acceptTerms || !acceptPrivacy) {
      setErrorMessage('Anda wajib menyetujui Syarat & Ketentuan serta Kebijakan Privasi.');
      return;
    }

    setSubmitting(true);
    try {
      const { data: isAvailable, error: checkError } = await supabase.rpc(
        'is_username_available',
        { p_username: normalizedUser }
      );

      if (!checkError && isAvailable === false) {
        setUsernameStatus('taken');
        setErrorMessage('Nama pengguna baru saja digunakan. Silakan pilih yang lain.');
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            full_name: trimmedName,
            username: normalizedUser,
          },
        },
      });

      if (error) {
        setErrorMessage(translateAuthError(error));
        return;
      }

      if (!data?.session) {
        setNeedsEmailConfirmation(true);
      }
    } catch (err) {
      setErrorMessage(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (needsEmailConfirmation) {
    return (
      <AuthLayout
        headline="Bangun Kebiasaan Finansial yang Terstruktur"
        subtitle="Daftar gratis untuk memisahkan kantong keuangan dan memantau arus kas harian Anda."
        previewVariant="structure"
      >
        <div className="space-y-6">
          <AuthAlert
            variant="success"
            title="Pendaftaran Berhasil! Cek Email Anda"
            message={`Kami telah mengirimkan tautan konfirmasi ke ${email.trim()}. Buka tautan tersebut untuk mengaktifkan akun FinTrack Anda.`}
          />

          <Button
            variant="primary"
            className="h-11 w-full rounded-xl font-semibold"
            onPress={() => navigate('/login', { replace: true })}
          >
            Kembali ke Halaman Masuk
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      headline="Bangun Kebiasaan Finansial yang Terstruktur"
      subtitle="Daftar gratis untuk memisahkan kantong keuangan, alokasi dana, dan target tabungan."
      previewVariant="structure"
    >
      <div className="space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Buat Akun FinTrack</h1>
          <p className="text-sm text-muted">
            Mulai atur keuangan pribadi yang lebih rapi dalam hitungan menit.
          </p>
        </div>

        <AuthAlert variant="error" message={errorMessage} />

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <AuthField id="register-fullname" label="Nama Lengkap">
            <input
              id="register-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Contoh: Ardan Husen"
              autoComplete="name"
              disabled={submitting}
              className={AUTH_INPUT_CLASS}
            />
          </AuthField>

          <AuthField
            id="register-username"
            label="Nama Pengguna"
            labelSuffix={<UsernameBadge status={usernameStatus} />}
            error={usernameError}
            helper="Huruf kecil, angka, atau garis bawah (_), minimal 3 karakter."
          >
            <input
              id="register-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
              placeholder="contoh: ardanhusen"
              autoComplete="username"
              disabled={submitting}
              className={AUTH_INPUT_CLASS}
            />
          </AuthField>

          <AuthField id="register-email" label="Alamat Email">
            <input
              id="register-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              autoComplete="email"
              disabled={submitting}
              className={AUTH_INPUT_CLASS}
            />
          </AuthField>

          <AuthField id="register-password" label="Kata Sandi">
            <PasswordInput
              id="register-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              autoComplete="new-password"
              isDisabled={submitting}
            />
            <PasswordStrengthMeter password={password} />
          </AuthField>

          <AuthField id="register-confirm-password" label="Konfirmasi Kata Sandi">
            <PasswordInput
              id="register-confirm-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi kata sandi Anda"
              autoComplete="new-password"
              isDisabled={submitting}
            />
          </AuthField>

          <div className="space-y-2.5 pt-1">
            <div className="flex items-start gap-2.5">
              <Checkbox
                id="accept-terms"
                isSelected={acceptTerms}
                onChange={(nextSelected) => {
                  if (nextSelected) {
                    setActiveLegalDoc('terms');
                  } else {
                    setAcceptTerms(false);
                  }
                }}
                isDisabled={submitting}
                aria-label="Setujui Syarat & Ketentuan Layanan FinTrack"
                className="mt-0.5 shrink-0"
              >
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                </Checkbox.Content>
              </Checkbox>
              <p className="text-xs leading-relaxed text-foreground">
                Saya menyetujui{' '}
                <button
                  type="button"
                  onClick={() => setActiveLegalDoc('terms')}
                  className="font-semibold text-accent hover:underline"
                >
                  Syarat &amp; Ketentuan Layanan
                </button>{' '}
                FinTrack
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <Checkbox
                id="accept-privacy"
                isSelected={acceptPrivacy}
                onChange={(nextSelected) => {
                  if (nextSelected) {
                    setActiveLegalDoc('privacy');
                  } else {
                    setAcceptPrivacy(false);
                  }
                }}
                isDisabled={submitting}
                aria-label="Setujui Kebijakan Privasi pengelolaan data akun"
                className="mt-0.5 shrink-0"
              >
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                </Checkbox.Content>
              </Checkbox>
              <p className="text-xs leading-relaxed text-foreground">
                Saya menyetujui{' '}
                <button
                  type="button"
                  onClick={() => setActiveLegalDoc('privacy')}
                  className="font-semibold text-accent hover:underline"
                >
                  Kebijakan Privasi
                </button>{' '}
                pengelolaan data akun
              </p>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="mt-2 h-11 w-full rounded-xl font-semibold"
            isDisabled={submitting}
          >
            {submitting ? 'Mendaftarkan akun...' : 'Daftar'}
          </Button>
        </form>

        <p className="text-center text-sm text-muted">
          Sudah punya akun?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Masuk di sini.
          </Link>
        </p>
      </div>

      <LegalModal
        docType={activeLegalDoc}
        onClose={() => setActiveLegalDoc(null)}
        onAgree={() => {
          if (activeLegalDoc === 'terms') setAcceptTerms(true);
          if (activeLegalDoc === 'privacy') setAcceptPrivacy(true);
        }}
      />
    </AuthLayout>
  );
}
