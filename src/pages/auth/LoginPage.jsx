// Mengambil hook useState dari React untuk mengelola state form login
import { useState } from 'react';
// Mengambil komponen Link dari react-router-dom untuk pindah halaman tanpa reload
import { Link } from 'react-router-dom';
// Mengambil komponen Button dan Checkbox dari library UI HeroUI
import { Button, Checkbox } from '@heroui/react';
// Mengambil layout dan komponen bantu khusus halaman akun dari AuthLayout
import AuthLayout, {
  // Class CSS standar untuk input halaman akun
  AUTH_INPUT_CLASS,
  // Komponen kotak pemberitahuan error/sukses
  AuthAlert,
  // Komponen pembungkus label dan input
  AuthField,
  // Komponen input kata sandi dengan tombol lihat/sembunyikan
  PasswordInput,
} from '../../layouts/AuthLayout';
// Mengambil klien Supabase untuk proses autentikasi masuk akun
import { supabase } from '../../lib/supabaseClient';
// Mengambil fungsi penerjemah pesan error auth Supabase ke Bahasa Indonesia
import { translateAuthError } from '../../utils/authErrors';

// Nama kunci di localStorage untuk menyimpan email pengguna saat fitur Ingat Saya dicentang
const REMEMBER_EMAIL_KEY = 'fintrack-remember-email';

// Fungsi bantuan untuk membaca email yang sebelumnya tersimpan di browser
function readRememberedEmail() {
  // Menggunakan try-catch agar aplikasi tetap aman jika akses localStorage diblokir browser
  try {
    // Mengambil email tersimpan, atau teks kosong jika belum pernah disimpan
    return window.localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
  } catch {
    // Mengembalikan teks kosong jika terjadi kesalahan saat membaca penyimpanan lokal
    return '';
  }
}

/**
 * Halaman Masuk (/login) dengan validasi Bahasa Indonesia dan fitur Ingat Saya.
 */
// Komponen utama halaman Login
export default function LoginPage() {
  // Membaca email yang diingat (jika ada) untuk langsung mengisi kolom email
  const initialEmail = readRememberedEmail();

  // State untuk menyimpan teks email yang diketik pengguna
  const [email, setEmail] = useState(initialEmail);
  // State untuk menyimpan kata sandi yang diketik pengguna
  const [password, setPassword] = useState('');
  // State untuk status centang Ingat Saya (otomatis tercentang jika ada email tersimpan)
  const [rememberMe, setRememberMe] = useState(Boolean(initialEmail));
  // State penanda apakah form sedang dikirim ke server
  const [submitting, setSubmitting] = useState(false);
  // State untuk menyimpan pesan error yang ditampilkan ke pengguna
  const [errorMessage, setErrorMessage] = useState('');

  // Fungsi yang dijalankan saat pengguna menekan tombol Masuk
  const handleSubmit = async (event) => {
    // Mencegah halaman browser melakukan reload otomatis saat form dikirim
    event.preventDefault();
    // Menghapus pesan error lama setiap kali pengguna mencoba masuk lagi
    setErrorMessage('');

    // Menghapus spasi di awal dan akhir email
    const trimmedEmail = email.trim();
    // Mengecek apakah email kosong atau formatnya tidak sesuai (misal tidak ada @)
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      // Menampilkan pesan peringatan jika email tidak valid
      setErrorMessage('Mohon masukkan alamat email yang valid.');
      // Menghentikan proses login
      return;
    }

    // Mengecek apakah kolom kata sandi masih kosong
    if (!password) {
      // Menampilkan pesan peringatan jika kata sandi belum diisi
      setErrorMessage('Mohon masukkan kata sandi Anda.');
      // Menghentikan proses login
      return;
    }

    // Menyalakan status loading agar tombol dan input dinonaktifkan sementara
    setSubmitting(true);
    // Menjalankan permintaan login ke server Supabase
    try {
      // Mengirim email dan kata sandi ke Supabase Auth
      const { error } = await supabase.auth.signInWithPassword({
        // Alamat email yang sudah dirapikan
        email: trimmedEmail,
        // Kata sandi pengguna
        password,
      });

      // Jika Supabase mengembalikan error (misal kata sandi salah)
      if (error) {
        // Menerjemahkan pesan error ke Bahasa Indonesia lalu menampilkannya
        setErrorMessage(translateAuthError(error));
        // Menghentikan proses lanjutan
        return;
      }

      // Mengatur penyimpanan email di localStorage sesuai pilihan centang Ingat Saya
      try {
        // Jika pengguna mencentang Ingat Saya, simpan email di browser
        if (rememberMe) {
          // Menyimpan alamat email ke localStorage
          window.localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
        } else {
          // Jika tidak dicentang, hapus email yang mungkin tersimpan sebelumnya
          window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // Abaikan jika penyimpanan lokal tidak tersedia
      }
    } catch (err) {
      // Menangani error tak terduga seperti koneksi internet terputus
      setErrorMessage(translateAuthError(err));
    } finally {
      // Mematikan status loading baik proses berhasil maupun gagal
      setSubmitting(false);
    }
  };

  // Mengembalikan tampilan halaman login di dalam kerangka AuthLayout
  return (
    // Kerangka dua kolom dengan judul, subjudul, dan kartu pratinjau wealth
    <AuthLayout
      headline="Kendalikan Setiap Rupiah Dengan Tenang"
      subtitle="Pisahkan kantong keuangan, atur pos alokasi, dan pantau perkembangan target tabungan Anda dalam satu tempat."
      previewVariant="wealth"
    >
      {/* Pembungkus utama isi formulir masuk */}
      <div className="space-y-6">
        {/* Bagian judul dan deskripsi singkat halaman masuk */}
        <div className="space-y-1.5">
          {/* Judul utama sapaan */}
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Selamat datang kembali!
          </h1>
          {/* Subjudul penjelasan singkat */}
          <p className="text-sm text-muted">
            Masuk untuk memantau kantong, transaksi, dan target tabungan Anda.
          </p>
        </div>

        {/* Kotak pemberitahuan error jika validasi atau login gagal */}
        <AuthAlert variant="error" message={errorMessage} />

        {/* Formulir login dengan noValidate agar validasi memakai pesan kustom Bahasa Indonesia */}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Kolom input Alamat Email */}
          <AuthField id="login-email" label="Alamat Email">
            {/* Input teks khusus tipe email */}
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

          {/* Kolom input Kata Sandi */}
          <AuthField id="login-password" label="Kata Sandi">
            {/* Komponen input kata sandi yang dilengkapi tombol lihat/sembunyikan */}
            <PasswordInput
              id="login-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              autoComplete="current-password"
              isDisabled={submitting}
            />
          </AuthField>

          {/* Baris opsi Ingat Saya di kiri dan tautan Lupa Kata Sandi di kanan */}
          <div className="flex items-center justify-between gap-3 pt-1">
            {/* Kotak centang Ingat Saya dari HeroUI */}
            <Checkbox
              id="remember-me"
              isSelected={rememberMe}
              onChange={setRememberMe}
              isDisabled={submitting}
            >
              {/* Wadah isi checkbox dan labelnya */}
              <Checkbox.Content>
                {/* Kotak visual checkbox */}
                <Checkbox.Control>
                  {/* Tanda centang di dalam kotak */}
                  <Checkbox.Indicator />
                </Checkbox.Control>
                {/* Teks label di samping checkbox */}
                <span className="text-sm text-foreground">Ingat Saya</span>
              </Checkbox.Content>
            </Checkbox>

            {/* Tautan menuju halaman pemulihan kata sandi */}
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-accent transition-colors hover:underline"
            >
              Lupa Kata Sandi?
            </Link>
          </div>

          {/* Tombol kirim formulir Masuk */}
          <Button
            type="submit"
            variant="primary"
            className="mt-2 h-11 w-full rounded-xl font-semibold"
            isDisabled={submitting}
          >
            {/* Teks tombol berubah saat proses login sedang berlangsung */}
            {submitting ? 'Sedang memproses...' : 'Masuk'}
          </Button>
        </form>

        {/* Tautan navigasi bagi pengguna baru yang belum punya akun */}
        <p className="text-center text-sm text-muted">
          Belum punya akun?{' '}
          {/* Link menuju halaman pendaftaran */}
          <Link to="/register" className="font-semibold text-accent hover:underline">
            Daftar sekarang.
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}