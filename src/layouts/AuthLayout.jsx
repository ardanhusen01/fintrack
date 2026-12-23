// Mengambil hook useState dari React untuk menyimpan state sementara di dalam komponen
import { useState } from 'react';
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

// Komponen kecil untuk menampilkan kartu ilustrasi pratinjau di panel kiri halaman akun
function PreviewCard({ variant }) {
  // Jika varian kartu adalah 'structure' (dipakai di halaman Daftar)
  if (variant === 'structure') {
    // Mengembalikan tampilan kartu contoh struktur kantong & target
    return (
      // Kotak kartu transparan bergaya kaca buram (backdrop-blur)
      <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md">
        {/* Baris atas berisi judul kantong utama dan contoh saldonya */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          {/* Kolom kiri berisi label dan nama kantong */}
          <div>
            {/* Label kecil jenis kantong */}
            <p className="text-xs font-medium text-white/65">Kantong Utama</p>
            {/* Contoh nama kantong */}
            <p className="mt-0.5 text-sm font-semibold text-white">Rekening Utama</p>
          </div>
          {/* Contoh angka saldo total kantong */}
          <p className="tabular-nums text-base font-bold text-white">Rp 15.000.000</p>
        </div>

        {/* Bagian bawah berisi contoh pos alokasi dan progres target */}
        <div className="mt-4 space-y-2.5 text-xs">
          {/* Baris contoh alokasi Kebutuhan Harian */}
          <div className="flex items-center justify-between text-white/85">
            {/* Nama pos alokasi */}
            <span>Kebutuhan Harian</span>
            {/* Nominal pos alokasi */}
            <span className="tabular-nums font-semibold">Rp 7.500.000</span>
          </div>
          {/* Baris contoh alokasi Tabungan Bulanan */}
          <div className="flex items-center justify-between text-white/85">
            {/* Nama pos alokasi */}
            <span>Tabungan Bulanan</span>
            {/* Nominal pos alokasi */}
            <span className="tabular-nums font-semibold">Rp 5.000.000</span>
          </div>
          {/* Blok contoh progres target Dana Darurat */}
          <div className="pt-1">
            {/* Baris label target dan persentase pencapaian */}
            <div className="mb-1.5 flex items-center justify-between text-white/90">
              {/* Nama target tabungan */}
              <span>Target Dana Darurat</span>
              {/* Persentase target yang sudah terkumpul */}
              <span className="tabular-nums font-semibold text-[#4ADE80]">62%</span>
            </div>
            {/* Jalur latar belakang bilah progres */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              {/* Isi bilah progres hijau sepanjang 62% */}
              <div className="h-full w-[62%] rounded-full bg-[#16A36A]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Jika varian kartu adalah 'security' (dipakai di halaman Lupa & Atur Ulang Kata Sandi)
  if (variant === 'security') {
    // Mengembalikan tampilan kartu informasi keamanan pemulihan akun
    return (
      // Kotak kartu transparan bergaya kaca buram
      <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md">
        {/* Baris atas yang menyandingkan ikon perisai dan penjelasan keamanan */}
        <div className="flex items-start gap-3.5">
          {/* Kotak kecil tempat ikon perisai hijau */}
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#4ADE80]">
            {/* Ikon perisai dengan tanda centang */}
            <ShieldCheck size={20} />
          </span>
          {/* Teks judul dan deskripsi keamanan akun */}
          <div>
            {/* Judul kartu keamanan */}
            <p className="text-sm font-semibold text-white">Pemulihan Akun Terlindungi</p>
            {/* Penjelasan bahwa tautan pemulihan hanya sekali pakai */}
            <p className="mt-1 text-xs leading-relaxed text-white/75">
              Tautan pemulihan hanya berlaku satu kali dan dikirimkan langsung ke alamat email
              terdaftar Anda.
            </p>
          </div>
        </div>

        {/* Bagian bawah berisi lencana informasi tautan sekali pakai */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3.5 text-xs font-medium text-white/85">
          {/* Lencana hijau kecil dengan ikon centang */}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16A36A]/25 px-3 py-1 text-[#86EFAC]">
            {/* Ikon centang dan teks keterangan */}
            <CheckCircle2 size={12} /> Tautan Sekali Pakai
          </span>
        </div>
      </div>
    );
  }

  // Varian default ('wealth'), dipakai di halaman Masuk
  return (
    // Kotak kartu transparan berisi contoh total saldo dan pembagiannya
    <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md">
      {/* Baris label Total Saldo dan lencana status */}
      <div className="flex items-baseline justify-between">
        {/* Label saldo */}
        <span className="text-xs font-medium text-white/70">Total Saldo</span>
        {/* Lencana hijau penanda keuangan terorganisir */}
        <span className="rounded-full bg-[#16A36A]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#86EFAC]">
          Terorganisir
        </span>
      </div>
      {/* Contoh nominal total saldo */}
      <p className="mt-1 tabular-nums text-2xl font-bold tracking-tight text-white">
        Rp 48.750.000
      </p>

      {/* Daftar contoh kategori saldo lengkap dengan bilah progresnya */}
      <div className="mt-4 space-y-3 border-t border-white/10 pt-4 text-xs">
        {/* Blok contoh Kebutuhan Harian */}
        <div>
          {/* Baris nama kategori dan nominal */}
          <div className="mb-1 flex justify-between text-white/85">
            {/* Nama kategori */}
            <span>Kebutuhan Harian</span>
            {/* Nominal saldo kategori */}
            <span className="tabular-nums font-semibold">Rp 12.500.000</span>
          </div>
          {/* Jalur latar bilah progres */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            {/* Isi bilah progres biru sebesar 52% */}
            <div className="h-full w-[52%] rounded-full bg-[#3B82F6]" />
          </div>
        </div>

        {/* Blok contoh Tabungan Bulanan */}
        <div>
          {/* Baris nama kategori dan nominal */}
          <div className="mb-1 flex justify-between text-white/85">
            {/* Nama kategori */}
            <span>Tabungan Bulanan</span>
            {/* Nominal saldo kategori */}
            <span className="tabular-nums font-semibold">Rp 20.000.000</span>
          </div>
          {/* Jalur latar bilah progres */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            {/* Isi bilah progres hijau sebesar 74% */}
            <div className="h-full w-[74%] rounded-full bg-[#16A36A]" />
          </div>
        </div>

        {/* Blok contoh Dana Darurat */}
        <div>
          {/* Baris nama kategori dan nominal */}
          <div className="mb-1 flex justify-between text-white/85">
            {/* Nama kategori */}
            <span>Dana Darurat</span>
            {/* Nominal saldo kategori */}
            <span className="tabular-nums font-semibold">Rp 16.250.000</span>
          </div>
          {/* Jalur latar bilah progres */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            {/* Isi bilah progres kuning/oranye sebesar 64% */}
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
      {/* Panel Kiri: Signature Navy Vault */}
      <aside className="ft-navy-vault flex flex-col justify-between px-6 py-6 sm:px-10 lg:min-h-screen lg:px-12 lg:py-10">
        {/* Baris atas berisi logo dan tombol ganti tema khusus tampilan mobile */}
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

        {/* Bagian tengah panel kiri berisi judul besar, subjudul, dan kartu pratinjau */}
        <div className="mt-6 space-y-6 lg:my-auto lg:max-w-md">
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
          <div className="hidden lg:block">
            {/* Memanggil komponen PreviewCard sesuai prop previewVariant */}
            <PreviewCard variant={previewVariant} />
          </div>
        </div>

        {/* Bagian bawah panel kiri berisi teks hak cipta (hanya di desktop) */}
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