// Mengambil hook useEffect, useMemo, dan useState dari React
import { useEffect, useMemo, useState } from 'react';
// Mengambil useNavigate untuk pindah halaman dan useParams untuk membaca :pocketId dari URL
import { useNavigate, useParams } from 'react-router-dom';
// Mengambil komponen tombol Button dari library UI HeroUI
import { Button } from '@heroui/react';
// Mengambil ikon peringatan, panah kiri, centang lingkaran, tambah, dan hapus dari lucide-react
import { AlertCircle, ArrowLeft, CheckCircle2, Plus, Trash2 } from 'lucide-react';
// Mengambil helper pemformat ribuan, pengambil ikon kantong, dan penerjemah error kantong
import {
  // Memformat angka dengan titik pemisah ribuan saat user mengetik
  formatThousandInput,
  // Mengambil komponen ikon berdasarkan kode ikon kantong
  getPocketIcon,
  // Menerjemahkan error Supabase ke Bahasa Indonesia
  translatePocketError,
} from '../../constants/pocketOptions';
// Mengambil hook useAuth untuk mendapatkan data user dan menyegarkan status onboarding
import { useAuth } from '../../context/AuthContext';
// Mengambil kerangka halaman pengaturan awal 2 langkah
import OnboardingLayout from '../../layouts/OnboardingLayout';
// Mengambil klien Supabase untuk membaca data kantong/alokasi dan menyimpan lewat RPC
import { supabase } from '../../lib/supabaseClient';
// Mengambil helper pemformat mata uang Rupiah dan pengubah teks nominal ke angka
import { formatCurrency, parseCurrencyInput, roundCurrency, sumCurrencies } from '../../utils/formatters';

// Class Tailwind standar untuk kotak input baris alokasi (min-h 44px & text-base di mobile cegah auto-zoom iOS).
const INPUT_CLASS =
  'min-h-[44px] w-full min-w-0 rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60';

// Class tambahan warna merah untuk menandai input yang gagal validasi
const INPUT_ERROR_CLASS =
  'border-expense focus:border-expense focus:ring-expense/20';

// Fungsi bantuan untuk membuat satu baris input pos alokasi kosong dengan kunci unik
function createEmptyRow() {
  // Membuat key unik memakai crypto.randomUUID jika didukung browser, atau gabungan waktu + acak
  const key =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // Mengembalikan objek satu baris alokasi kosong
  return {
    // Kunci unik untuk prop key di React
    key,
    // ID database (null karena baris ini belum tersimpan)
    id: null,
    // Nama pos alokasi awal kosong
    name: '',
    // Teks nominal awal kosong
    amountInput: '',
  };
}

/**
 * Pengaturan Awal Langkah 2 (/onboarding/allocation/:pocketId): Bagi Alokasi Awal.
 * Sesuai keputusan desain: setiap baris alokasi hanya memuat Nama dan Nominal (tanpa ikon/warna).
 */
// Komponen utama halaman pembagian alokasi awal
export default function InitialAllocationPage() {
  // Mengambil ID kantong tujuan dari parameter URL
  const { pocketId } = useParams();
  // Hook untuk berpindah halaman lewat kode
  const navigate = useNavigate();
  // Mengambil data user login dan fungsi penyegar status onboarding
  const { user, refreshOnboardingStatus } = useAuth();

  // State untuk menyimpan detail kantong tujuan
  const [pocket, setPocket] = useState(null);
  // State daftar baris pos alokasi (default dimulai dengan 2 baris kosong)
  const [rows, setRows] = useState([createEmptyRow(), createEmptyRow()]);
  // State penampung pesan error per baris berdasarkan key barisnya
  const [rowErrors, setRowErrors] = useState({});
  // State penanda proses memuat data kantong dan alokasi lama sedang berjalan
  const [loading, setLoading] = useState(true);
  // State penanda proses penyimpanan ke server sedang berlangsung
  const [submitting, setSubmitting] = useState(false);
  // State untuk pesan error umum di bagian atas formulir
  const [errorMessage, setErrorMessage] = useState('');

  // Efek untuk memuat data kantong tujuan beserta daftar alokasi yang mungkin sudah pernah disimpan
  useEffect(() => {
    // Berhenti jika pocketId atau user belum tersedia
    if (!pocketId || !user?.id) return;

    // Penanda pembatalan agar respons lama tidak menimpa state jika komponen ditutup
    let cancelled = false;
    // Menyalakan status loading
    setLoading(true);

    // Mengambil data kantong dan data alokasi secara bersamaan agar lebih cepat
    Promise.all([
      // Query mengambil satu data kantong tujuan
      supabase
        .from('pockets')
        .select('*')
        .eq('id', pocketId)
        .eq('user_id', user.id)
        .maybeSingle(),
      // Query mengambil daftar alokasi milik kantong tersebut diurutkan dari yang paling awal
      supabase
        .from('allocations')
        .select('id, name, balance, description')
        .eq('pocket_id', pocketId)
        .eq('user_id', user.id)
        .order('created_at', { ascending: true }),
    ])
      .then(([pocketRes, allocRes]) => {
        // Abaikan jika komponen sudah ditutup
        if (cancelled) return;

        // Jika kantong tidak ditemukan atau gagal dimuat, kembalikan ke Langkah 1
        if (pocketRes.error || !pocketRes.data) {
          // Arahkan kembali ke halaman buat kantong
          navigate('/onboarding/pocket', { replace: true });
          // Hentikan eksekusi
          return;
        }

        // Menyimpan data kantong tujuan ke state
        setPocket(pocketRes.data);

        // Jika sebelumnya sudah ada pos alokasi tersimpan, muat kembali ke baris input
        if (!allocRes.error && Array.isArray(allocRes.data) && allocRes.data.length > 0) {
          // Mengubah format data database menjadi format baris input formulir
          setRows(
            allocRes.data.map((item) => ({
              // Menggunakan ID database sebagai key unik React
              key: item.id,
              // Menyimpan ID database agar nanti ikut dikirim saat pembaruan
              id: item.id,
              // Nama pos alokasi tersimpan
              name: item.name || '',
              // Nominal tersimpan diformat dengan titik ribuan
              amountInput:
                item.balance !== null && item.balance !== undefined
                  ? formatThousandInput(Number(item.balance))
                  : '',
            }))
          );
        } else {
          // Jika belum ada data alokasi, tampilkan 2 baris kosong default
          setRows([createEmptyRow(), createEmptyRow()]);
        }
      })
      .finally(() => {
        // Mematikan indikator loading jika komponen masih aktif
        if (!cancelled) setLoading(false);
      });

    // Fungsi pembersihan efek
    return () => {
      // Menandai permintaan lama sebagai dibatalkan
      cancelled = true;
    };
  }, [pocketId, user?.id, navigate]);

  // Mengambil angka saldo total kantong (dibulatkan aman ke 2 desimal)
  const pocketBalance = roundCurrency(pocket?.current_balance || 0);

  // Menghitung total nominal seluruh baris alokasi dalam satuan sen (bebas bug floating-point)
  const totalAllocated = useMemo(
    () => sumCurrencies(rows.map((row) => parseCurrencyInput(row.amountInput))),
    [rows]
  );

  // Menghitung sisa dana kantong yang belum dialokasikan (harus 0 agar bisa disimpan)
  const remaining = roundCurrency(pocketBalance - totalAllocated);

  // Fungsi untuk memperbarui isi nama atau nominal pada satu baris tertentu
  const updateRow = (key, field, value) => {
    // Mencari baris dengan key yang cocok lalu mengganti field-nya saja
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row))
    );
    // Menentukan nama kunci error yang sesuai dengan field yang diubah
    const errorKey = field === 'amountInput' ? 'amount' : 'name';
    // Menghapus pesan error pada kolom tersebut agar langsung bersih saat user memperbaiki input
    setRowErrors((prev) => {
      // Jika tidak ada error pada kolom ini, tidak perlu mengubah state
      if (!prev[key]?.[errorKey]) return prev;
      // Menyalin objek error milik baris terkait
      const nextEntry = { ...prev[key] };
      // Menghapus error untuk kolom yang sedang diedit
      delete nextEntry[errorKey];
      // Menyalin objek error keseluruhan
      const next = { ...prev };
      // Jika baris ini tidak punya error lagi, hapus entrinya dari rowErrors
      if (Object.keys(nextEntry).length === 0) {
        // Menghapus entri baris kosong
        delete next[key];
      } else {
        // Menyimpan sisa error lain di baris yang sama
        next[key] = nextEntry;
      }
      // Mengembalikan state error terbaru
      return next;
    });
  };

  // Fungsi untuk menambah satu baris pos alokasi kosong baru di bawah daftar
  const addRow = () => {
    // Menambahkan baris baru ke akhir array rows
    setRows((prev) => [...prev, createEmptyRow()]);
  };

  // Fungsi untuk menghapus baris pos alokasi tertentu (minimal harus tersisa 1 baris)
  const removeRow = (key) => {
    // Hanya izinkan hapus jika jumlah baris lebih dari 1
    setRows((prev) => (prev.length > 1 ? prev.filter((row) => row.key !== key) : prev));
    // Menghapus catatan error milik baris yang dihapus (jika ada)
    setRowErrors((prev) => {
      // Jika baris tidak punya error, kembalikan state lama
      if (!prev[key]) return prev;
      // Menyalin objek error
      const next = { ...prev };
      // Menghapus entri error baris yang dibuang
      delete next[key];
      // Mengembalikan objek error baru
      return next;
    });
  };

  // Fungsi yang dijalankan saat pengguna menekan tombol Selesaikan Pengaturan
  const handleSubmit = async (event) => {
    // Mencegah halaman reload otomatis saat form dikirim
    event.preventDefault();
    // Menghapus pesan error umum sebelumnya
    setErrorMessage('');

    // Menghentikan proses jika data kantong belum tersedia
    if (!pocket) return;

    // Memastikan minimal ada satu baris pos alokasi
    if (rows.length === 0) {
      // Menampilkan pesan error
      setErrorMessage('Minimal harus ada 1 pos alokasi.');
      // Menghentikan proses simpan
      return;
    }

    // Set untuk mendeteksi jika ada nama pos alokasi yang kembar
    const seenNames = new Set();
    // Penampung error validasi untuk setiap baris
    const nextRowErrors = {};
    // Daftar data bersih yang siap dikirim ke fungsi database
    const payload = [];

    // Memeriksa dan memvalidasi satu per satu setiap baris alokasi
    for (const row of rows) {
      // Menghapus spasi di ujung nama pos
      const trimmedName = row.name.trim();
      // Menghapus spasi di ujung teks nominal
      const trimmedAmount = row.amountInput.trim();
      // Mengubah teks nominal menjadi angka bulat
      const amount = parseCurrencyInput(row.amountInput);
      // Penampung error khusus untuk baris yang sedang diperiksa
      const entryErrors = {};

      // Validasi nama tidak boleh kosong dan tidak boleh sama dengan pos lain
      if (!trimmedName) {
        // Error nama kosong
        entryErrors.name = 'Nama pos alokasi wajib diisi.';
      } else {
        // Mengubah nama ke huruf kecil agar pemeriksaan kembar tidak peka huruf besar/kecil
        const lowerName = trimmedName.toLowerCase();
        // Jika nama sudah pernah dipakai di baris lain
        if (seenNames.has(lowerName)) {
          // Error nama duplikat
          entryErrors.name = 'Nama pos tidak boleh kembar.';
        } else {
          // Mencatat nama ini ke daftar nama yang sudah dipakai
          seenNames.add(lowerName);
        }
      }

      // Validasi nominal tidak boleh kosong dan tidak boleh negatif
      if (trimmedAmount === '') {
        // Error nominal belum diisi
        entryErrors.amount = 'Nominal wajib diisi (ketik 0 jika kosong).';
      } else if (amount < 0) {
        // Error nominal bernilai minus
        entryErrors.amount = 'Nominal tidak boleh negatif.';
      }

      // Jika baris ini punya error catat ke nextRowErrors; jika valid masukkan ke payload
      if (Object.keys(entryErrors).length > 0) {
        // Menyimpan error baris berdasarkan key-nya
        nextRowErrors[row.key] = entryErrors;
      } else {
        // Menambahkan data baris yang sudah lolos validasi ke daftar kirim
        payload.push({
          // Menyertakan id lama jika ini baris yang sudah ada di database
          ...(row.id ? { id: row.id } : {}),
          // Nama pos alokasi yang sudah dirapikan
          name: trimmedName,
          // Nominal saldo pos alokasi
          balance: amount,
        });
      }
    }

    // Jika ditemukan error pada salah satu baris, tampilkan dan hentikan penyimpanan
    if (Object.keys(nextRowErrors).length > 0) {
      // Menyimpan semua error baris ke state
      setRowErrors(nextRowErrors);
      // Menampilkan ringkasan pesan error di bagian atas
      setErrorMessage('Mohon periksa kolom pos alokasi yang ditandai merah.');
      // Menghentikan proses simpan
      return;
    }

    // Membersihkan error per baris jika semua baris valid
    setRowErrors({});

    // Memastikan seluruh saldo kantong terbagi habis (Sisa Dana wajib tepat Rp 0)
    if (remaining !== 0) {
      // Menampilkan pesan sisa dana kurang atau melebihi saldo kantong
      setErrorMessage(
        remaining > 0
          ? `Masih ada sisa dana ${formatCurrency(remaining)} yang belum dialokasikan. Total alokasi wajib sama dengan saldo kantong.`
          : `Total alokasi melebihi saldo kantong sebesar ${formatCurrency(Math.abs(remaining))}.`
      );
      // Menghentikan proses simpan
      return;
    }

    // Menyalakan status loading saat menyimpan ke database
    setSubmitting(true);
    // Memanggil RPC save_pocket_allocations agar penyimpanan bersifat atomik (semua sukses atau batal)
    try {
      // Mengirim ID kantong dan array pos alokasi ke fungsi database Supabase
      const { error } = await supabase.rpc('save_pocket_allocations', {
        // ID kantong yang sedang diatur alokasinya
        p_pocket_id: pocket.id,
        // Daftar pos alokasi dalam format JSON array
        p_allocations: payload,
      });

      // Jika terjadi error dari server
      if (error) {
        // Menerjemahkan error Supabase ke Bahasa Indonesia
        setErrorMessage(translatePocketError(error));
        // Menghentikan proses
        return;
      }

      // Menyegarkan status onboarding agar akses ke Dashboard langsung aktif
      await refreshOnboardingStatus();
      // Mengarahkan pengguna ke halaman Beranda/Dashboard
      navigate('/dashboard', { replace: true });
    } catch (err) {
      // Menangani error tak terduga seperti koneksi internet terputus
      setErrorMessage(translatePocketError(err));
    } finally {
      // Mematikan status loading setelah proses selesai
      setSubmitting(false);
    }
  };

  // Mengambil komponen ikon yang sesuai dengan kantong tujuan
  const PocketIcon = getPocketIcon(pocket?.icon);

  // Menentukan warna lencana Sisa Dana (hijau jika pas 0, kuning jika kurang, merah jika berlebih)
  const statusBadgeClass =
    remaining === 0
      ? 'bg-[#16A36A]/25 text-[#86EFAC]'
      : remaining > 0
        ? 'bg-[#F59E0B]/25 text-[#FDE68A]'
        : 'bg-[#DC5252]/30 text-[#FECACA]';

  // Menentukan teks label lencana status Sisa Dana
  const statusLabel =
    remaining === 0
      ? 'Sisa Dana: Rp 0'
      : remaining > 0
        ? `Sisa Dana: ${formatCurrency(remaining)}`
        : `Melebihi Saldo: ${formatCurrency(Math.abs(remaining))}`;

  // Mengembalikan tampilan halaman Langkah 2 di dalam kerangka OnboardingLayout
  return (
    // Kerangka pengaturan awal dengan langkah aktif = 2
    <OnboardingLayout currentStep={2}>
      {/* Lembar kartu utama dengan tepi rapi (overflow-hidden agar header navy melengkung pas) */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Jika masih memuat data tampilkan spinner, jika selesai tampilkan ringkasan dan form */}
        {loading ? (
          // Tampilan loading saat mengambil ringkasan kantong
          <div className="flex items-center justify-center gap-3 px-6 py-16 text-sm text-muted">
            {/* Lingkaran spinner berputar */}
            <span
              className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent"
              aria-hidden="true"
            />
            {/* Teks status loading */}
            <span>Memuat ringkasan kantong...</span>
          </div>
        ) : (
          // Fragment berisi header ringkasan navy di atas dan formulir alokasi di bawah
          <>
            {/* Header Ringkasan Langsung (Signature Navy) */}
            <div className="ft-navy-vault p-6">
              {/* Baris atas berisi identitas kantong di kiri dan lencana Sisa Dana di kanan */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Identitas ikon dan nama kantong tujuan */}
                <div className="flex items-center gap-3">
                  {/* Kotak ikon kantong berwarna sesuai pilihan user di Langkah 1 */}
                  <span
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 text-white"
                    style={{ backgroundColor: pocket?.color || 'rgba(255,255,255,0.12)' }}
                    aria-hidden="true"
                  >
                    {/* Ikon kantong tujuan */}
                    <PocketIcon size={18} />
                  </span>
                  {/* Teks label dan nama kantong */}
                  <div>
                    {/* Label kecil keterangan */}
                    <p className="text-xs font-medium text-white/70">Kantong Tujuan</p>
                    {/* Nama kantong tujuan */}
                    <h2 className="text-base font-bold text-white">{pocket?.name}</h2>
                  </div>
                </div>

                {/* Lencana langsung (real-time) status Sisa Dana */}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${statusBadgeClass}`}
                >
                  {/* Menampilkan ikon centang saat Sisa Dana sudah tepat Rp 0 */}
                  {remaining === 0 && <CheckCircle2 size={13} />}
                  {/* Teks status Sisa Dana */}
                  <span>{statusLabel}</span>
                </span>
              </div>

              {/* Baris bawah header berisi perbandingan Total Saldo Kantong vs Total Alokasi */}
              <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/15 pt-4 sm:grid-cols-2">
                {/* Kolom total saldo kantong */}
                <div>
                  {/* Label total saldo */}
                  <p className="text-xs font-medium text-white/65">Total Saldo Kantong</p>
                  {/* Angka saldo kantong dalam format Rupiah */}
                  <p className="mt-0.5 tabular-nums text-xl font-bold text-white">
                    {formatCurrency(pocketBalance)}
                  </p>
                </div>

                {/* Kolom total alokasi yang sudah diinput */}
                <div>
                  {/* Label total alokasi */}
                  <p className="text-xs font-medium text-white/65">Total Alokasi</p>
                  {/* Angka jumlah seluruh pos alokasi dalam format Rupiah */}
                  <p className="mt-0.5 tabular-nums text-xl font-bold text-white">
                    {formatCurrency(totalAllocated)}
                  </p>
                </div>
              </div>
            </div>

            {/* Isi Form Pembagian Alokasi (Hanya Nama & Nominal) */}
            <form onSubmit={handleSubmit} className="p-6 sm:p-8" noValidate>
              {/* Bagian judul dan penjelasan aturan pembagian alokasi */}
              <div className="space-y-1.5 pb-5">
                {/* Judul formulir */}
                <h1 className="text-xl font-bold tracking-tight text-foreground">
                  Bagi Dana ke Pos Alokasi
                </h1>
                {/* Instruksi pengisian agar total sama dengan saldo kantong */}
                <p className="text-sm leading-relaxed text-muted">
                  Atur pembagian saldo kantong Anda agar pengeluaran tetap terkendali. Total alokasi
                  wajib sama dengan saldo kantong (Sisa Dana Rp 0).
                </p>
              </div>

              {/* Kotak peringatan merah jika errorMessage terisi */}
              {errorMessage && (
                // Kotak alert error
                <div
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text"
                  role="alert"
                >
                  {/* Ikon peringatan */}
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  {/* Teks pesan error */}
                  <p className="leading-snug">{errorMessage}</p>
                </div>
              )}

              {/* Daftar baris pos alokasi dengan garis pemisah tipis antarbaris */}
              <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                {/* Melakukan perulangan untuk merender setiap baris input alokasi */}
                {rows.map((row, index) => {
                  // Mengambil objek error milik baris ini (kosong jika tidak ada error)
                  const errors = rowErrors[row.key] || {};
                  // Mengembalikan satu baris input: nama pos, nominal Rp, dan tombol hapus
                  return (
                    // Tata letak 1 kolom di mobile, 3 kolom (nama, nominal, tombol hapus) di layar sm+
                    <div
                      key={row.key}
                      className="grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-[1fr_200px_40px] sm:items-start"
                    >
                      {/* Kolom input nama pos alokasi */}
                      <div className="space-y-1">
                        {/* Input teks nama pos */}
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => updateRow(row.key, 'name', e.target.value)}
                          placeholder={`Nama pos alokasi ${index + 1} (mis. Makan, Tabungan)`}
                          aria-label={`Nama pos alokasi ${index + 1}`}
                          aria-invalid={Boolean(errors.name)}
                          disabled={submitting}
                          className={`${INPUT_CLASS} ${errors.name ? INPUT_ERROR_CLASS : ''}`}
                        />
                        {/* Menampilkan error nama pos jika ada */}
                        {errors.name && (
                          // Teks pesan error nama
                          <p className="text-xs font-medium text-expense-soft-text">
                            {errors.name}
                          </p>
                        )}
                      </div>

                      {/* Kolom input nominal pos alokasi */}
                      <div className="space-y-1">
                        {/* Pembungkus relatif agar awalan "Rp" berada di sisi kiri dalam kotak input */}
                        <div className="relative">
                          {/* Teks awalan mata uang Rp */}
                          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                            Rp
                          </span>
                          {/* Input angka nominal yang otomatis diformat titik ribuan */}
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.amountInput}
                            onChange={(e) =>
                              updateRow(row.key, 'amountInput', formatThousandInput(e.target.value, row.amountInput))
                            }
                            placeholder="0"
                            aria-label={`Nominal pos alokasi ${index + 1}`}
                            aria-invalid={Boolean(errors.amount)}
                            disabled={submitting}
                            className={`${INPUT_CLASS} tabular-nums pl-11 font-semibold ${
                              errors.amount ? INPUT_ERROR_CLASS : ''
                            }`}
                          />
                        </div>
                        {/* Menampilkan error nominal jika ada */}
                        {errors.amount && (
                          // Teks pesan error nominal
                          <p className="text-xs font-medium text-expense-soft-text">
                            {errors.amount}
                          </p>
                        )}
                      </div>

                      {/* Tombol ikon tempat sampah untuk menghapus baris (nonaktif jika sisa 1 baris) */}
                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        disabled={submitting || rows.length <= 1}
                        aria-label={`Hapus pos alokasi ${index + 1}`}
                        className="inline-flex h-10 w-10 items-center justify-center justify-self-end rounded-xl text-muted transition-colors hover:bg-expense-soft hover:text-expense-soft-text disabled:cursor-not-allowed disabled:opacity-35 sm:justify-self-center"
                      >
                        {/* Ikon tempat sampah */}
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Tombol untuk menambahkan baris pos alokasi baru */}
              <div className="mt-4">
                {/* Tombol sekunder Tambah Pos Alokasi */}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onPress={addRow}
                  isDisabled={submitting}
                  className="rounded-full"
                >
                  {/* Ikon tambah (+) */}
                  <Plus size={15} />
                  {/* Label tombol */}
                  <span>Tambah Pos Alokasi</span>
                </Button>
              </div>

              {/* Baris bawah berisi tombol Kembali ke Langkah 1 dan tombol Selesaikan Pengaturan */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
                {/* Tombol kembali dengan membawa query pocketId agar kantong yang sama diedit ulang */}
                <Button
                  type="button"
                  variant="ghost"
                  onPress={() => navigate(`/onboarding/pocket?pocketId=${pocket.id}`)}
                  isDisabled={submitting}
                  className="rounded-full"
                >
                  {/* Ikon panah kiri */}
                  <ArrowLeft size={16} />
                  {/* Teks tombol kembali */}
                  <span>Kembali</span>
                </Button>

                {/* Tombol kirim utama untuk menyimpan alokasi dan menyelesaikan onboarding */}
                <Button
                  type="submit"
                  variant="primary"
                  className="h-11 rounded-full px-6 font-semibold"
                  isDisabled={submitting}
                >
                  {/* Label tombol menyesuaikan status sedang menyimpan */}
                  {submitting ? 'Menyimpan alokasi...' : 'Selesaikan Pengaturan'}
                </Button>
              </div>
            </form>
          </>
        )}
      </section>
    </OnboardingLayout>
  );
}