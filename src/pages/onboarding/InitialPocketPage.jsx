// Mengambil hook useEffect, useRef, dan useState dari React
import { useEffect, useRef, useState } from 'react';
// Mengambil useNavigate untuk pindah halaman dan useSearchParams untuk membaca query URL
import { useNavigate, useSearchParams } from 'react-router-dom';
// Mengambil komponen tombol Button dan saklar Switch dari library UI HeroUI
import { Button, Switch } from '@heroui/react';
// Mengambil ikon peringatan dan panah kanan dari lucide-react
import { AlertCircle, ArrowRight } from 'lucide-react';
// Mengambil pilihan warna, ikon, pemformat ribuan, dan penerjemah error khusus kantong
import {
  // Daftar pilihan warna identitas kantong
  POCKET_COLOR_OPTIONS,
  // Daftar pilihan ikon kantong
  POCKET_ICON_OPTIONS,
  // Fungsi pemformat angka dengan titik pemisah ribuan saat diketik
  formatThousandInput,
  // Fungsi penerjemah error database kantong ke Bahasa Indonesia
  translatePocketError,
} from '../../constants/pocketOptions';
// Mengambil hook useAuth untuk mendapatkan data user dan menyegarkan status onboarding
import { useAuth } from '../../context/AuthContext';
// Mengambil kerangka halaman pengaturan awal 2 langkah
import OnboardingLayout from '../../layouts/OnboardingLayout';
// Mengambil klien Supabase untuk membaca/menyimpan data kantong
import { supabase } from '../../lib/supabaseClient';
// Mengambil fungsi pengubah teks rupiah (mis. "15.000") menjadi angka murni (15000)
import { parseCurrencyInput } from '../../utils/formatters';

// Class Tailwind standar untuk kotak input teks di halaman ini (min-h 44px & text-base di mobile cegah auto-zoom iOS).
const INPUT_CLASS =
  'min-h-[44px] w-full min-w-0 rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60';

// Class tambahan warna merah jika suatu kolom input mengalami error validasi
const INPUT_ERROR_CLASS =
  'border-expense focus:border-expense focus:ring-expense/20';

/**
 * Pengaturan Awal Langkah 1 (/onboarding/pocket): Buat Kantong Pertama.
 * Mendukung query ?pocketId=... saat pengguna kembali dari Langkah 2 agar tidak membuat duplikat.
 */
// Komponen utama halaman pembuatan kantong pertama
export default function InitialPocketPage() {
  // Hook untuk berpindah halaman lewat kode
  const navigate = useNavigate();
  // Hook untuk membaca parameter URL seperti ?pocketId=abc
  const [searchParams] = useSearchParams();
  // Mengambil data pengguna yang login dan fungsi penyegar status onboarding
  const { user, refreshOnboardingStatus } = useAuth();

  // Mengambil ID kantong jika pengguna kembali dari Langkah 2 untuk mengedit kantong yang sama
  const editPocketId = searchParams.get('pocketId');
  // Referensi elemen input nama agar bisa difokuskan otomatis jika kosong/error
  const nameInputRef = useRef(null);
  // Referensi elemen input saldo awal agar bisa difokuskan otomatis jika error
  const balanceInputRef = useRef(null);

  // State untuk menyimpan nama kantong
  const [name, setName] = useState('');
  // State untuk menyimpan deskripsi singkat kantong (opsional)
  const [description, setDescription] = useState('');
  // State untuk menyimpan kode ikon terpilih (default: 'wallet')
  const [icon, setIcon] = useState('wallet');
  // State untuk menyimpan kode warna terpilih (default: biru navy)
  const [color, setColor] = useState('#142B4A');
  // State untuk menyimpan teks saldo awal yang sudah diformat titik ribuan
  const [balanceInput, setBalanceInput] = useState('');
  // State saklar apakah kantong ini akan dibagi ke beberapa pos alokasi
  const [useAllocation, setUseAllocation] = useState(true);
  // State penyimpan pesan error khusus per kolom (name dan balance)
  const [fieldErrors, setFieldErrors] = useState({ name: '', balance: '' });
  // State penanda saat aplikasi sedang memuat ulang data kantong yang diedit
  const [loadingDraft, setLoadingDraft] = useState(Boolean(editPocketId));
  // State penanda proses penyimpanan ke database sedang berjalan
  const [submitting, setSubmitting] = useState(false);
  // State untuk pesan error umum di bagian atas form
  const [errorMessage, setErrorMessage] = useState('');

  // Efek untuk memuat data kantong lama jika URL membawa parameter pocketId
  useEffect(() => {
    // Jika bukan mode edit atau user belum tersedia, matikan loading dan berhenti
    if (!editPocketId || !user?.id) {
      // Tidak ada data yang perlu dimuat
      setLoadingDraft(false);
      // Keluar lebih awal
      return;
    }

    // Penanda pembatalan jika komponen ditutup sebelum query selesai
    let cancelled = false;
    // Menyalakan indikator loading saat mengambil data dari Supabase
    setLoadingDraft(true);

    // Mengambil satu baris data kantong milik user dari tabel pockets
    supabase
      .from('pockets')
      .select('*')
      .eq('id', editPocketId)
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        // Abaikan jika komponen sudah tidak tampil
        if (cancelled) return;
        // Jika data tidak ditemukan atau terjadi error, kembalikan ke URL bersih tanpa pocketId
        if (error || !data) {
          // Arahkan ulang ke halaman buat kantong baru
          navigate('/onboarding/pocket', { replace: true });
          // Hentikan eksekusi
          return;
        }

        // Mengisi ulang nama kantong ke form
        setName(data.name || '');
        // Mengisi ulang deskripsi kantong ke form
        setDescription(data.description || '');
        // Mengisi ulang ikon kantong ke form
        setIcon(data.icon || 'wallet');
        // Mengisi ulang warna kantong ke form
        setColor(data.color || '#142B4A');
        // Mengisi ulang saldo awal dalam format ribuan jika nilainya tersedia
        setBalanceInput(
          data.current_balance !== null && data.current_balance !== undefined
            ? formatThousandInput(Number(data.current_balance))
            : ''
        );
        // Menyalakan kembali saklar alokasi karena pengguna kembali dari halaman alokasi
        setUseAllocation(true);
      })
      .finally(() => {
        // Matikan indikator loading jika komponen masih aktif
        if (!cancelled) setLoadingDraft(false);
      });

    // Fungsi pembersihan saat efek tidak lagi dipakai
    return () => {
      // Menandai permintaan lama sebagai dibatalkan
      cancelled = true;
    };
  }, [editPocketId, user?.id, navigate]);

  // Fungsi yang dijalankan saat pengguna menekan tombol simpan / buat kantong
  const handleSubmit = async (event) => {
    // Mencegah halaman reload otomatis saat form dikirim
    event.preventDefault();
    // Menghapus pesan error umum sebelumnya
    setErrorMessage('');

    // Menghapus spasi di ujung nama kantong
    const trimmedName = name.trim();
    // Menghapus spasi di ujung teks saldo awal
    const trimmedBalance = balanceInput.trim();
    // Mengubah teks saldo (mis. "1.000.000") menjadi angka bulat (1000000)
    const openingAmount = parseCurrencyInput(balanceInput);
    // Menyiapkan penampung error per kolom
    const nextErrors = { name: '', balance: '' };

    // Validasi: nama kantong tidak boleh kosong
    if (!trimmedName) {
      // Menyimpan pesan error untuk kolom nama
      nextErrors.name = 'Nama kantong wajib diisi.';
    }

    // Validasi: saldo awal tidak boleh kosong dan tidak boleh negatif
    if (trimmedBalance === '') {
      // Menyimpan pesan error jika belum diisi
      nextErrors.balance = 'Saldo awal wajib diisi (ketik 0 jika belum ada saldo).';
    } else if (openingAmount < 0) {
      // Menyimpan pesan error jika bernilai di bawah nol
      nextErrors.balance = 'Saldo awal tidak boleh bernilai negatif.';
    }

    // Jika salah satu kolom memiliki error, hentikan pengiriman dan fokuskan kursor ke kolom itu
    if (nextErrors.name || nextErrors.balance) {
      // Menampilkan pesan error pada masing-masing kolom
      setFieldErrors(nextErrors);
      // Menampilkan ringkasan peringatan di bagian atas form
      setErrorMessage('Mohon lengkapi kolom yang ditandai merah.');
      // Memindahkan kursor ke input nama jika nama bermasalah, selain itu ke input saldo
      if (nextErrors.name) {
        // Fokus ke input nama kantong
        nameInputRef.current?.focus();
      } else {
        // Fokus ke input saldo awal
        balanceInputRef.current?.focus();
      }
      // Menghentikan proses simpan
      return;
    }

    // Membersihkan semua error kolom jika validasi berhasil
    setFieldErrors({ name: '', balance: '' });

    // Memastikan sesi pengguna valid sebelum menulis ke database
    if (!user?.id) {
      // Menampilkan pesan error jika user tidak ditemukan
      setErrorMessage('Sesi login tidak ditemukan. Silakan masuk kembali.');
      // Menghentikan proses simpan
      return;
    }

    // Mengaktifkan status loading selama menyimpan ke Supabase
    setSubmitting(true);
    // Menyimpan data kantong baru atau memperbarui kantong yang sedang diedit
    try {
      // Variabel untuk menyimpan ID kantong yang baru dibuat atau diperbarui
      let savedPocketId = editPocketId;

      // Jika sedang mengedit kantong yang sudah ada (kembali dari Langkah 2)
      if (editPocketId) {
        // Jika user mematikan saklar alokasi, hapus dulu pos alokasi lama yang mungkin sudah dibuat
        if (!useAllocation) {
          // Menghapus semua baris alokasi terkait kantong ini di tabel allocations
          const { error: deleteAllocError } = await supabase
            .from('allocations')
            .delete()
            .eq('pocket_id', editPocketId)
            .eq('user_id', user.id);

          // Jika penghapusan alokasi gagal, tampilkan pesan error dan berhenti
          if (deleteAllocError) {
            // Menerjemahkan error Supabase ke Bahasa Indonesia
            setErrorMessage(translatePocketError(deleteAllocError));
            // Menghentikan proses simpan
            return;
          }
        }

        // Menyiapkan data perubahan kantong yang akan disimpan
        const payload = {
          // Nama kantong baru
          name: trimmedName,
          // Deskripsi baru (null jika dikosongkan)
          description: description.trim() || null,
          // Kode ikon terpilih
          icon,
          // Kode warna terpilih
          color,
          // Nilai saldo awal baru
          opening_balance: openingAmount,
          // Menyamakan saldo saat ini dengan saldo awal karena belum ada transaksi
          current_balance: openingAmount,
          // Jika alokasi dimatikan, setel has_allocation menjadi false
          ...(!useAllocation ? { has_allocation: false } : {}),
        };

        // Memperbarui baris kantong di tabel pockets dan meminta kembali kolom id-nya
        const { data, error } = await supabase
          .from('pockets')
          .update(payload)
          .eq('id', editPocketId)
          .eq('user_id', user.id)
          .select('id')
          .single();

        // Jika update gagal, tampilkan error ke pengguna
        if (error) {
          // Menerjemahkan dan menampilkan pesan error
          setErrorMessage(translatePocketError(error));
          // Menghentikan proses
          return;
        }
        // Menyimpan ID kantong yang berhasil diperbarui
        savedPocketId = data.id;
      } else {
        // has_allocation selalu dimulai dari false; akan dikunci true secara atomik oleh
        // save_pocket_allocations di Langkah 2 agar tidak pernah ada kantong ber-alokasi kosong.
        const { data, error } = await supabase
          .from('pockets')
          .insert({
            // ID pemilik kantong
            user_id: user.id,
            // Nama kantong
            name: trimmedName,
            // Deskripsi opsional (disimpan null jika kosong)
            description: description.trim() || null,
            // Kode ikon pilihan
            icon,
            // Kode warna pilihan
            color,
            // Saldo awal kantong
            opening_balance: openingAmount,
            // Saldo aktif saat ini sama dengan saldo awal
            current_balance: openingAmount,
            // Dimulai false sampai pos alokasi benar-benar tersimpan di Langkah 2
            has_allocation: false,
            // Menandai kantong ini dalam keadaan aktif
            is_active: true,
          })
          .select('id')
          .single();

        // Jika insert gagal, tampilkan pesan error
        if (error) {
          // Menerjemahkan error Supabase ke Bahasa Indonesia
          setErrorMessage(translatePocketError(error));
          // Menghentikan proses
          return;
        }
        // Menyimpan ID kantong baru yang baru dibuat
        savedPocketId = data.id;
      }

      // Mengarahkan pengguna sesuai pilihan saklar alokasi
      if (useAllocation) {
        // Lanjut ke Langkah 2 untuk membagi saldo kantong ke pos alokasi
        navigate(`/onboarding/allocation/${savedPocketId}`, { replace: true });
      } else {
        // Menyegarkan status onboarding agar rute Beranda mengizinkan akses
        await refreshOnboardingStatus();
        // Langsung masuk ke halaman Beranda/Dashboard
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      // Menangani error tak terduga seperti koneksi internet bermasalah
      setErrorMessage(translatePocketError(err));
    } finally {
      // Mematikan status loading baik berhasil maupun gagal
      setSubmitting(false);
    }
  };

  // Menentukan teks tombol kirim sesuai mode edit/baru, status loading, dan saklar alokasi
  const submitLabel = submitting
    ? 'Menyimpan...'
    : useAllocation
      ? editPocketId
        ? 'Simpan & Bagi Alokasi'
        : 'Buat Kantong & Bagi Alokasi'
      : editPocketId
        ? 'Simpan & Masuk ke Beranda'
        : 'Buat Kantong';

  // Mengembalikan tampilan halaman Langkah 1 di dalam kerangka OnboardingLayout
  return (
    // Kerangka pengaturan awal dengan penanda langkah aktif = 1
    <OnboardingLayout currentStep={1}>
      {/* Lembar kartu utama tempat formulir berada */}
      <section className="ft-ledger-sheet p-6 sm:p-8">
        {/* Bagian kepala formulir berisi judul dan penjelasan */}
        <div className="border-b border-border pb-6">
          {/* Judul utama halaman */}
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Buat Kantong Pertamamu
          </h1>
          {/* Subjudul panduan singkat */}
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Mulai dengan satu kantong keuangan utama, misalnya rekening bank, tabungan, atau dompet
            tunai.
          </p>
        </div>

        {/* Jika masih memuat data kantong lama tampilkan spinner, jika tidak tampilkan form */}
        {loadingDraft ? (
          // Baris animasi loading saat memuat data draft kantong
          <div className="flex items-center justify-center gap-3 py-12 text-sm text-muted">
            {/* Lingkaran spinner berputar */}
            <span
              className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent"
              aria-hidden="true"
            />
            {/* Teks keterangan sedang memuat */}
            <span>Memuat data kantong...</span>
          </div>
        ) : (
          // Formulir pembuatan/pengeditan kantong pertama
          <form onSubmit={handleSubmit} className="mt-6 space-y-6" noValidate>
            {/* Menampilkan kotak peringatan merah jika errorMessage tidak kosong */}
            {errorMessage && (
              // Kotak alert error
              <div
                className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text"
                role="alert"
              >
                {/* Ikon peringatan */}
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                {/* Teks pesan error */}
                <p className="leading-snug">{errorMessage}</p>
              </div>
            )}

            {/* Nama & Deskripsi */}
            <div className="space-y-4">
              {/* Grup input Nama Kantong */}
              <div className="space-y-1.5">
                {/* Label untuk input nama kantong */}
                <label htmlFor="pocket-name" className="block text-sm font-medium text-foreground">
                  Nama Kantong
                </label>
                {/* Input teks nama kantong yang otomatis menghapus error name saat user mengetik */}
                <input
                  ref={nameInputRef}
                  id="pocket-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) {
                      setFieldErrors((prev) => ({ ...prev, name: '' }));
                      if (!fieldErrors.balance) setErrorMessage('');
                    }
                  }}
                  placeholder="Contoh: Rekening Utama, Kebutuhan Harian, Tunai"
                  aria-invalid={Boolean(fieldErrors.name)}
                  disabled={submitting}
                  className={`${INPUT_CLASS} ${fieldErrors.name ? INPUT_ERROR_CLASS : ''}`}
                />
                {/* Menampilkan pesan error tepat di bawah input nama jika ada */}
                {fieldErrors.name && (
                  // Teks error kolom nama
                  <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.name}</p>
                )}
              </div>

              {/* Grup input Deskripsi Singkat (opsional) */}
              <div className="space-y-1.5">
                {/* Label input deskripsi dengan penanda opsional */}
                <label
                  htmlFor="pocket-description"
                  className="block text-sm font-medium text-foreground"
                >
                  Deskripsi Singkat <span className="font-normal text-muted">(Opsional)</span>
                </label>
                {/* Input teks deskripsi kantong */}
                <input
                  id="pocket-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Rekening utama untuk pemasukan dan kebutuhan bulanan"
                  disabled={submitting}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Pemilih Ikon & Warna Kantong */}
            <div className="space-y-4 border-t border-border pt-6">
              {/* Bagian pilihan ikon kantong */}
              <div className="space-y-2">
                {/* Judul kecil pemilih ikon */}
                <p className="text-sm font-medium text-foreground">Ikon Kantong</p>
                {/* Grid responsif berisi tombol-tombol ikon (4 kolom di mobile, 8 di desktop) */}
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {/* Melakukan perulangan untuk setiap opsi ikon kantong */}
                  {POCKET_ICON_OPTIONS.map((option) => {
                    // Menyimpan komponen ikon ke variabel berhuruf kapital agar bisa dirender JSX
                    const OptionIcon = option.Icon;
                    // Mengecek apakah ikon ini sedang dipilih
                    const isSelected = icon === option.value;
                    // Mengembalikan tombol ikon yang berubah warna sesuai warna identitas saat dipilih
                    return (
                      // Tombol pemilih ikon
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setIcon(option.value)}
                        disabled={submitting}
                        aria-label={`Pilih ikon ${option.label}`}
                        title={option.label}
                        className={`flex h-11 items-center justify-center rounded-xl border transition-all ${
                          isSelected
                            ? 'border-transparent text-white shadow-xs'
                            : 'border-border bg-surface-secondary text-muted hover:border-accent/50 hover:text-foreground'
                        }`}
                        style={isSelected ? { backgroundColor: color } : undefined}
                      >
                        {/* Menampilkan gambar ikon */}
                        <OptionIcon size={18} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bagian pilihan warna identitas kantong */}
              <div className="space-y-2">
                {/* Judul kecil pemilih warna */}
                <p className="text-sm font-medium text-foreground">Warna Identitas</p>
                {/* Baris lingkaran warna diberi padding agar ring aktif tidak terpotong tepi kartu */}
                <div className="flex flex-wrap items-center gap-3 p-1.5">
                  {/* Melakukan perulangan untuk setiap opsi warna */}
                  {POCKET_COLOR_OPTIONS.map((option) => {
                    // Mengecek apakah warna ini sedang dipilih
                    const isSelected = color === option.value;
                    // Mengembalikan tombol bulat warna dengan cincin fokus saat terpilih
                    return (
                      // Tombol lingkaran pemilih warna
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setColor(option.value)}
                        disabled={submitting}
                        aria-label={`Pilih warna ${option.label}`}
                        title={option.label}
                        className={`h-8 w-8 rounded-full transition-transform ${
                          isSelected
                            ? 'scale-110 ring-2 ring-accent ring-offset-2 ring-offset-surface'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: option.value }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Saldo Awal */}
            <div className="space-y-1.5 border-t border-border pt-6">
              {/* Label input saldo awal */}
              <label
                htmlFor="pocket-opening-balance"
                className="block text-sm font-medium text-foreground"
              >
                Saldo Awal
              </label>
              {/* Pembungkus relatif agar awalan "Rp" berada di dalam sisi kiri kotak input */}
              <div className="relative">
                {/* Awalan teks "Rp" yang tidak bisa diklik */}
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                  Rp
                </span>
                {/* Input angka saldo awal yang otomatis memformat titik ribuan */}
                <input
                  ref={balanceInputRef}
                  id="pocket-opening-balance"
                  type="text"
                  inputMode="decimal"
                  value={balanceInput}
                  onChange={(e) => {
                    setBalanceInput(formatThousandInput(e.target.value, balanceInput));
                    if (fieldErrors.balance) {
                      setFieldErrors((prev) => ({ ...prev, balance: '' }));
                      if (!fieldErrors.name) setErrorMessage('');
                    }
                  }}
                  placeholder="0"
                  aria-invalid={Boolean(fieldErrors.balance)}
                  disabled={submitting}
                  className={`${INPUT_CLASS} tabular-nums pl-11 font-semibold ${
                    fieldErrors.balance ? INPUT_ERROR_CLASS : ''
                  }`}
                />
              </div>
              {/* Jika ada error saldo tampilkan pesan merah; jika tidak tampilkan petunjuk pengisian */}
              {fieldErrors.balance ? (
                // Pesan error saldo awal
                <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.balance}</p>
              ) : (
                // Petunjuk pengisian saldo awal
                <p className="text-xs text-muted">
                  Masukkan jumlah saldo yang saat ini ada di kantong tersebut (ketik 0 jika belum
                  ada saldo).
                </p>
              )}
            </div>

            {/* Saklar Alokasi Opsional */}
            <div className="flex items-start justify-between gap-4 border-t border-border pt-6">
              {/* Penjelasan fungsi fitur alokasi */}
              <div className="space-y-1">
                {/* Judul opsi alokasi */}
                <p className="text-sm font-medium text-foreground">
                  Gunakan Alokasi <span className="font-normal text-muted">(Opsional)</span>
                </p>
                {/* Penjelasan singkat aturan pembagian alokasi */}
                <p className="text-xs leading-relaxed text-muted">
                  Pisahkan saldo di dalam kantong ini menjadi beberapa pos pengeluaran atau
                  tabungan. Jika diaktifkan, seluruh saldo wajib terbagi habis (Sisa Dana Rp 0).
                </p>
              </div>

              {/* Tombol saklar aktif/nonaktif penggunaan alokasi */}
              <Switch
                id="use-allocation-switch"
                isSelected={useAllocation}
                onChange={setUseAllocation}
                isDisabled={submitting}
                aria-label="Gunakan Alokasi untuk kantong ini"
                className="mt-0.5 shrink-0"
              >
                {/* Wadah visual saklar */}
                <Switch.Content>
                  {/* Jalur latar saklar */}
                  <Switch.Control>
                    {/* Bulatan geser di dalam saklar */}
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </div>

            {/* Tombol Aksi */}
            <div className="flex justify-end border-t border-border pt-6">
              {/* Tombol kirim utama menuju Langkah 2 atau langsung masuk Beranda */}
              <Button
                type="submit"
                variant="primary"
                className="h-11 rounded-full px-6 font-semibold"
                isDisabled={submitting}
              >
                {/* Teks label tombol dinamis */}
                <span>{submitLabel}</span>
                {/* Ikon panah kanan ditampilkan saat tidak sedang menyimpan */}
                {!submitting && <ArrowRight size={16} />}
              </Button>
            </div>
          </form>
        )}
      </section>
    </OnboardingLayout>
  );
}