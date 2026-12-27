// Mengambil hook useEffect dan useState dari React untuk state sementara & efek animasi ringan
import { useEffect, useState } from 'react';
// Mengambil Framer Motion untuk animasi bar keuangan halus di panel samping desktop
import { motion } from 'framer-motion';
// Mengambil komponen tombol Button dari library UI HeroUI
import { Button } from '@heroui/react';
// Mengambil ikon-ikon yang dibutuhkan dari library lucide-react
import {
  // Ikon tanda seru dalam lingkaran untuk pesan error
  AlertCircle,
  // Ikon centang dalam lingkaran untuk pesan sukses
  CheckCircle2,
  // Ikon mata terbuka untuk menampilkan kata sandi
  Eye,
  // Ikon mata dicoret untuk menyembunyikan kata sandi
  EyeOff,
  // Ikon bulan untuk tombol pindah ke mode gelap
  Moon,
  // Ikon perisai centang untuk tampilan keamanan
  ShieldCheck,
  // Ikon matahari untuk tombol pindah ke mode terang
  Sun,
} from 'lucide-react';
// Mengambil komponen logo merek FinTrack
import BrandLogo from '../components/ui/BrandLogo';
// Mengambil hook useTheme untuk membaca dan mengubah tema terang/gelap
import { useTheme } from '../context/ThemeContext';
// Mengambil fungsi evaluatePasswordStrength untuk menilai seberapa kuat kata sandi
import { evaluatePasswordStrength } from '../utils/authErrors';

// Kumpulan class Tailwind bersama agar tampilan semua kotak input halaman akun seragam
export const AUTH_INPUT_CLASS =
  'w-full rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60';

// Kalimat ringkas untuk kotak showcase mengetik ringan di panel kiri desktop
const AUTH_TYPING_PHRASES = [
  'Catat pemasukan & pengeluaran dengan rapi.',
  'Bagi saldo ke kantong sesuai kebutuhanmu.',
  'Pantau target tabungan hingga 100% tercapai.',
];

// Kotak showcase animasi mengetik ringan (khusus desktop, hormati prefers-reduced-motion)
function AuthTypingShowcase() {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charCount, setCharCount] = useState(AUTH_TYPING_PHRASES[0].length);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) {
        setPhraseIdx(0);
        setCharCount(AUTH_TYPING_PHRASES[0].length);
        setIsDeleting(false);
      }
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const current = AUTH_TYPING_PHRASES[phraseIdx];
    const delay = isDeleting ? 28 : charCount === current.length ? 2100 : 48;

    const timer = setTimeout(() => {
      if (!isDeleting && charCount < current.length) {
        setCharCount((c) => c + 1);
      } else if (!isDeleting && charCount === current.length) {
        setIsDeleting(true);
      } else if (isDeleting && charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        setIsDeleting(false);
        setPhraseIdx((i) => (i + 1) % AUTH_TYPING_PHRASES.length);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [charCount, isDeleting, phraseIdx, reducedMotion]);

  const text = reducedMotion
    ? AUTH_TYPING_PHRASES[0]
    : AUTH_TYPING_PHRASES[phraseIdx].slice(0, charCount);

  return (
    <div className="rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-xs text-white/90">
      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-200/80">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" aria-hidden="true" />
          Ringkasan FinTrack
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#16A36A]" aria-hidden="true" />
          <span className="h-1.5 w-1.5 rounded-full bg-[#DC5252]" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-1.5 min-h-[1.25rem] font-medium leading-relaxed text-white">
        {text}
        {!reducedMotion && (
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse bg-[#60A5FA] align-middle"
          />
        )}
      </p>
    </div>
  );
}

// Hook pembaca preferensi reduced motion untuk animasi panel samping desktop
function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return reduced;
}

// Hook count-up angka halus (0 -> target) yang sinkron dengan durasi pengisian bar
function useCountUp(target, { durationMs = 1100, delayMs = 0, reducedMotion = false, resetKey = '' }) {
  const [value, setValue] = useState(reducedMotion ? target : 0);

  useEffect(() => {
    if (reducedMotion) {
      setValue(target);
      return;
    }

    let rafId = 0;
    let startTime = 0;
    setValue(0);

    const timer = setTimeout(() => {
      startTime = performance.now();
      const tick = (now) => {
        const t = Math.min((now - startTime) / durationMs, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        setValue(Math.round(target * eased));
        if (t < 1) rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      clearTimeout(timer);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [target, durationMs, delayMs, reducedMotion, resetKey]);

  return value;
}

function formatIdr(n) {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

function AnimatedBarRow({ label, amount, percent, colorClass, delaySec, reducedMotion, resetKey, showPercent = false }) {
  const animAmount = useCountUp(amount, {
    durationMs: 1100,
    delayMs: delaySec * 1000,
    reducedMotion,
    resetKey,
  });
  const animPercent = useCountUp(percent, {
    durationMs: 1100,
    delayMs: delaySec * 1000,
    reducedMotion,
    resetKey,
  });

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-white/85">
        <span>{label}</span>
        <span className="tabular-nums font-semibold">
          {showPercent ? (
            <span className="text-[#4ADE80]">{animPercent}%</span>
          ) : (
            formatIdr(animAmount)
          )}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
        <motion.div
          key={`${resetKey}-${label}`}
          initial={reducedMotion ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 1.1, delay: delaySec, ease: [0.16, 1, 0.3, 1] }
          }
          style={{ width: `${percent}%`, transformOrigin: 'left' }}
          className={`h-full rounded-full ${colorClass}`}
        />
      </div>
    </div>
  );
}

// Komponen kecil untuk menampilkan kartu ilustrasi pratinjau di panel kiri halaman akun
function PreviewCard({ variant }) {
  const reducedMotion = usePrefersReducedMotion();
  const totalStructure = useCountUp(15000000, { durationMs: 1150, reducedMotion, resetKey: variant });
  const structNeed = useCountUp(7500000, { durationMs: 1050, delayMs: 120, reducedMotion, resetKey: variant });
  const structSave = useCountUp(5000000, { durationMs: 1050, delayMs: 240, reducedMotion, resetKey: variant });
  const totalWealth = useCountUp(48750000, { durationMs: 1200, reducedMotion, resetKey: variant });

  // Jika varian kartu adalah 'structure' (dipakai di halaman Daftar)
  if (variant === 'structure') {
    return (
      <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-white/65">Kantong Utama</p>
            <p className="mt-0.5 text-sm font-semibold text-white">Rekening Utama</p>
          </div>
          <p className="tabular-nums text-base font-bold text-white">
            {formatIdr(totalStructure)}
          </p>
        </div>

        <div className="mt-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-white/85">
            <span>Kebutuhan Harian</span>
            <span className="tabular-nums font-semibold">{formatIdr(structNeed)}</span>
          </div>
          <div className="flex items-center justify-between text-white/85">
            <span>Tabungan Bulanan</span>
            <span className="tabular-nums font-semibold">{formatIdr(structSave)}</span>
          </div>
          <div className="pt-1">
            <AnimatedBarRow
              label="Target Dana Darurat"
              amount={0}
              percent={62}
              colorClass="bg-[#16A36A]"
              delaySec={0.28}
              reducedMotion={reducedMotion}
              resetKey={variant}
              showPercent
            />
          </div>
        </div>
      </div>
    );
  }

  // Jika varian kartu adalah 'security' (dipakai di halaman Lupa & Atur Ulang Kata Sandi)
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

  // Varian default ('wealth'), dipakai di halaman Masuk
  return (
    <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium text-white/70">Total Saldo</span>
        <span className="rounded-full bg-[#16A36A]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#86EFAC]">
          Terorganisir
        </span>
      </div>
      <p className="mt-1 tabular-nums text-2xl font-bold tracking-tight text-white">
        {formatIdr(totalWealth)}
      </p>

      <div className="mt-4 space-y-3 border-t border-white/10 pt-4 text-xs">
        <AnimatedBarRow
          label="Kebutuhan Harian"
          amount={12500000}
          percent={52}
          colorClass="bg-[#3B82F6]"
          delaySec={0.08}
          reducedMotion={reducedMotion}
          resetKey={variant}
        />
        <AnimatedBarRow
          label="Tabungan Bulanan"
          amount={20000000}
          percent={74}
          colorClass="bg-[#16A36A]"
          delaySec={0.22}
          reducedMotion={reducedMotion}
          resetKey={variant}
        />
        <AnimatedBarRow
          label="Dana Darurat"
          amount={16250000}
          percent={64}
          colorClass="bg-[#F59E0B]"
          delaySec={0.36}
          reducedMotion={reducedMotion}
          resetKey={variant}
        />
      </div>
    </div>
  );
}

/**
 * Kotak pemberitahuan error atau sukses pada form Akun.
 */
// Komponen AuthAlert untuk menampilkan pesan sukses (hijau) atau error (merah)
export function AuthAlert({ variant = 'error', title, message }) {
  // Jika tidak ada pesan, jangan tampilkan apa pun di layar
  if (!message) return null;

  // Menentukan apakah alert ini berjenis sukses atau error
  const isSuccess = variant === 'success';
  // Memilih warna kotak sesuai jenis pesan (hijau untuk sukses, merah untuk error)
  const boxClass = isSuccess
    ? 'border-income/30 bg-income-soft text-income-soft-text'
    : 'border-expense/30 bg-expense-soft text-expense-soft-text';
  // Memilih komponen ikon sesuai jenis pesan
  const Icon = isSuccess ? CheckCircle2 : AlertCircle;

  // Mengembalikan elemen kotak pemberitahuan
  return (
    // Kotak alert dengan atribut role agar ramah pembaca layar (aksesibilitas)
    <div
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${boxClass}`}
      role={isSuccess ? 'status' : 'alert'}
    >
      {/* Ikon penanda sukses atau error */}
      <Icon size={18} className="mt-0.5 shrink-0" />
      {/* Pembungkus judul dan isi pesan */}
      <div className="space-y-0.5">
        {/* Menampilkan judul hanya jika prop title diberikan */}
        {title && <p className="font-semibold">{title}</p>}
        {/* Isi teks pemberitahuan */}
        <p className="leading-snug">{message}</p>
      </div>
    </div>
  );
}

/**
 * Pembungkus label, suffix status, dan pesan validasi untuk input halaman Akun.
 */
// Komponen AuthField agar setiap input punya label, info tambahan, dan pesan error yang rapi
export function AuthField({ id, label, labelSuffix, helper, error, children }) {
  // Mengembalikan pembungkus satu baris field formulir
  return (
    // Jarak vertikal tipis antar label, input, dan pesan bantuan
    <div className="space-y-1.5">
      {/* Baris label di kiri dan suffix opsional (misalnya lencana status) di kanan */}
      <div className="flex items-center justify-between gap-2">
        {/* Label yang terhubung ke input lewat htmlFor={id} */}
        <label htmlFor={id} className="block text-sm font-medium text-foreground">
          {/* Teks label */}
          {label}
        </label>
        {/* Elemen tambahan di kanan label jika ada */}
        {labelSuffix}
      </div>
      {/* Elemen input yang dimasukkan sebagai children */}
      {children}
      {/* Jika ada error tampilkan pesan error merah; jika tidak, tampilkan helper text jika tersedia */}
      {error ? (
        // Teks pesan error validasi
        <p className="text-xs font-medium text-expense-soft-text">{error}</p>
      ) : (
        // Teks petunjuk pengisian di bawah input
        helper && <p className="text-xs text-muted">{helper}</p>
      )}
    </div>
  );
}

/**
 * Input kata sandi dengan tombol tampilkan/sembunyikan isi kata sandi.
 */
// Komponen PasswordInput khusus untuk mengisi kata sandi dengan ikon mata
export function PasswordInput({
  id,
  value,
  onChange,
  placeholder = 'Masukkan kata sandi',
  autoComplete = 'current-password',
  isDisabled = false,
}) {
  // State untuk mengatur apakah kata sandi terlihat (true) atau disembunyikan (false)
  const [visible, setVisible] = useState(false);

  // Mengembalikan kotak input yang dilengkapi tombol ikon mata di sisi kanan
  return (
    // Pembungkus relatif agar tombol ikon mata bisa diposisikan di dalam ujung kanan input
    <div className="relative">
      {/* Elemen input dengan tipe berubah antara 'text' dan 'password' */}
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
      {/* Tombol untuk mengganti status terlihat/tersembunyi kata sandi */}
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        disabled={isDisabled}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted transition-colors hover:text-foreground focus:outline-none"
      >
        {/* Jika visible true tampilkan ikon EyeOff, selain itu tampilkan ikon Eye */}
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

/**
 * Indikator 4 segmen untuk tingkat kekuatan kata sandi.
 */
// Komponen PasswordStrengthMeter untuk menunjukkan apakah kata sandi lemah atau kuat
export function PasswordStrengthMeter({ password }) {
  // Menghitung skor, label, dan warna kekuatan kata sandi
  const strength = evaluatePasswordStrength(password);
  // Jika kolom kata sandi masih kosong, sembunyikan indikator
  if (!password) return null;

  // Mengembalikan tampilan 4 bar indikator dan label kekuatannya
  return (
    // Pembungkus indikator kekuatan kata sandi
    <div className="space-y-1.5 pt-1">
      {/* Grid 4 kolom untuk menampilkan 4 batang indikator */}
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {/* Melakukan perulangan untuk segmen ke-1 sampai ke-4 */}
        {[1, 2, 3, 4].map((segment) => (
          // Setiap segmen diwarnai sesuai skor kekuatan, sisanya abu-abu (bg-border)
          <span
            key={segment}
            className={`h-1.5 rounded-full transition-colors ${
              segment <= strength.score ? strength.colorClass : 'bg-border'
            }`}
          />
        ))}
      </div>
      {/* Baris teks keterangan kekuatan kata sandi */}
      <div className="flex items-center justify-between text-xs">
        {/* Label kiri */}
        <span className="text-muted">Kekuatan kata sandi</span>
        {/* Label kanan yang menampilkan hasil penilaian (misal: Lemah, Kuat) */}
        <span className={`font-semibold ${strength.textClass}`}>{strength.label}</span>
      </div>
    </div>
  );
}

/**
 * Kerangka tata letak dua kolom (Asymmetric Editorial Split) untuk seluruh halaman Akun FinTrack.
 */
// Komponen utama AuthLayout yang membungkus halaman Masuk, Daftar, Lupa Sandi, dan Reset Sandi
export default function AuthLayout({
  headline,
  subtitle,
  previewVariant = 'wealth',
  children,
}) {
  // Mengambil tema aktif dan fungsi untuk mengganti tema terang/gelap
  const { theme, toggleTheme } = useTheme();

  // Mengembalikan tata letak dua kolom pada layar besar (45% kiri navy, 55% kanan form)
  return (
    // Pembungkus utama minimal setinggi layar penuh
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[45%_55%]">
      {/* Panel Kiri: Signature Navy Vault (logo & footer di kiri; blok utama simetris di tengah) */}
      <aside className="ft-navy-vault flex flex-col justify-between px-6 py-6 sm:px-10 lg:min-h-screen lg:px-12 lg:py-10">
        {/* Baris atas berisi logo (pojok kiri atas, sejajar vertikal tombol tema kanan) & tombol tema mobile */}
        <div className="flex items-center justify-between">
          {/* Logo FinTrack versi terang (inverted) di atas latar biru tua */}
          <BrandLogo size="md" inverted />
          {/* Tombol ganti tema yang hanya muncul di layar kecil (di bawah breakpoint lg) */}
          <Button
            variant="ghost"
            size="sm"
            onPress={toggleTheme}
            className="text-white hover:bg-white/10 lg:hidden"
            aria-label="Ubah tema tampilan"
          >
            {/* Menampilkan ikon matahari saat gelap atau bulan saat terang */}
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {/* Teks keterangan mode tema */}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </Button>
        </div>

        {/* Blok konten utama tetap simetris di tengah panel dengan teks rata kiri */}
        <div className="mx-auto mt-6 w-full max-w-[440px] space-y-6 lg:my-auto">
          {/* Blok teks headline dan subtitle */}
          <div className="space-y-3">
            {/* Judul promosi utama */}
            <h2 className="text-2xl font-bold leading-snug tracking-tight text-white lg:text-3xl">
              {/* Isi teks judul dari prop headline */}
              {headline}
            </h2>
            {/* Deskripsi pendukung di bawah judul */}
            <p className="text-sm leading-relaxed text-white/75">{subtitle}</p>
          </div>

          {/* Kartu pratinjau yang hanya ditampilkan di layar desktop */}
          <div className="hidden space-y-3 lg:block">
            {/* Memanggil komponen PreviewCard sesuai prop previewVariant */}
            <PreviewCard variant={previewVariant} />
            {/* Showcase efek mengetik ringan senada Landing Page (khusus layar lebar) */}
            <AuthTypingShowcase />
          </div>
        </div>

        {/* Bagian bawah panel kiri: lurus sejajar dengan tepi kiri logo di atasnya */}
        <div className="hidden items-center text-xs text-white/60 lg:flex">
          {/* Keterangan hak cipta FinTrack */}
          <span>© 2026 FinTrack</span>
        </div>
      </aside>

      {/* Panel Kanan: Kanvas Formulir Terbuka */}
      <main className="flex min-h-[calc(100vh-148px)] flex-col bg-surface px-6 py-8 sm:px-10 lg:min-h-screen lg:px-14 lg:py-10">
        {/* Baris atas kanan berisi tombol ganti tema khusus tampilan desktop */}
        <div className="hidden justify-end lg:flex">
          {/* Tombol ganti tema terang/gelap */}
          <Button
            variant="secondary"
            size="sm"
            onPress={toggleTheme}
            aria-label="Ubah tema tampilan"
          >
            {/* Menampilkan ikon sesuai tema aktif */}
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {/* Menampilkan label tujuan mode berikutnya */}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </Button>
        </div>

        {/* Area tengah tempat konten formulir (children) ditampilkan dengan lebar maksimal */}
        <div className="mx-auto my-auto w-full max-w-md py-4 lg:py-8">{children}</div>
      </main>
    </div>
  );
}