import { useState } from 'react';
import { Button } from '@heroui/react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import BrandLogo from '../components/ui/BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { evaluatePasswordStrength } from '../utils/authErrors';

export const AUTH_INPUT_CLASS =
  'w-full rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60';

function PreviewCard({ variant }) {
  if (variant === 'structure') {
    return (
      <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-white/65">Kantong Utama</p>
            <p className="mt-0.5 text-sm font-semibold text-white">Rekening Utama</p>
          </div>
          <p className="tabular-nums text-base font-bold text-white">Rp 15.000.000</p>
        </div>

        <div className="mt-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-white/85">
            <span>Kebutuhan Harian</span>
            <span className="tabular-nums font-semibold">Rp 7.500.000</span>
          </div>
          <div className="flex items-center justify-between text-white/85">
            <span>Tabungan Bulanan</span>
            <span className="tabular-nums font-semibold">Rp 5.000.000</span>
          </div>
          <div className="pt-1">
            <div className="mb-1.5 flex items-center justify-between text-white/90">
              <span>Target Dana Darurat</span>
              <span className="tabular-nums font-semibold text-[#4ADE80]">62%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div className="h-full w-[62%] rounded-full bg-[#16A36A]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'security') {
    return (
      <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md">
        <div className="flex items-start gap-3.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#4ADE80]">
            <ShieldCheck size={20} />
          </span>
          <div>
            <p className="text-sm font-semibold text-white">Pemulihan Akun Terlindungi</p>
            <p className="mt-1 text-xs leading-relaxed text-white/75">
              Tautan pemulihan hanya berlaku satu kali dan dikirimkan langsung ke alamat email
              terdaftar Anda.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3.5 text-xs font-medium text-white/85">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16A36A]/25 px-3 py-1 text-[#86EFAC]">
            <CheckCircle2 size={12} /> Tautan Sekali Pakai
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium text-white/70">Total Saldo</span>
        <span className="rounded-full bg-[#16A36A]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#86EFAC]">
          Terorganisir
        </span>
      </div>
      <p className="mt-1 tabular-nums text-2xl font-bold tracking-tight text-white">
        Rp 48.750.000
      </p>

      <div className="mt-4 space-y-3 border-t border-white/10 pt-4 text-xs">
        <div>
          <div className="mb-1 flex justify-between text-white/85">
            <span>Kebutuhan Harian</span>
            <span className="tabular-nums font-semibold">Rp 12.500.000</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div className="h-full w-[52%] rounded-full bg-[#3B82F6]" />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-white/85">
            <span>Tabungan Bulanan</span>
            <span className="tabular-nums font-semibold">Rp 20.000.000</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div className="h-full w-[74%] rounded-full bg-[#16A36A]" />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-white/85">
            <span>Dana Darurat</span>
            <span className="tabular-nums font-semibold">Rp 16.250.000</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div className="h-full w-[64%] rounded-full bg-[#F59E0B]" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Kotak pemberitahuan error atau sukses pada form Akun.
 */
export function AuthAlert({ variant = 'error', title, message }) {
  if (!message) return null;

  const isSuccess = variant === 'success';
  const boxClass = isSuccess
    ? 'border-income/30 bg-income-soft text-income-soft-text'
    : 'border-expense/30 bg-expense-soft text-expense-soft-text';
  const Icon = isSuccess ? CheckCircle2 : AlertCircle;

  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${boxClass}`}
      role={isSuccess ? 'status' : 'alert'}
    >
      <Icon size={18} className="mt-0.5 shrink-0" />
      <div className="space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <p className="leading-snug">{message}</p>
      </div>
    </div>
  );
}

/**
 * Pembungkus label, suffix status, dan pesan validasi untuk input halaman Akun.
 */
export function AuthField({ id, label, labelSuffix, helper, error, children }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-foreground">
          {label}
        </label>
        {labelSuffix}
      </div>
      {children}
      {error ? (
        <p className="text-xs font-medium text-expense-soft-text">{error}</p>
      ) : (
        helper && <p className="text-xs text-muted">{helper}</p>
      )}
    </div>
  );
}

/**
 * Input kata sandi dengan tombol tampilkan/sembunyikan isi kata sandi.
 */
export function PasswordInput({
  id,
  value,
  onChange,
  placeholder = 'Masukkan kata sandi',
  autoComplete = 'current-password',
  isDisabled = false,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={isDisabled}
        className={`${AUTH_INPUT_CLASS} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        disabled={isDisabled}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted transition-colors hover:text-foreground focus:outline-none"
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

/**
 * Indikator 4 segmen untuk tingkat kekuatan kata sandi.
 */
export function PasswordStrengthMeter({ password }) {
  const strength = evaluatePasswordStrength(password);
  if (!password) return null;

  return (
    <div className="space-y-1.5 pt-1">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={`h-1.5 rounded-full transition-colors ${
              segment <= strength.score ? strength.colorClass : 'bg-border'
            }`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted">Kekuatan kata sandi</span>
        <span className={`font-semibold ${strength.textClass}`}>{strength.label}</span>
      </div>
    </div>
  );
}

/**
 * Kerangka tata letak dua kolom (Asymmetric Editorial Split) untuk seluruh halaman Akun FinTrack.
 */
export default function AuthLayout({
  headline,
  subtitle,
  previewVariant = 'wealth',
  children,
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[45%_55%]">
      {/* Panel Kiri: Signature Navy Vault */}
      <aside className="ft-navy-vault flex flex-col justify-between px-6 py-6 sm:px-10 lg:min-h-screen lg:px-12 lg:py-10">
        <div className="flex items-center justify-between">
          <BrandLogo size="md" inverted />
          <Button
            variant="ghost"
            size="sm"
            onPress={toggleTheme}
            className="text-white hover:bg-white/10 lg:hidden"
            aria-label="Ubah tema tampilan"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </Button>
        </div>

        <div className="mt-6 space-y-6 lg:my-auto lg:max-w-md">
          <div className="space-y-3">
            <h2 className="text-2xl font-bold leading-snug tracking-tight text-white lg:text-3xl">
              {headline}
            </h2>
            <p className="text-sm leading-relaxed text-white/75">{subtitle}</p>
          </div>

          <div className="hidden lg:block">
            <PreviewCard variant={previewVariant} />
          </div>
        </div>

        <div className="hidden items-center text-xs text-white/60 lg:flex">
          <span>© 2026 FinTrack</span>
        </div>
      </aside>

      {/* Panel Kanan: Kanvas Formulir Terbuka */}
      <main className="flex min-h-[calc(100vh-148px)] flex-col bg-surface px-6 py-8 sm:px-10 lg:min-h-screen lg:px-14 lg:py-10">
        <div className="hidden justify-end lg:flex">
          <Button
            variant="secondary"
            size="sm"
            onPress={toggleTheme}
            aria-label="Ubah tema tampilan"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </Button>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-4 lg:py-8">{children}</div>
      </main>
    </div>
  );
}