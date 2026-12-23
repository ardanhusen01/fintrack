// Mengambil hook useState dari React untuk menyimpan state input dan status halaman
import { useState } from 'react';
// Mengambil Link untuk tautan dan useNavigate untuk pindah halaman lewat kode
import { Link, useNavigate } from 'react-router-dom';
// Mengambil komponen tombol Button dari HeroUI
import { Button } from '@heroui/react';
// Mengambil ikon panah kiri dan ikon kunci dari lucide-react
import { ArrowLeft, KeyRound } from 'lucide-react';
// Mengambil layout dan komponen bantu formulir akun dari AuthLayout
import AuthLayout, {
  // Class CSS standar untuk input halaman akun
  AUTH_INPUT_CLASS,
  // Komponen kotak pemberitahuan error atau sukses
  AuthAlert,
  // Komponen pembungkus label dan input
  AuthField,
} from '../../layouts/AuthLayout';
// Mengambil klien Supabase untuk mengirim email reset kata sandi
import { supabase } from '../../lib/supabaseClient';
// Mengambil fungsi penerjemah error Supabase ke Bahasa Indonesia
import { translateAuthError } from '../../utils/authErrors';

/**
 * Halaman Lupa Kata Sandi (/forgot-password) untuk mengirim tautan pemulihan ke email user.
 */
// Komponen utama halaman Lupa Kata Sandi
export default function ForgotPasswordPage() {
  // Hook untuk berpindah halaman secara programatik
  const navigate = useNavigate();
  // State untuk menampung email yang diketik pengguna
  const [email, setEmail] = useState('');
  // State penanda proses pengiriman tautan sedang berlangsung
  const [submitting, setSubmitting] = useState(false);
  // State pesan error jika email tidak valid atau gagal dikirim
  const [errorMessage, setErrorMessage] = useState('');
  // State penyimpan alamat email yang berhasil dikirimi tautan pemulihan
  const [sentToEmail, setSentToEmail] = useState('');

  // Fungsi yang dijalankan saat pengguna menekan tombol kirim tautan
  const handleSubmit = async (event) => {
    // Mencegah halaman reload otomatis saat form dikirim
    event.preventDefault();
    // Menghapus pesan error lama sebelum validasi baru
    setErrorMessage('');

    // Menghapus spasi di awal dan akhir alamat email
    const trimmedEmail = email.trim();
    // Memastikan email terisi dan memiliki format yang benar
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      // Menampilkan peringatan jika format email salah
      setErrorMessage('Mohon masukkan alamat email yang valid.');
      // Menghentikan proses pengiriman
      return;
    }

    // Mengaktifkan status loading agar tombol terkunci sementara
    setSubmitting(true);
    // Meminta Supabase mengirimkan email berisi tautan reset kata sandi
    try {
      // Memanggil API resetPasswordForEmail dengan alamat halaman tujuan setelah klik tautan
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        // Mengarahkan tautan pemulihan ke halaman /reset-password di domain aplikasi saat ini
        redirectTo: `${window.location.origin}/reset-password`,
      });

      // Jika terjadi error dari Supabase
      if (error) {
        // Menampilkan pesan error yang sudah diterjemahkan
        setErrorMessage(translateAuthError(error));
        // Menghentikan proses lanjutan
        return;
      }

      // Menyimpan email tujuan untuk menampilkan tampilan konfirmasi sukses
      setSentToEmail(trimmedEmail);
    } catch (err) {
      // Menangani error tak terduga (misalnya masalah jaringan)
      setErrorMessage(translateAuthError(err));
    } finally {
      // Mematikan status loading setelah permintaan selesai
      setSubmitting(false);
    }
  };

  // Mengembalikan tampilan halaman lupa kata sandi di dalam kerangka AuthLayout
  return (
    // Kerangka dua kolom dengan kartu pratinjau keamanan (security)
    <AuthLayout
      headline="Keamanan Akun Tetap Terjaga"
      subtitle="Kami memastikan hanya Anda yang dapat mengatur ulang akses ke catatan keuangan pribadi Anda."
      previewVariant="security"
    >
      {/* Pembungkus utama konten halaman */}
      <div className="space-y-6">
        {/* Bagian ikon kunci, judul, dan penjelasan singkat */}
        <div className="space-y-3">
          {/* Kotak ikon bulat lembut berisi ikon kunci */}
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-info-soft text-accent">
            {/* Ikon kunci */}
            <KeyRound size={20} />
          </span>

          {/* Blok teks judul dan subjudul */}
          <div className="space-y-1.5">
            {/* Judul halaman */}
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Lupa Kata Sandi?</h1>
            {/* Petunjuk singkat kepada pengguna */}
            <p className="text-sm leading-relaxed text-muted">
              Masukkan alamat email akun FinTrack Anda. Kami akan mengirimkan tautan aman untuk
              mengatur ulang kata sandi.
            </p>
          </div>
        </div>

        {/* Jika tautan sudah terkirim tampilkan konfirmasi; jika belum tampilkan formulir */}
        {sentToEmail ? (
          // Tampilan sukses setelah email pemulihan berhasil dikirim
          <div className="space-y-4">
            {/* Kotak alert hijau berisi instruksi memeriksa kotak masuk atau spam */}
            <AuthAlert
              variant="success"
              title="Tautan Pemulihan Terkirim"
              message={`Silakan periksa kotak masuk atau folder spam pada email ${sentToEmail}, lalu klik tautan untuk membuat kata sandi baru.`}
            />

            {/* Tombol untuk kembali ke halaman Masuk */}
            <Button
              variant="primary"
              className="h-11 w-full rounded-xl font-semibold"
              onPress={() => navigate('/login', { replace: true })}
            >
              Kembali ke Halaman Masuk
            </Button>

            {/* Tombol teks untuk mengosongkan status terkirim agar user bisa kirim ulang */}
            <button
              type="button"
              onClick={() => setSentToEmail('')}
              className="block w-full text-center text-xs font-medium text-muted hover:text-foreground"
            >
              Belum menerima email? Kirim ulang dengan alamat lain
            </button>
          </div>
        ) : (
          // Fragment berisi alert error, form input email, dan tautan kembali
          <>
            {/* Kotak alert merah jika ada pesan error */}
            <AuthAlert variant="error" message={errorMessage} />

            {/* Formulir pengajuan tautan atur ulang kata sandi */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Kolom input Alamat Email Terdaftar */}
              <AuthField id="forgot-email" label="Alamat Email Terdaftar">
                {/* Input email */}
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

              {/* Tombol kirim tautan reset */}
              <Button
                type="submit"
                variant="primary"
                className="h-11 w-full rounded-xl font-semibold"
                isDisabled={submitting}
              >
                {/* Mengubah teks tombol saat sedang mengirim */}
                {submitting ? 'Mengirim tautan...' : 'Kirim Tautan Atur Ulang Kata Sandi'}
              </Button>
            </form>

            {/* Tautan kembali ke halaman Masuk */}
            <div className="pt-1 text-center">
              {/* Link menuju rute /login */}
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
              >
                {/* Ikon panah kiri */}
                <ArrowLeft size={15} />
                {/* Teks tautan kembali */}
                <span>Kembali ke Halaman Masuk</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  );
}