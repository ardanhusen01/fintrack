// Mengambil hook useState dari React untuk state form kata sandi baru
import { useState } from 'react';
// Mengambil Link dan useNavigate dari react-router-dom untuk navigasi antarhalaman
import { Link, useNavigate } from 'react-router-dom';
// Mengambil komponen tombol Button dari library UI HeroUI
import { Button } from '@heroui/react';
// Mengambil ikon perisai centang dari lucide-react
import { ShieldCheck } from 'lucide-react';
// Mengambil hook useAuth untuk mengecek sesi pemulihan, status loading, dan status kantong
import { useAuth } from '../../context/AuthContext';
// Mengambil layout dan komponen bantu formulir akun dari AuthLayout
import AuthLayout, {
  // Komponen kotak notifikasi error atau sukses
  AuthAlert,
  // Komponen pembungkus label dan input
  AuthField,
  // Komponen input kata sandi dengan tombol lihat/sembunyikan
  PasswordInput,
  // Komponen indikator kekuatan kata sandi 4 segmen
  PasswordStrengthMeter,
} from '../../layouts/AuthLayout';
// Mengambil klien Supabase untuk memperbarui kata sandi pengguna
import { supabase } from '../../lib/supabaseClient';
// Mengambil fungsi penerjemah error Supabase ke Bahasa Indonesia
import { translateAuthError } from '../../utils/authErrors';

/**
 * Halaman Atur Ulang Kata Sandi (/reset-password) yang diakses lewat tautan pemulihan email.
 */
// Komponen utama halaman Atur Ulang Kata Sandi
export default function ResetPasswordPage() {
  // Hook untuk berpindah halaman lewat kode
  const navigate = useNavigate();
  // Mengambil session aktif (dari tautan email), status loading auth, dan penanda sudah punya kantong
  const { session, loading, hasPocket } = useAuth();

  // State untuk kata sandi baru yang diketik pengguna
  const [password, setPassword] = useState('');
  // State untuk ulangan konfirmasi kata sandi baru
  const [confirmPassword, setConfirmPassword] = useState('');
  // State penanda proses penyimpanan sedang berjalan
  const [submitting, setSubmitting] = useState(false);
  // State pesan error jika validasi atau pembaruan gagal
  const [errorMessage, setErrorMessage] = useState('');
  // State penanda apakah kata sandi sudah berhasil diperbarui
  const [updated, setUpdated] = useState(false);

  // Fungsi yang dijalankan saat pengguna menekan tombol Simpan Kata Sandi Baru
  const handleSubmit = async (event) => {
    // Mencegah reload halaman otomatis saat form dikirim
    event.preventDefault();
    // Menghapus pesan error sebelumnya
    setErrorMessage('');

    // Memastikan panjang kata sandi baru minimal 6 karakter
    if (password.length < 6) {
      // Menampilkan pesan error jika terlalu pendek
      setErrorMessage('Kata sandi baru minimal terdiri dari 6 karakter.');
      // Menghentikan proses simpan
      return;
    }

    // Memastikan kata sandi baru dan konfirmasinya cocok
    if (password !== confirmPassword) {
      // Menampilkan pesan error jika tidak sama
      setErrorMessage('Konfirmasi kata sandi baru tidak cocok.');
      // Menghentikan proses simpan
      return;
    }

    // Menyalakan status loading saat permintaan dikirim ke server
    setSubmitting(true);
    // Memperbarui kata sandi pengguna lewat Supabase Auth
    try {
      // Mengirim kata sandi baru untuk akun yang sedang login lewat tautan pemulihan
      const { error } = await supabase.auth.updateUser({ password });
      // Jika terjadi error dari server
      if (error) {
        // Menampilkan pesan error berbahasa Indonesia
        setErrorMessage(translateAuthError(error));
        // Menghentikan proses
        return;
      }

      // Menandai bahwa kata sandi sudah berhasil diganti
      setUpdated(true);
    } catch (err) {
      // Menangani error tak terduga seperti koneksi terputus
      setErrorMessage(translateAuthError(err));
    } finally {
      // Mematikan status loading baik berhasil maupun gagal
      setSubmitting(false);
    }
  };

  // Mengembalikan tampilan halaman reset kata sandi di dalam kerangka AuthLayout
  return (
    // Kerangka dua kolom dengan kartu pratinjau keamanan
    <AuthLayout
      headline="Perbarui Akses Dengan Aman"
      subtitle="Gunakan kombinasi kata sandi yang kuat agar akun dan data keuangan Anda tetap terlindungi."
      previewVariant="security"
    >
      {/* Pembungkus utama konten */}
      <div className="space-y-6">
        {/* Bagian ikon perisai, judul, dan penjelasan */}
        <div className="space-y-3">
          {/* Kotak ikon hijau lembut */}
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-income-soft text-income-soft-text">
            {/* Ikon perisai bertanda centang */}
            <ShieldCheck size={20} />
          </span>

          {/* Blok judul dan deskripsi halaman */}
          <div className="space-y-1.5">
            {/* Judul utama */}
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Buat Kata Sandi Baru
            </h1>
            {/* Subjudul singkat */}
            <p className="text-sm text-muted">
              Pastikan kata sandi baru Anda kuat dan mudah Anda ingat.
            </p>
          </div>
        </div>

        {/* Memilih tampilan berdasarkan kondisi: memuat tautan, sukses, tautan tidak valid, atau form */}
        {loading ? (
          // Tampilan spinner saat aplikasi sedang memverifikasi tautan pemulihan
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-secondary px-4 py-4">
            {/* Lingkaran animasi berputar (spinner) */}
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-accent"
              aria-hidden="true"
            />
            {/* Teks keterangan loading */}
            <p className="text-sm text-muted">Memverifikasi tautan pemulihan akun...</p>
          </div>
        ) : updated ? (
          // Tampilan sukses setelah kata sandi baru berhasil disimpan
          <div className="space-y-4">
            {/* Kotak pesan sukses berwarna hijau */}
            <AuthAlert
              variant="success"
              title="Kata Sandi Berhasil Diperbarui"
              message="Kata sandi baru Anda sudah aktif. Anda bisa langsung melanjutkan menggunakan FinTrack."
            />

            {/* Tombol lanjut ke Beranda jika sudah punya kantong, atau ke Pengaturan Awal jika belum */}
            <Button
              variant="primary"
              className="h-11 w-full rounded-xl font-semibold"
              onPress={() =>
                navigate(hasPocket ? '/dashboard' : '/onboarding/pocket', { replace: true })
              }
            >
              {/* Label tombol menyesuaikan tujuan */}
              {hasPocket ? 'Lanjut ke Beranda' : 'Lanjut ke Pengaturan Awal'}
            </Button>
          </div>
        ) : !session ? (
          // Tampilan jika tidak ada sesi pemulihan (tautan kedaluwarsa atau dibuka langsung)
          <div className="space-y-4">
            {/* Kotak pesan error berwarna merah */}
            <AuthAlert
              variant="error"
              title="Tautan Tidak Berlaku atau Kedaluwarsa"
              message="Sesi pemulihan kata sandi tidak ditemukan. Silakan ajukan tautan pemulihan baru melalui halaman Lupa Kata Sandi."
            />

            {/* Tombol menuju halaman Lupa Kata Sandi untuk meminta tautan baru */}
            <Button
              variant="primary"
              className="h-11 w-full rounded-xl font-semibold"
              onPress={() => navigate('/forgot-password', { replace: true })}
            >
              Minta Tautan Baru
            </Button>

            {/* Tautan kembali ke halaman Masuk */}
            <div className="text-center">
              {/* Link menuju rute /login */}
              <Link to="/login" className="text-sm font-medium text-muted hover:text-foreground">
                Kembali ke Halaman Masuk
              </Link>
            </div>
          </div>
        ) : (
          // Tampilan formulir pembuatan kata sandi baru jika sesi pemulihan valid
          <>
            {/* Kotak pesan error jika ada kesalahan validasi atau server */}
            <AuthAlert variant="error" message={errorMessage} />

            {/* Formulir kata sandi baru */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Kolom input Kata Sandi Baru dan indikator kekuatannya */}
              <AuthField id="reset-password" label="Kata Sandi Baru">
                {/* Input kata sandi baru dengan tombol lihat/sembunyikan */}
                <PasswordInput
                  id="reset-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  autoComplete="new-password"
                  isDisabled={submitting}
                />
                {/* Indikator kekuatan kata sandi 4 segmen */}
                <PasswordStrengthMeter password={password} />
              </AuthField>

              {/* Kolom input Konfirmasi Kata Sandi Baru */}
              <AuthField id="reset-confirm-password" label="Konfirmasi Kata Sandi Baru">
                {/* Input ulangan kata sandi baru */}
                <PasswordInput
                  id="reset-confirm-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  autoComplete="new-password"
                  isDisabled={submitting}
                />
              </AuthField>

              {/* Tombol kirim untuk menyimpan kata sandi baru */}
              <Button
                type="submit"
                variant="primary"
                className="mt-2 h-11 w-full rounded-xl font-semibold"
                isDisabled={submitting}
              >
                {/* Teks tombol menyesuaikan status pengiriman */}
                {submitting ? 'Menyimpan kata sandi...' : 'Simpan Kata Sandi Baru'}
              </Button>
            </form>
          </>
        )}
      </div>
    </AuthLayout>
  );
}