// Mengambil hook useEffect dan useState dari React
import { useEffect, useState } from 'react';
// Mengambil Link untuk tautan halaman dan useNavigate untuk berpindah halaman lewat kode
import { Link, useNavigate } from 'react-router-dom';
// Mengambil komponen tombol dan kotak centang dari library UI HeroUI
import { Button, Checkbox } from '@heroui/react';
// Mengambil modal dokumen legal (Syarat & Ketentuan dan Kebijakan Privasi)
import LegalModal from '../../components/ui/LegalModal';
// Mengambil layout dan komponen bantu formulir akun dari AuthLayout
import AuthLayout, {
  // Class CSS standar untuk input halaman akun
  AUTH_INPUT_CLASS,
  // Komponen kotak notifikasi sukses/error
  AuthAlert,
  // Komponen pembungkus label dan input
  AuthField,
  // Komponen input kata sandi dengan tombol lihat/sembunyikan
  PasswordInput,
  // Komponen indikator kekuatan kata sandi 4 segmen
  PasswordStrengthMeter,
} from '../../layouts/AuthLayout';
// Mengambil klien Supabase untuk cek username dan mendaftarkan akun
import { supabase } from '../../lib/supabaseClient';
// Mengambil helper validasi format username, normalisasi, dan terjemahan error
import {
  // Memeriksa apakah format username sesuai aturan
  isValidUsernameFormat,
  // Merapikan teks username (huruf kecil tanpa spasi)
  normalizeUsername,
  // Menerjemahkan error Supabase ke Bahasa Indonesia
  translateAuthError,
} from '../../utils/authErrors';

// Komponen lencana kecil di samping label Nama Pengguna untuk menunjukkan hasil cek
function UsernameBadge({ status }) {
  // Jika sistem sedang memeriksa ketersediaan ke server
  if (status === 'checking') {
    // Menampilkan lencana abu-abu bertuliskan Memeriksa...
    return (
      // Lencana status proses pengecekan
      <span className="rounded-full bg-surface-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted">
        Memeriksa...
      </span>
    );
  }

  // Jika nama pengguna belum dipakai orang lain
  if (status === 'available') {
    // Menampilkan lencana hijau bertuliskan Tersedia
    return (
      // Lencana status tersedia
      <span className="rounded-full bg-income-soft px-2.5 py-0.5 text-[11px] font-semibold text-income-soft-text">
        Tersedia
      </span>
    );
  }

  // Jika nama pengguna sudah ada yang memakai
  if (status === 'taken') {
    // Menampilkan lencana merah bertuliskan Sudah digunakan
    return (
      // Lencana status sudah terpakai
      <span className="rounded-full bg-expense-soft px-2.5 py-0.5 text-[11px] font-semibold text-expense-soft-text">
        Sudah digunakan
      </span>
    );
  }

  // Jika status 'idle' atau 'invalid', jangan tampilkan lencana apa pun
  return null;
}

/**
 * Halaman Pendaftaran Akun Baru (/register) dengan cek ketersediaan nama pengguna langsung.
 */
// Komponen utama halaman Pendaftaran Akun Baru
export default function RegisterPage() {
  // Hook untuk memindahkan pengguna ke halaman lain lewat kode
  const navigate = useNavigate();
  // State untuk nama lengkap pengguna
  const [fullName, setFullName] = useState('');
  // State untuk nama pengguna (username) unik
  const [username, setUsername] = useState('');
  // State status cek username: 'idle', 'invalid', 'checking', 'available', atau 'taken'
  const [usernameStatus, setUsernameStatus] = useState('idle');
  // State untuk alamat email pendaftaran
  const [email, setEmail] = useState('');
  // State untuk kata sandi baru
  const [password, setPassword] = useState('');
  // State untuk ulangan konfirmasi kata sandi
  const [confirmPassword, setConfirmPassword] = useState('');
  // State apakah pengguna sudah menyetujui Syarat & Ketentuan
  const [acceptTerms, setAcceptTerms] = useState(false);
  // State apakah pengguna sudah menyetujui Kebijakan Privasi
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  // State penanda proses pendaftaran sedang berjalan
  const [submitting, setSubmitting] = useState(false);
  // State untuk pesan error umum pada form
  const [errorMessage, setErrorMessage] = useState('');
  // State penanda jika Supabase mewajibkan konfirmasi email sebelum login
  const [needsEmailConfirmation, setNeedsEmailConfirmation] = useState(false);
  // State jenis dokumen legal yang sedang dibuka di modal ('terms', 'privacy', atau null)
  const [activeLegalDoc, setActiveLegalDoc] = useState(null);

  // Efek untuk mengecek ketersediaan username secara otomatis setiap kali user selesai mengetik
  useEffect(() => {
    // Merapikan username sebelum dicek
    const normalized = normalizeUsername(username);
    // Jika kolom username kosong, kembalikan status ke 'idle'
    if (!normalized) {
      // Mengatur ulang status tanpa pengecekan
      setUsernameStatus('idle');
      // Berhenti lebih awal
      return;
    }

    // Jika format username tidak sesuai aturan, tandai sebagai 'invalid'
    if (!isValidUsernameFormat(normalized)) {
      // Menampilkan status tidak valid
      setUsernameStatus('invalid');
      // Berhenti lebih awal tanpa menghubungi server
      return;
    }

    // Penanda pembatalan agar hasil permintaan lama tidak menimpa input terbaru
    let cancelled = false;
    // Mengubah status menjadi sedang memeriksa
    setUsernameStatus('checking');

    // Memberi jeda 400ms (debounce) agar tidak memanggil server pada setiap ketukan huruf
    const timer = window.setTimeout(async () => {
      // Memanggil fungsi database (RPC) is_username_available di Supabase
      const { data, error } = await supabase.rpc('is_username_available', {
        // Mengirim username yang sudah dirapikan sebagai parameter
        p_username: normalized,
      });

      // Abaikan hasil jika pengguna sudah mengetik ulang atau meninggalkan halaman
      if (cancelled) return;
      // Jika gagal memeriksa ke server, kembalikan status ke 'idle'
      if (error) {
        // Mereset status tanpa menyalahkan input user
        setUsernameStatus('idle');
        // Berhenti di sini
        return;
      }

      // Mengatur status menjadi 'available' jika true, atau 'taken' jika false
      setUsernameStatus(data ? 'available' : 'taken');
    }, 400);

    // Fungsi pembersihan: membatalkan timer dan mengabaikan respons lama
    return () => {
      // Menandai permintaan sebelumnya sebagai dibatalkan
      cancelled = true;
      // Menghapus timer tunda yang belum sempat berjalan
      window.clearTimeout(timer);
    };
  }, [username]);

  // Menentukan teks pesan error di bawah kolom username berdasarkan statusnya
  const usernameError =
    usernameStatus === 'invalid'
      ? 'Gunakan 3–24 karakter berupa huruf kecil, angka, atau garis bawah (_).'
      : usernameStatus === 'taken'
        ? 'Nama pengguna sudah digunakan. Silakan pilih yang lain.'
        : '';

  // Fungsi yang dijalankan saat pengguna menekan tombol Daftar
  const handleSubmit = async (event) => {
    // Mencegah browser reload otomatis saat form dikirim
    event.preventDefault();
    // Menghapus pesan error sebelumnya
    setErrorMessage('');

    // Merapikan nama lengkap dari spasi berlebih di ujung
    const trimmedName = fullName.trim();
    // Merapikan nama pengguna
    const normalizedUser = normalizeUsername(username);
    // Merapikan alamat email
    const trimmedEmail = email.trim();

    // Validasi panjang nama lengkap minimal 2 karakter
    if (trimmedName.length < 2) {
      // Menampilkan pesan peringatan nama terlalu pendek
      setErrorMessage('Nama lengkap minimal terdiri dari 2 huruf.');
      // Menghentikan proses daftar
      return;
    }

    // Validasi format nama pengguna
    if (!isValidUsernameFormat(normalizedUser)) {
      // Menampilkan aturan format nama pengguna
      setErrorMessage(
        'Nama pengguna harus 3–24 karakter (huruf kecil, angka, atau garis bawah).'
      );
      // Menghentikan proses daftar
      return;
    }

    // Memastikan pengecekan username sudah selesai sebelum mengirim form
    if (usernameStatus === 'checking') {
      // Meminta user menunggu sebentar
      setErrorMessage('Mohon tunggu sebentar, sistem sedang memeriksa nama pengguna.');
      // Menghentikan proses daftar
      return;
    }

    // Mencegah pendaftaran jika username sudah terpakai
    if (usernameStatus === 'taken') {
      // Menampilkan pesan bahwa username tidak tersedia
      setErrorMessage('Nama pengguna sudah digunakan. Silakan pilih nama pengguna lain.');
      // Menghentikan proses daftar
      return;
    }

    // Validasi format alamat email
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      // Menampilkan pesan jika email tidak valid
      setErrorMessage('Mohon masukkan alamat email yang valid.');
      // Menghentikan proses daftar
      return;
    }

    // Validasi panjang minimal kata sandi
    if (password.length < 6) {
      // Menampilkan pesan minimal 6 karakter
      setErrorMessage('Kata sandi minimal terdiri dari 6 karakter.');
      // Menghentikan proses daftar
      return;
    }

    // Memastikan kata sandi dan konfirmasi kata sandi sama persis
    if (password !== confirmPassword) {
      // Menampilkan pesan ketidakcocokan
      setErrorMessage('Konfirmasi kata sandi tidak cocok.');
      // Menghentikan proses daftar
      return;
    }

    // Memastikan kedua persetujuan dokumen legal sudah dicentang
    if (!acceptTerms || !acceptPrivacy) {
      // Menampilkan pesan wajib menyetujui S&K dan Kebijakan Privasi
      setErrorMessage('Anda wajib menyetujui Syarat & Ketentuan serta Kebijakan Privasi.');
      // Menghentikan proses daftar
      return;
    }

    // Mengaktifkan status loading selama pendaftaran diproses
    setSubmitting(true);
    // Menjalankan pengecekan akhir dan pendaftaran ke Supabase
    try {
      // Mengecek ulang ketersediaan username tepat sebelum mendaftar agar tidak bentrok
      const { data: isAvailable, error: checkError } = await supabase.rpc(
        'is_username_available',
        { p_username: normalizedUser }
      );

      // Jika ternyata username baru saja dipakai orang lain
      if (!checkError && isAvailable === false) {
        // Mengubah lencana menjadi Sudah digunakan
        setUsernameStatus('taken');
        // Memberi tahu pengguna untuk memilih username lain
        setErrorMessage('Nama pengguna baru saja digunakan. Silakan pilih yang lain.');
        // Menghentikan pendaftaran
        return;
      }

      // Mengirim data pendaftaran akun baru ke Supabase Auth
      const { data, error } = await supabase.auth.signUp({
        // Alamat email pengguna
        email: trimmedEmail,
        // Kata sandi pengguna
        password,
        // Data profil tambahan yang disimpan sebagai metadata user
        options: {
          // Objek metadata profil awal
          data: {
            // Nama lengkap pengguna
            full_name: trimmedName,
            // Username unik pengguna
            username: normalizedUser,
          },
        },
      });

      // Jika Supabase mengembalikan error pendaftaran
      if (error) {
        // Menampilkan pesan error dalam Bahasa Indonesia
        setErrorMessage(translateAuthError(error));
        // Menghentikan proses
        return;
      }

      // Jika belum ada session langsung, berarti pengguna perlu klik tautan verifikasi di email
      if (!data?.session) {
        // Beralih ke tampilan instruksi cek email
        setNeedsEmailConfirmation(true);
      }
    } catch (err) {
      // Menangani kesalahan jaringan atau error tak terduga lainnya
      setErrorMessage(translateAuthError(err));
    } finally {
      // Mematikan status loading saat proses selesai
      setSubmitting(false);
    }
  };

  // Jika pendaftaran membutuhkan konfirmasi email, tampilkan halaman pemberitahuan sukses
  if (needsEmailConfirmation) {
    // Mengembalikan tampilan cek email di dalam kerangka AuthLayout
    return (
      // Kerangka layout halaman daftar dengan varian kartu structure
      <AuthLayout
        headline="Bangun Kebiasaan Finansial yang Terstruktur"
        subtitle="Daftar gratis untuk memisahkan kantong keuangan dan memantau arus kas harian Anda."
        previewVariant="structure"
      >
        {/* Pembungkus pesan sukses dan tombol kembali */}
        <div className="space-y-6">
          {/* Kotak pemberitahuan hijau dengan info email tujuan konfirmasi */}
          <AuthAlert
            variant="success"
            title="Pendaftaran Berhasil! Cek Email Anda"
            message={`Kami telah mengirimkan tautan konfirmasi ke ${email.trim()}. Buka tautan tersebut untuk mengaktifkan akun FinTrack Anda.`}
          />

          {/* Tombol untuk kembali ke halaman Masuk */}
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

  // Mengembalikan tampilan formulir pendaftaran utama
  return (
    // Kerangka layout dua kolom khusus halaman pendaftaran
    <AuthLayout
      headline="Bangun Kebiasaan Finansial yang Terstruktur"
      subtitle="Daftar gratis untuk memisahkan kantong keuangan, alokasi dana, dan target tabungan."
      previewVariant="structure"
    >
      {/* Pembungkus isi halaman pendaftaran */}
      <div className="space-y-5">
        {/* Bagian judul dan subjudul halaman */}
        <div className="space-y-1.5">
          {/* Judul utama */}
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Buat Akun FinTrack</h1>
          {/* Deskripsi singkat */}
          <p className="text-sm text-muted">
            Mulai atur keuangan pribadi yang lebih rapi dalam hitungan menit.
          </p>
        </div>

        {/* Kotak pemberitahuan error jika ada kesalahan input atau server */}
        <AuthAlert variant="error" message={errorMessage} />

        {/* Formulir pendaftaran dengan noValidate agar menggunakan validasi kustom */}
        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {/* Kolom input Nama Lengkap */}
          <AuthField id="register-fullname" label="Nama Lengkap">
            {/* Input teks nama lengkap */}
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

          {/* Kolom input Nama Pengguna lengkap dengan lencana status dan petunjuk */}
          <AuthField
            id="register-username"
            label="Nama Pengguna"
            labelSuffix={<UsernameBadge status={usernameStatus} />}
            error={usernameError}
            helper="Huruf kecil, angka, atau garis bawah (_), minimal 3 karakter."
          >
            {/* Input username yang otomatis diubah menjadi huruf kecil tanpa spasi */}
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

          {/* Kolom input Alamat Email */}
          <AuthField id="register-email" label="Alamat Email">
            {/* Input tipe email */}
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

          {/* Kolom input Kata Sandi beserta meter kekuatannya */}
          <AuthField id="register-password" label="Kata Sandi">
            {/* Komponen input kata sandi dengan tombol mata */}
            <PasswordInput
              id="register-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              autoComplete="new-password"
              isDisabled={submitting}
            />
            {/* Indikator visual 4 segmen untuk kekuatan kata sandi */}
            <PasswordStrengthMeter password={password} />
          </AuthField>

          {/* Kolom input Konfirmasi Kata Sandi */}
          <AuthField id="register-confirm-password" label="Konfirmasi Kata Sandi">
            {/* Input untuk mengetik ulang kata sandi */}
            <PasswordInput
              id="register-confirm-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi kata sandi Anda"
              autoComplete="new-password"
              isDisabled={submitting}
            />
          </AuthField>

          {/* Bagian dua kotak centang persetujuan dokumen legal */}
          <div className="space-y-2.5 pt-1">
            {/* Baris persetujuan Syarat & Ketentuan */}
            <div className="flex items-start gap-2.5">
              {/* Saat hendak dicentang, buka modal S&K terlebih dahulu agar user membacanya */}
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
                {/* Isi visual kotak centang */}
                <Checkbox.Content>
                  {/* Bingkai kotak centang */}
                  <Checkbox.Control>
                    {/* Ikon tanda centang */}
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                </Checkbox.Content>
              </Checkbox>
              {/* Teks persetujuan dengan tombol tautan untuk membaca S&K */}
              <p className="text-xs leading-relaxed text-foreground">
                Saya menyetujui{' '}
                {/* Tombol untuk membuka modal Syarat & Ketentuan */}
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

            {/* Baris persetujuan Kebijakan Privasi */}
            <div className="flex items-start gap-2.5">
              {/* Saat hendak dicentang, buka modal Kebijakan Privasi terlebih dahulu */}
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
                {/* Isi visual kotak centang */}
                <Checkbox.Content>
                  {/* Bingkai kotak centang */}
                  <Checkbox.Control>
                    {/* Ikon tanda centang */}
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                </Checkbox.Content>
              </Checkbox>
              {/* Teks persetujuan dengan tombol tautan untuk membaca Kebijakan Privasi */}
              <p className="text-xs leading-relaxed text-foreground">
                Saya menyetujui{' '}
                {/* Tombol untuk membuka modal Kebijakan Privasi */}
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

          {/* Tombol utama untuk mengirim formulir pendaftaran */}
          <Button
            type="submit"
            variant="primary"
            className="mt-2 h-11 w-full rounded-xl font-semibold"
            isDisabled={submitting}
          >
            {/* Teks tombol menyesuaikan status pengiriman */}
            {submitting ? 'Mendaftarkan akun...' : 'Daftar'}
          </Button>
        </form>

        {/* Tautan ke halaman Masuk jika pengguna sudah memiliki akun */}
        <p className="text-center text-sm text-muted">
          Sudah punya akun?{' '}
          {/* Link menuju rute /login */}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Masuk di sini.
          </Link>
        </p>
      </div>

      {/* Modal untuk menampilkan isi lengkap S&K atau Kebijakan Privasi dan menyetujuinya */}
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