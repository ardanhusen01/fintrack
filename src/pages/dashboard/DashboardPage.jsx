// Mengimpor hook React untuk menyimpan state, efek samping, dan fungsi yang di-cache.
import { useCallback, useEffect, useState } from 'react';
// Mengimpor komponen Link dan hook navigasi dari React Router.
import { Link, useNavigate } from 'react-router-dom';
// Mengimpor komponen tombol dari HeroUI v3.
import { Button } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka yang dipakai di halaman Beranda.
import {
  // Ikon denyut aktivitas transaksi.
  Activity,
  // Ikon tanda seru untuk pesan error.
  AlertCircle,
  // Ikon panah kiri-kanan untuk pindah saldo antar kantong.
  ArrowLeftRight,
  // Ikon panah kanan untuk tautan "Lihat Semua".
  ArrowRight,
  // Ikon mata terbuka untuk menampilkan nominal saldo.
  Eye,
  // Ikon mata tertutup untuk menyembunyikan nominal saldo.
  EyeOff,
  // Ikon tanda minus untuk aksi cepat pengeluaran.
  Minus,
  // Ikon tanda plus untuk aksi cepat pemasukan.
  Plus,
  // Ikon grafik turun untuk KPI pengeluaran.
  TrendingDown,
  // Ikon grafik naik untuk KPI pemasukan.
  TrendingUp,
} from 'lucide-react';
// Mengimpor komponen grafik batang responsif dari Recharts.
import {
  // Batang nilai pada grafik.
  Bar,
  // Wadah utama grafik batang.
  BarChart,
  // Garis bantu horizontal pada latar grafik.
  CartesianGrid,
  // Pembungkus agar grafik otomatis menyesuaikan lebar layar.
  ResponsiveContainer,
  // Kotak informasi saat kursor diarahkan ke batang grafik.
  Tooltip,
  // Sumbu mendatar (tanggal atau bulan).
  XAxis,
  // Sumbu tegak (nominal rupiah ringkas).
  YAxis,
} from 'recharts';
// Mengimpor modal tambah transaksi cepat agar tombol di Hero langsung berfungsi nyata.
import TransactionFormModal from '../../components/transactions/TransactionFormModal';
// Mengimpor hook panduan interaktif opsional.
import { useTourOptional } from '../../context/TourContext';
// Mengimpor helper untuk mengambil ikon Lucide sesuai nama ikon kantong.
import { getPocketIcon } from '../../constants/pocketOptions';
// Mengimpor konteks autentikasi untuk memperoleh data user dan profil.
import { useAuth } from '../../context/AuthContext';
// Mengimpor daftar pilihan periode dan fungsi pengambil data ringkasan Beranda.
import {
  // Daftar filter waktu: Hari Ini, Minggu Ini, Bulan Ini, Tahun Ini, Rentang Kustom.
  PERIOD_OPTIONS,
  // Fungsi utama yang mengambil saldo kantong, alokasi, transaksi, dan grafik dari Supabase.
  fetchDashboardData,
} from '../../services/dashboardService';
// Mengimpor helper pemformatan mata uang, tanggal, dan persentase Bahasa Indonesia.
import {
  // Mengubah angka besar menjadi format ringkas untuk sumbu grafik (mis. Rp1,5 jt).
  formatCompactCurrency,
  // Mengubah angka menjadi format Rupiah penuh (mis. Rp 1.500.000).
  formatCurrency,
  // Mengubah tanggal ISO menjadi format sesuai preferensi pengguna.
  formatDate,
  // Mengubah angka persen menjadi format koma Indonesia (mis. 62,5%).
  formatPercentage,
} from '../../utils/formatters';

// Kunci localStorage untuk mengingat apakah pengguna menyembunyikan nominal saldo.
const HIDE_BALANCE_KEY = 'fintrack-hide-balance';

// Mengubah objek Date lokal menjadi teks YYYY-MM-DD tanpa pergeseran zona waktu UTC.
function toLocalIsoDate(date) {
  // Mengambil tahun 4 digit lokal.
  const year = date.getFullYear();
  // Mengambil bulan lokal (1–12) lalu menambahkan nol di depan jika 1 digit.
  const month = String(date.getMonth() + 1).padStart(2, '0');
  // Mengambil tanggal lokal (1–31) lalu menambahkan nol di depan jika 1 digit.
  const day = String(date.getDate()).padStart(2, '0');
  // Menggabungkan ke format standar YYYY-MM-DD untuk input type="date".
  return `${year}-${month}-${day}`;
}

// Menghitung rentang default bulan berjalan sebagai nilai awal input Rentang Kustom.
function getDefaultCustomRange() {
  // Mengambil tanggal dan jam hari ini.
  const now = new Date();
  // Tanggal pertama di bulan berjalan.
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  // Mengembalikan objek tanggal awal (awal bulan) dan tanggal akhir (hari ini).
  return {
    // Awal periode kustom.
    startDate: toLocalIsoDate(start),
    // Akhir periode kustom.
    endDate: toLocalIsoDate(now),
  };
}

// Membaca preferensi sembunyikan saldo dari penyimpanan lokal browser.
function readHideBalancePreference() {
  // Gunakan try/catch karena beberapa mode privasi browser membatasi localStorage.
  try {
    // Mengembalikan true hanya jika nilainya tersimpan sebagai string 'true'.
    return window.localStorage.getItem(HIDE_BALANCE_KEY) === 'true';
  } catch {
    // Jika akses localStorage gagal, tampilkan saldo secara normal.
    return false;
  }
}

// Menentukan sapaan Bahasa Indonesia berdasarkan jam lokal perangkat.
function getGreetingByTime() {
  // Mengambil jam saat ini (0–23).
  const hour = new Date().getHours();
  // Sebelum jam 11.00 disapa pagi.
  if (hour < 11) return 'Selamat pagi';
  // Jam 11.00 sampai 14.59 disapa siang.
  if (hour < 15) return 'Selamat siang';
  // Jam 15.00 sampai 17.59 disapa sore.
  if (hour < 18) return 'Selamat sore';
  // Mulai jam 18.00 disapa malam.
  return 'Selamat malam';
}

// Konstanta stabil di luar komponen untuk mencegah re-render/remount tooltip Recharts.
const CHART_TOOLTIP_WRAPPER_STYLE = {
  // Menghilangkan garis fokus bawaan browser pada wadah melayang tooltip.
  outline: 'none',
  // Mencegah kotak tooltip menghalangi event hover batang di belakangnya.
  pointerEvents: 'none',
  // Memastikan tooltip selalu tampil di atas elemen grafik lain.
  zIndex: 20,
};

// Gaya sorotan latar belakang lembut pada kolom batang yang sedang di-hover.
const CHART_TOOLTIP_CURSOR = {
  // Memakai warna permukaan sekunder agar selaras di mode terang maupun gelap.
  fill: 'var(--surface-secondary)',
  // Transparansi lembut agar batang tetap terbaca jelas.
  opacity: 0.55,
  // Sudut membulat mengikuti bentuk batang grafik.
  radius: 6,
};

// Membatasi kotak tooltip agar tidak pernah keluar/terpotong tepi area grafik.
const CHART_ALLOW_ESCAPE = {
  // Jangan biarkan tooltip melewati batas kiri/kanan grafik.
  x: false,
  // Jangan biarkan tooltip melewati batas atas/bawah grafik.
  y: false,
};

// Komponen kotak tooltip kustom yang tampil saat pengguna mengarahkan kursor ke grafik.
function CashflowTooltip({ active, payload, label, hideBalance }) {
  // Tidak menampilkan apa pun jika saldo disembunyikan, tooltip tidak aktif, atau data kosong.
  if (hideBalance || !active || !payload || payload.length === 0) return null;

  // Merender kotak tooltip dengan key label agar animasi fade/scale halus konsisten di tiap batang.
  return (
    <div
      // Memicu ulang transisi CSS halus setiap kali pengguna berpindah ke batang tanggal berbeda.
      key={label}
      // Menggunakan animasi fade/scale lokal sehingga tidak pernah meluncur dari koordinat kiri (0,0).
      className="ft-chart-tooltip rounded-2xl border border-border bg-surface px-3.5 py-2.5 text-xs shadow-md"
    >
      {/* Menampilkan label tanggal atau bulan pada bagian atas tooltip. */}
      <p className="mb-1.5 font-semibold text-foreground">{label}</p>
      {/* Daftar baris nilai pemasukan dan pengeluaran. */}
      <div className="space-y-1">
        {/* Melakukan iterasi untuk setiap seri batang pada grafik. */}
        {payload.map((entry) => (
          // Satu baris nama seri beserta nominal rupiahnya.
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            {/* Nama seri dilengkapi titik warna penanda. */}
            <span className="inline-flex items-center gap-1.5 text-muted">
              {/* Titik lingkaran kecil berwarna sesuai warna batang grafik. */}
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {/* Label seri (Pemasukan / Pengeluaran). */}
              {entry.name}
            </span>
            {/* Nominal uang dengan angka sejajar (tabular-nums). */}
            <span className="tabular-nums font-semibold text-foreground">
              {formatCurrency(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Nilai awal state dashboard sebelum data selesai dimuat dari Supabase.
const EMPTY_DASHBOARD = {
  // Daftar kantong aktif beserta pos alokasinya.
  pockets: [],
  // Total gabungan saldo seluruh kantong aktif.
  totalBalance: 0,
  // Total pemasukan pada periode aktif (tanpa transfer).
  totalIncome: 0,
  // Total pengeluaran pada periode aktif (tanpa transfer).
  totalExpense: 0,
  // Selisih pemasukan dikurangi pengeluaran.
  netCashflow: 0,
  // Jumlah seluruh transaksi pada periode aktif.
  transactionCount: 0,
  // Objek transaksi terakhir pada periode aktif (atau null).
  latestTransaction: null,
  // Teks label periode aktif untuk subtitle.
  periodLabel: '',
  // Jumlah kantong yang mengaktifkan fitur pos alokasi.
  allocatedPocketCount: 0,
  // Total saldo yang sudah dibagi ke dalam pos-pos alokasi.
  allocatedBalanceTotal: 0,
  // Persentase saldo keseluruhan yang sudah teralokasi (0–100).
  allocationCoveragePercent: 0,
  // Array titik data untuk grafik batang Recharts.
  chartData: [],
};

// Halaman Beranda (/dashboard) sesuai desain Opsi 1:
// Signature Navy Vault Hero Band + Unified Hairline Ledger Sheet.
export default function DashboardPage() {
  // Hook untuk berpindah halaman secara programatis.
  const navigate = useNavigate();
  // Mengambil data akun aktif dan profil pengguna dari AuthContext.
  const { user, profile } = useAuth();
  const tour = useTourOptional();

  // State filter periode yang sedang aktif (default: bulan berjalan).
  const [period, setPeriod] = useState('month');
  // State rentang tanggal kustom ketika pengguna memilih "Rentang Kustom".
  const [customRange, setCustomRange] = useState(getDefaultCustomRange);
  // State untuk menyembunyikan atau menampilkan nominal saldo di layar.
  const [hideBalance, setHideBalance] = useState(readHideBalancePreference);
  // State seluruh angka dan daftar data ringkasan Beranda.
  const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD);
  // State penanda proses pengambilan data dari Supabase.
  const [loading, setLoading] = useState(true);
  // State pesan error berbahasa Indonesia bila gagal memuat data.
  const [errorMessage, setErrorMessage] = useState('');

  // State penanda apakah modal tambah transaksi cepat sedang terbuka.
  const [txModalOpen, setTxModalOpen] = useState(false);
  // State jenis transaksi awal saat modal dibuka ('income' | 'expense' | 'transfer').
  const [txInitialType, setTxInitialType] = useState('expense');

  // Fungsi pengambil data Beranda yang dapat dipanggil ulang setelah transaksi baru disimpan.
  const loadDashboard = useCallback(async () => {
    // Jangan jalankan query bila ID pengguna belum tersedia.
    if (!user?.id) return;

    // Mengaktifkan status memuat dan membersihkan error sebelumnya.
    setLoading(true);
    setErrorMessage('');

    try {
      // Kirim customRange hanya jika pengguna memilih filter 'custom'.
      const activeCustomRange = period === 'custom' ? customRange : null;
      // Memanggil service layer untuk mengambil seluruh data Beranda secara paralel.
      const result = await fetchDashboardData(user.id, period, activeCustomRange);
      // Menyimpan hasil ke state agar tampilan segera diperbarui.
      setDashboard(result);
    } catch (err) {
      // Mencatat detail teknis ke konsol developer untuk debugging.
      console.error('Gagal memuat data Beranda:', err?.message);
      // Menampilkan pesan ramah pengguna tanpa membocorkan error teknis database.
      setErrorMessage('Data Beranda belum berhasil dimuat. Silakan coba muat ulang.');
    } finally {
      // Mematikan indikator loading baik saat berhasil maupun gagal.
      setLoading(false);
    }
  }, [user?.id, period, customRange]);

  // Memuat data Beranda otomatis setiap kali user, periode, atau rentang kustom berubah.
  useEffect(() => {
    // Memanggil fungsi pemuat data.
    loadDashboard();
  }, [loadDashboard]);

  // Memulai panduan interaktif otomatis hanya saat Beranda selesai dimuat & tidak ada modal terbuka.
  useEffect(() => {
    if (!loading && !errorMessage && !txModalOpen) {
      tour?.tryAutoStartOnDashboard();
    }
  }, [loading, errorMessage, txModalOpen, tour]);

  // Membuka modal transaksi cepat dengan jenis yang dipilih dari tombol di Hero.
  const openQuickTransaction = (type) => {
    // Menetapkan tab awal modal sesuai tombol yang diklik.
    setTxInitialType(type);
    // Menampilkan modal transaksi.
    setTxModalOpen(true);
    if (type === 'income') {
      tour?.notifyTxModalOpened();
    }
  };

  // Membalik status visibilitas nominal saldo dan menyimpannya ke localStorage.
  const toggleHideBalance = () => {
    // Memperbarui state berdasarkan nilai sebelumnya.
    setHideBalance((prev) => {
      // Membalik boolean true menjadi false atau sebaliknya.
      const next = !prev;
      try {
        // Menyimpan preferensi pengguna ke browser agar bertahan saat halaman dimuat ulang.
        window.localStorage.setItem(HIDE_BALANCE_KEY, String(next));
      } catch {
        // Abaikan jika penyimpanan lokal dibatasi browser.
      }
      // Mengembalikan nilai state terbaru.
      return next;
    });
  };

  // Helper menampilkan nominal rupiah atau teks tersensor jika mode sembunyi saldo aktif.
  const renderMoney = (amount) =>
    // Jika disembunyikan tampilkan titik-titik; jika tidak format ke Rupiah.
    hideBalance ? 'Rp ••••••••' : formatCurrency(amount);

  // Mengambil nama panggilan depan pengguna untuk sapaan di Hero Navy.
  const firstName =
    // Prioritas 1: kata pertama dari nama lengkap di profil.
    profile?.full_name?.trim().split(/\s+/)[0] ||
    // Prioritas 2: nama pengguna (username).
    profile?.username ||
    // Prioritas 3: bagian depan alamat email.
    user?.email?.split('@')[0] ||
    // Cadangan terakhir bila semua kosong.
    'Pengguna';

  // Memformat tanggal hari ini dalam Bahasa Indonesia lengkap (mis. Minggu, 20 Desember 2026).
  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    // Nama hari lengkap.
    weekday: 'long',
    // Angka tanggal.
    day: 'numeric',
    // Nama bulan lengkap.
    month: 'long',
    // Tahun 4 digit.
    year: 'numeric',
  }).format(new Date());

  // Menentukan warna teks selisih arus kas (hijau positif, merah negatif, netral nol).
  const netTextClass =
    // Hijau bila pemasukan lebih besar dari pengeluaran.
    dashboard.netCashflow > 0
      ? 'text-income'
      // Merah bila pengeluaran lebih besar dari pemasukan.
      : dashboard.netCashflow < 0
        ? 'text-expense'
        // Warna teks default bila seimbang (Rp 0).
        : 'text-foreground';

  // Menentukan pesan validasi kecil apabila rentang kustom tanggal awal melebihi akhir.
  const isCustomDateSwapped =
    period === 'custom' &&
    Boolean(customRange.startDate && customRange.endDate) &&
    customRange.startDate > customRange.endDate;

  // Menghitung persentase pembulatan untuk lebar bar progres alokasi (0–100%).
  const allocationBarWidth = Math.max(
    0,
    Math.min(100, Number(dashboard.allocationCoveragePercent) || 0)
  );

  // Merender seluruh isi halaman Beranda.
  return (
    <div className="space-y-6">
      {/* Bagian 1: Signature Navy Vault Hero Band */}
      <section data-tour="dash-hero-balance" className="ft-navy-vault rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          {/* Blok kiri: tanggal, sapaan pengguna, dan total saldo seluruh kantong. */}
          <div className="space-y-4">
            <div>
              {/* Menampilkan tanggal hari ini dengan kontras lembut di atas navy. */}
              <p className="text-xs font-medium text-white/65">{todayFormatted}</p>
              {/* Menampilkan sapaan waktu beserta nama depan pengguna. */}
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {getGreetingByTime()}, {firstName}!
              </h1>
            </div>

            {/* Blok total saldo dan tombol sembunyikan/tampilkan nominal. */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-white/75">
                <span>Total Saldo Seluruh Kantong</span>
                {/* Tombol ikon mata untuk menyensor/menampilkan nominal di seluruh halaman Beranda. */}
                <button
                  type="button"
                  onClick={toggleHideBalance}
                  aria-label={hideBalance ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo'}
                  title={hideBalance ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
                >
                  {/* Menampilkan ikon mata terbuka saat saldo tersembunyi, tertutup saat terlihat. */}
                  {hideBalance ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
              </div>
              {/* Nominal total saldo seluruh kantong aktif. */}
              <p className="tabular-nums text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {loading ? 'Memuat...' : renderMoney(dashboard.totalBalance)}
              </p>
              {/* Informasi ringkas jumlah kantong aktif dan jumlah kantong beralokasi. */}
              <p className="text-xs text-white/65">
                {dashboard.pockets.length} kantong aktif · {dashboard.allocatedPocketCount} memakai
                alokasi
              </p>
            </div>
          </div>

          {/* Blok kanan: 3 tombol aksi cepat transaksi nyata (+ Pemasukan, - Pengeluaran, Pindah Saldo). */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Tombol cepat mencatat Pemasukan baru. */}
            <Button
              data-tour="dash-quick-income"
              variant="primary"
              className="rounded-full bg-income px-4 font-semibold text-white hover:bg-income/90"
              onPress={() => openQuickTransaction('income')}
            >
              <Plus size={15} />
              <span>Pemasukan</span>
            </Button>

            {/* Tombol cepat mencatat Pengeluaran baru. */}
            <Button
              variant="primary"
              className="rounded-full bg-expense px-4 font-semibold text-white hover:bg-expense/90"
              onPress={() => openQuickTransaction('expense')}
            >
              <Minus size={15} />
              <span>Pengeluaran</span>
            </Button>

            {/* Tombol cepat melakukan Pindah Saldo antar kantong. */}
            <Button
              variant="ghost"
              className="rounded-full border border-white/20 bg-white/10 px-4 font-semibold text-white hover:bg-white/15"
              onPress={() => openQuickTransaction('transfer')}
            >
              <ArrowLeftRight size={15} />
              <span>Pindah Saldo</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Banner peringatan jika pemuatan data Beranda gagal. */}
      {errorMessage && (
        <div
          className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-4 py-3 text-sm text-expense-soft-text"
          role="alert"
        >
          {/* Ikon peringatan merah. */}
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {/* Teks pesan error. */}
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Bagian 2: Unified Hairline Ledger Sheet */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Header & Filter Periode */}
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {/* Judul utama lembar arus kas. */}
              <h2 className="text-base font-bold text-foreground">Ringkasan Arus Kas</h2>
              {/* Subjudul menjelaskan periode aktif dan aturan pengecualian pindah saldo. */}
              <p className="text-xs text-muted">
                Periode aktif: {dashboard.periodLabel || 'Bulan Ini'} · Tidak termasuk pindah saldo
                antar kantong
              </p>
            </div>

            {/* Deretan tombol pil untuk memilih filter periode. */}
            <div
              data-tour="dash-period-filter"
              className="flex flex-wrap items-center gap-1 rounded-full bg-surface-secondary p-1"
            >
              {PERIOD_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPeriod(option.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    period === option.value
                      ? 'bg-navy text-white shadow-xs'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Input tanggal tambahan khusus saat pengguna memilih "Rentang Kustom". */}
          {period === 'custom' && (
            <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface-secondary/50 p-3.5">
              {/* Input tanggal mulai periode kustom. */}
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="dashboard-custom-start"
                  className="text-xs font-semibold text-foreground"
                >
                  Dari Tanggal
                </label>
                <input
                  id="dashboard-custom-start"
                  type="date"
                  value={customRange.startDate}
                  onChange={(e) =>
                    setCustomRange((prev) => ({
                      ...prev,
                      startDate: e.target.value,
                    }))
                  }
                  className="rounded-xl border border-border bg-field-background px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>

              {/* Input tanggal akhir periode kustom. */}
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="dashboard-custom-end"
                  className="text-xs font-semibold text-foreground"
                >
                  Sampai Tanggal
                </label>
                <input
                  id="dashboard-custom-end"
                  type="date"
                  value={customRange.endDate}
                  onChange={(e) =>
                    setCustomRange((prev) => ({
                      ...prev,
                      endDate: e.target.value,
                    }))
                  }
                  className="rounded-xl border border-border bg-field-background px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>

              {/* Catatan kecil bila pengguna tidak sengaja mengisi tanggal awal lebih besar dari akhir. */}
              {isCustomDateSwapped && (
                <p className="text-xs text-warning-soft-text">
                  Urutan tanggal otomatis disesuaikan dari tanggal lebih awal ke lebih akhir.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Strip KPI 3 Kolom */}
        <div className="grid grid-cols-1 divide-y divide-border border-b border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {/* Kolom KPI 1: Total Pemasukan. */}
          <div className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <TrendingUp size={14} className="text-income" />
              <span>Total Pemasukan</span>
            </div>
            <p className="mt-1.5 tabular-nums text-xl font-bold text-income">
              {loading ? '—' : renderMoney(dashboard.totalIncome)}
            </p>
          </div>

          {/* Kolom KPI 2: Total Pengeluaran. */}
          <div className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <TrendingDown size={14} className="text-expense" />
              <span>Total Pengeluaran</span>
            </div>
            <p className="mt-1.5 tabular-nums text-xl font-bold text-expense">
              {loading ? '—' : renderMoney(dashboard.totalExpense)}
            </p>
          </div>

          {/* Kolom KPI 3: Selisih Arus Kas. */}
          <div className="px-5 py-4 sm:px-6">
            <p className="text-xs font-medium text-muted">Selisih Arus Kas</p>
            <p className={`mt-1.5 tabular-nums text-xl font-bold ${netTextClass}`}>
              {loading
                ? '—'
                : hideBalance
                  ? 'Rp ••••••••'
                  : `${dashboard.netCashflow > 0 ? '+' : ''}${formatCurrency(dashboard.netCashflow)}`}
            </p>
          </div>
        </div>

        {/* Grafik Pemasukan & Pengeluaran */}
        <div data-tour="dash-cashflow-chart" className="border-b border-border px-5 py-6 sm:px-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">Grafik Pemasukan &amp; Pengeluaran</h3>
            {/* Legenda warna batang grafik. */}
            <div className="flex items-center gap-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-income" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-expense" />
                Pengeluaran
              </span>
            </div>
          </div>

          {/* Kondisi loading, kosong, atau grafik batang aktif. */}
          {loading ? (
            <div className="flex h-60 items-center justify-center text-sm text-muted">
              Memuat grafik arus kas...
            </div>
          ) : dashboard.chartData.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-secondary/50 px-4 text-center">
              <p className="text-sm font-semibold text-foreground">
                Belum ada pemasukan atau pengeluaran pada periode ini
              </p>
              <p className="mt-1 text-xs text-muted">
                Grafik akan terisi otomatis begitu Anda mulai mencatat transaksi.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dashboard.chartData}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  {/* Garis kisi putus-putus horizontal. */}
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  {/* Sumbu X menampilkan label tanggal atau bulan. */}
                  <XAxis
                    dataKey="label"
                    tick={{ fill: 'var(--muted)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  {/* Sumbu Y menampilkan format rupiah ringkas (disensor jika saldo disembunyikan). */}
                  <YAxis
                    tickFormatter={(value) => (hideBalance ? '•••' : formatCompactCurrency(value))}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={68}
                  />
                  {/* Tooltip stabil tanpa animasi terbang dari kiri; tersembunyi bila mode privasi aktif. */}
                  <Tooltip
                    // Matikan animasi transform wrapper bawaan Recharts agar tidak meluncur dari (0,0).
                    isAnimationActive={false}
                    // Beri jarak kecil dari batang aktif agar tooltip tidak menutupi angka/batang.
                    offset={12}
                    // Gaya wrapper statis untuk mencegah remount dan menjaga pointerEvents none.
                    wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
                    // Pastikan tooltip tidak terpotong di sisi kiri/kanan grafik desktop maupun HP.
                    allowEscapeViewBox={CHART_ALLOW_ESCAPE}
                    // Kirim prop hideBalance langsung tanpa membuat fungsi anonim inline baru tiap render.
                    content={<CashflowTooltip hideBalance={hideBalance} />}
                    // Sorotan batang disembunyikan bila mode sembunyi saldo aktif.
                    cursor={hideBalance ? false : CHART_TOOLTIP_CURSOR}
                  />
                  {/* Batang Pemasukan berwarna hijau sesuai token tema. */}
                  <Bar
                    dataKey="pemasukan"
                    name="Pemasukan"
                    fill="#16A36A"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                  {/* Batang Pengeluaran berwarna merah sesuai token tema. */}
                  <Bar
                    dataKey="pengeluaran"
                    name="Pengeluaran"
                    fill="#DC5252"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Bagian Bawah: Ringkasan Kantong & Alokasi serta Ringkasan Aktivitas Transaksi */}
        <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          {/* Kolom Kiri: Ringkasan Kantong & Alokasi */}
          <div className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-foreground">Ringkasan Kantong &amp; Alokasi</h3>
              <Link
                to="/pockets"
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
              >
                <span>Lihat Semua</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            {/* Kartu bar progres cakupan saldo yang sudah teralokasi secara keseluruhan. */}
            {!loading && dashboard.pockets.length > 0 && (
              <div className="mb-4 rounded-xl border border-border bg-surface-secondary/50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-foreground">
                    Dana Teralokasi ({dashboard.allocatedPocketCount} dari {dashboard.pockets.length}{' '}
                    kantong)
                  </span>
                  <span className="tabular-nums font-bold text-accent">
                    {formatPercentage(allocationBarWidth)}
                  </span>
                </div>
                {/* Rel bar progres pembagian alokasi. */}
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border/60">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${allocationBarWidth}%` }}
                  />
                </div>
                {/* Nominal dana yang sudah teralokasi dibandingkan total saldo. */}
                <p className="mt-2 tabular-nums text-[11px] text-muted">
                  {renderMoney(dashboard.allocatedBalanceTotal)} dari{' '}
                  {renderMoney(dashboard.totalBalance)} telah dibagi ke pos alokasi.
                </p>
              </div>
            )}

            {/* Daftar maksimal 5 kantong aktif yang dapat diklik menuju halaman rinciannya. */}
            {loading ? (
              <p className="py-6 text-sm text-muted">Memuat daftar kantong...</p>
            ) : dashboard.pockets.length === 0 ? (
              <p className="py-6 text-sm text-muted">Belum ada kantong aktif.</p>
            ) : (
              <div className="divide-y divide-border">
                {dashboard.pockets.slice(0, 5).map((pocket) => {
                  // Menentukan komponen ikon Lucide berdasarkan nama ikon kantong.
                  const PocketIcon = getPocketIcon(pocket.icon);
                  // Menghitung jumlah pos alokasi di dalam kantong tersebut.
                  const allocCount = pocket.allocations?.length || 0;
                  return (
                    <Link
                      key={pocket.id}
                      to={`/pockets/${pocket.id}`}
                      className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-surface-secondary/50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {/* Ikon kantong di dalam kotak berwarna pilihan pengguna. */}
                        <span
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                          style={{ backgroundColor: pocket.color || '#142B4A' }}
                        >
                          <PocketIcon size={16} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {pocket.name}
                          </p>
                          <p className="text-xs text-muted">
                            {pocket.has_allocation
                              ? `${allocCount} pos alokasi`
                              : 'Tanpa alokasi'}
                          </p>
                        </div>
                      </div>

                      {/* Saldo saat ini dari kantong tersebut. */}
                      <p className="shrink-0 tabular-nums text-sm font-bold text-foreground">
                        {renderMoney(pocket.current_balance)}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Kolom Kanan: Ringkasan Aktivitas Transaksi */}
          <div className="flex flex-col justify-between p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              {/* Ikon denyut aktivitas berwarna aksen biru lembut. */}
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-soft text-accent">
                <Activity size={18} />
              </span>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-foreground">Aktivitas Transaksi</h3>
                <p className="tabular-nums text-xl font-bold text-foreground">
                  {loading ? '—' : `${dashboard.transactionCount} Transaksi`}
                </p>
                {/* Menampilkan judul dan tanggal transaksi terakhir pada periode aktif. */}
                <p className="text-xs leading-relaxed text-muted">
                  {dashboard.latestTransaction
                    ? `Aktivitas terakhir: "${dashboard.latestTransaction.title}" (${formatDate(
                        dashboard.latestTransaction.transaction_date,
                        profile?.date_format || 'DD/MM/YYYY'
                      )}).`
                    : `Belum ada transaksi tercatat pada periode ${dashboard.periodLabel || 'ini'}.`}
                </p>
              </div>
            </div>

            {/* Tombol navigasi cepat ke halaman daftar transaksi penuh. */}
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Button
                variant="secondary"
                className="w-full rounded-xl font-semibold"
                onPress={() => navigate('/transactions')}
              >
                <span>Lihat Semua Transaksi</span>
                <ArrowRight size={15} />
              </Button>
              <Button
                variant="ghost"
                className="w-full rounded-xl border border-border font-semibold sm:w-auto"
                onPress={() => navigate('/goals')}
              >
                <span>Lihat Target Tabungan</span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Modal Tambah Transaksi Cepat yang terhubung langsung ke Hero Navy. */}
      <TransactionFormModal
        isOpen={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        userId={user?.id}
        initialType={txInitialType}
        onSaved={(createdTx) => {
          // Muat ulang angka Beranda agar saldo, KPI, grafik, dan alokasi langsung terbarui.
          loadDashboard();
          if (createdTx?.id) {
            tour?.notifyPracticeTxCreated(createdTx);
          }
        }}
      />
    </div>
  );
}
