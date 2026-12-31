// Mengimpor hook React untuk fungsi memo (useCallback), efek (useEffect), perhitungan cache (useMemo), dan state (useState).
import { useCallback, useEffect, useMemo, useState } from 'react';
// Mengimpor komponen tautan navigasi dari react-router-dom.
import { Link } from 'react-router-dom';
// Mengimpor komponen tombol dari pustaka HeroUI v3.
import { Button } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka yang dipakai di halaman Transaksi.
import {
  // Ikon tanda seru untuk kotak peringatan error.
  AlertCircle,
  // Ikon panah kiri-kanan untuk pindah saldo.
  ArrowLeftRight,
  // Ikon unduh untuk tombol ekspor.
  Download,
  // Ikon panah putar balik untuk tombol atur ulang filter.
  RotateCcw,
  // Ikon kaca pembesar untuk kolom pencarian.
  Search,
  // Ikon penggeser untuk tombol filter lanjutan.
  SlidersHorizontal,
  // Ikon grafik turun untuk pengeluaran.
  TrendingDown,
  // Ikon grafik naik untuk pemasukan.
  TrendingUp,
} from 'lucide-react';
// Mengimpor modal ekspor data transaksi ke CSV / Excel.
import ExportTransactionsModal from '../../components/transactions/ExportTransactionsModal';
// Mengimpor modal tambah transaksi beserta kelas CSS standar input.
import TransactionFormModal, {
  // Kelas CSS standar kolom input agar tampilan filter seragam.
  TX_INPUT_CLASS,
} from '../../components/transactions/TransactionFormModal';
// Mengimpor komponen dropdown membulat seragam FinTrack berbasis HeroUI v3.
import FinSelect from '../../components/ui/FinSelect';
// Mengimpor helper ikon kategori dan penerjemah pesan error database.
import { getCategoryIcon, translatePocketError } from '../../constants/pocketOptions';
// Mengimpor hook autentikasi untuk mengambil ID user dan preferensi format tanggal.
import { useAuth } from '../../context/AuthContext';
// Mengimpor fungsi pengambil data transaksi dan helper label ringkasan.
import {
  // Mengambil daftar kantong, pos alokasi, dan kategori untuk filter & modal.
  fetchTransactionFormContext,
  // Mengambil seluruh riwayat transaksi pengguna.
  fetchTransactions,
  // Membuat ringkasan teks pembagian pos alokasi.
  formatSplitSummary,
  // Mengubah kode jenis transaksi menjadi teks Bahasa Indonesia.
  getTransactionTypeLabel,
} from '../../services/transactionService';
// Mengimpor helper format rupiah, tanggal, nominal bertanda (+ / -), dan parser angka.
import {
  // Mengubah angka menjadi format Rupiah penuh (mis. Rp 100.000).
  formatCurrency,
  // Mengubah tanggal ISO menjadi format preferensi pengguna.
  formatDate,
  // Mengubah nominal menjadi bertanda + atau - sesuai jenis transaksi.
  formatSignedCurrency,
  // Mengubah teks digit nominal menjadi angka murni.
  parseCurrencyInput,
} from '../../utils/formatters';

// Halaman utama daftar Transaksi (/transactions) lengkap dengan pencarian, filter, dan ekspor.
export default function TransactionsPage() {
  // Mengambil informasi pengguna yang sedang masuk dan preferensi profilnya.
  const { user, profile } = useAuth();
  // Format tanggal mengikuti profil pengguna atau default DD/MM/YYYY.
  const dateFormat = profile?.date_format || 'DD/MM/YYYY';

  // State untuk menyimpan seluruh daftar transaksi dari database.
  const [transactions, setTransactions] = useState([]);
  // State daftar kantong aktif untuk dropdown filter dan modal ekspor.
  const [pockets, setPockets] = useState([]);
  // State daftar kategori untuk dropdown filter dan modal ekspor.
  const [categories, setCategories] = useState([]);
  // State penanda data masih dalam proses pengambilan.
  const [loading, setLoading] = useState(true);
  // State teks pesan error bila pengambilan data gagal.
  const [errorMessage, setErrorMessage] = useState('');

  // State teks kata kunci pencarian bebas.
  const [searchQuery, setSearchQuery] = useState('');
  // State filter jenis transaksi ('all', 'income', 'expense', 'transfer').
  const [typeFilter, setTypeFilter] = useState('all');
  // State filter id kantong ('all' atau id tertentu).
  const [pocketFilter, setPocketFilter] = useState('all');
  // State filter id pos alokasi ('all' atau id tertentu).
  const [allocationFilter, setAllocationFilter] = useState('all');
  // State filter id kategori ('all' atau id tertentu).
  const [categoryFilter, setCategoryFilter] = useState('all');
  // State filter batas tanggal awal.
  const [startDate, setStartDate] = useState('');
  // State filter batas tanggal akhir.
  const [endDate, setEndDate] = useState('');
  // State filter nominal minimum dalam bentuk string digit.
  const [minAmount, setMinAmount] = useState('');
  // State filter nominal maksimum dalam bentuk string digit.
  const [maxAmount, setMaxAmount] = useState('');
  // State buka/tutup panel filter lanjutan.
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // State status buka/tutup serta jenis awal modal tambah transaksi.
  const [txModalState, setTxModalState] = useState({ open: false, type: 'expense' });
  // State status buka/tutup modal ekspor transaksi.
  const [exportOpen, setExportOpen] = useState(false);

  // Memuat seluruh transaksi dan data filter secara paralel dari Supabase.
  const loadData = useCallback(async () => {
    // Jangan menjalankan query jika user belum terautentikasi.
    if (!user?.id) return;
    // Aktifkan indikator loading.
    setLoading(true);
    // Bersihkan pesan error lama sebelum mengambil ulang data.
    setErrorMessage('');
    // Jalankan permintaan data di dalam try/catch.
    try {
      // Ambil daftar transaksi serta kantong/kategori secara bersamaan agar cepat.
      const [txList, ctx] = await Promise.all([
        // Ambil seluruh transaksi milik user.
        fetchTransactions(user.id),
        // Ambil daftar kantong aktif, pos alokasi, dan kategori.
        fetchTransactionFormContext(user.id),
      ]);
      // Simpan daftar transaksi ke state.
      setTransactions(txList);
      // Simpan daftar kantong ke state.
      setPockets(ctx.pockets);
      // Simpan daftar kategori ke state.
      setCategories(ctx.categories);
    } catch (err) {
      // Terjemahkan pesan error teknis ke Bahasa Indonesia.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan indikator loading setelah proses selesai.
      setLoading(false);
    }
  }, [user?.id]);

  // Menjalankan pemuatan awal ketika halaman pertama kali dibuka.
  useEffect(() => {
    // Panggil fungsi pengambil data utama.
    loadData();
  }, [loadData]);

  // Menyusun daftar seluruh pos alokasi dari semua kantong untuk dropdown filter alokasi.
  const allocationOptions = useMemo(() => {
    // Penampung sementara opsi alokasi gabungan.
    const list = [];
    // Telusuri setiap kantong.
    for (const pocket of pockets) {
      // Masukkan setiap pos alokasi milik kantong ini beserta nama kantongnya.
      for (const alloc of pocket.allocations || []) {
        // Tambah item opsi dropdown alokasi.
        list.push({ id: alloc.id, name: alloc.name, pocketName: pocket.name });
      }
    }
    // Kembalikan array datar seluruh opsi alokasi.
    return list;
  }, [pockets]);

  // Menerapkan seluruh filter aktif terhadap daftar transaksi (di-cache dengan useMemo).
  const filteredTransactions = useMemo(() => {
    // Rapikan kata kunci pencarian ke huruf kecil agar pencarian tidak peka huruf besar/kecil.
    const q = searchQuery.trim().toLowerCase();
    // Ubah teks batas nominal minimum menjadi angka atau null bila dikosongkan.
    const min = minAmount ? parseCurrencyInput(minAmount) : null;
    // Ubah teks batas nominal maksimum menjadi angka atau null bila dikosongkan.
    const max = maxAmount ? parseCurrencyInput(maxAmount) : null;

    // Saring transaksi satu per satu berdasarkan semua filter aktif.
    return transactions.filter((tx) => {
      // Cek kecocokan kata kunci hanya bila pengguna mengisi kolom pencarian.
      if (q) {
        // Gabungkan beberapa teks penting transaksi untuk diperiksa sekaligus.
        const hay = [
          // Nama atau deskripsi transaksi.
          tx.title,
          // Catatan tambahan transaksi (kosong bila null).
          tx.notes || '',
          // Nama kategori transaksi (kosong untuk transfer).
          tx.category?.name || '',
          // Nama kantong utama atau kantong asal.
          tx.pocket?.name || '',
          // Nama kantong tujuan (khusus transfer).
          tx.toPocket?.name || '',
        ]
          // Satukan elemen array menjadi satu string dipisah spasi.
          .join(' ')
          // Ubah ke huruf kecil agar pencocokan konsisten.
          .toLowerCase();
        // Keluarkan transaksi bila teks gabungan tidak memuat kata kunci.
        if (!hay.includes(q)) return false;
      }

      // Cek filter jenis transaksi.
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      // Cek filter kantong (mencakup kantong asal maupun tujuan pada pindah saldo).
      if (pocketFilter !== 'all' && tx.pocket_id !== pocketFilter && tx.to_pocket_id !== pocketFilter) {
        // Tidak sesuai kantong terpilih sehingga dilewati.
        return false;
      }
      // Cek filter pos alokasi pada split sumber maupun tujuan.
      if (allocationFilter !== 'all') {
        // Gabungkan array alokasi sumber dan tujuan menjadi satu.
        const allSplits = [...tx.sourceSplits, ...tx.destinationSplits];
        // Lolos hanya bila minimal satu split memakai pos alokasi yang difilter.
        if (!allSplits.some((s) => s.allocation_id === allocationFilter)) return false;
      }
      // Cek filter kategori transaksi.
      if (categoryFilter !== 'all' && tx.category_id !== categoryFilter) return false;
      // Abaikan transaksi yang terjadi sebelum tanggal mulai.
      if (startDate && tx.transaction_date < startDate) return false;
      // Abaikan transaksi yang terjadi sesudah tanggal selesai.
      if (endDate && tx.transaction_date > endDate) return false;
      // Abaikan transaksi dengan nominal lebih kecil dari batas minimum.
      if (min !== null && tx.amount < min) return false;
      // Abaikan transaksi dengan nominal lebih besar dari batas maksimum.
      if (max !== null && tx.amount > max) return false;
      // Lolos semua pemeriksaan filter aktif.
      return true;
    });
  }, [
    // Daftar transaksi mentah dari server.
    transactions,
    // Kata kunci pencarian.
    searchQuery,
    // Pilihan filter jenis.
    typeFilter,
    // Pilihan filter kantong.
    pocketFilter,
    // Pilihan filter alokasi.
    allocationFilter,
    // Pilihan filter kategori.
    categoryFilter,
    // Tanggal awal filter.
    startDate,
    // Tanggal akhir filter.
    endDate,
    // Nominal minimum filter.
    minAmount,
    // Nominal maksimum filter.
    maxAmount,
  ]);

  // Menghitung ringkasan angka mengikuti hasil filter aktif (pindah saldo dikecualikan).
  const summary = useMemo(() => {
    // Nilai awal akumulasi total pemasukan.
    let totalIncome = 0;
    // Nilai awal akumulasi total pengeluaran.
    let totalExpense = 0;
    // Jumlahkan nominal tiap transaksi sesuai jenisnya.
    for (const tx of filteredTransactions) {
      // Tambahkan ke total pemasukan bila jenisnya income.
      if (tx.type === 'income') totalIncome += tx.amount;
      // Tambahkan ke total pengeluaran bila jenisnya expense.
      if (tx.type === 'expense') totalExpense += tx.amount;
    }
    // Kembalikan total pemasukan, total pengeluaran, dan jumlah baris.
    return {
      // Total uang masuk dari data terfilter.
      totalIncome,
      // Total uang keluar dari data terfilter.
      totalExpense,
      // Banyaknya baris transaksi yang lolos filter.
      count: filteredTransactions.length,
    };
  }, [filteredTransactions]);

  // Mengembalikan seluruh state filter ke kondisi kosong/default.
  const resetFilters = () => {
    // Kosongkan teks pencarian.
    setSearchQuery('');
    // Kembalikan jenis transaksi ke semua.
    setTypeFilter('all');
    // Kembalikan pilihan kantong ke semua.
    setPocketFilter('all');
    // Kembalikan pilihan pos alokasi ke semua.
    setAllocationFilter('all');
    // Kembalikan pilihan kategori ke semua.
    setCategoryFilter('all');
    // Hapus batas tanggal awal.
    setStartDate('');
    // Hapus batas tanggal akhir.
    setEndDate('');
    // Hapus batas nominal minimum.
    setMinAmount('');
    // Hapus batas nominal maksimum.
    setMaxAmount('');
  };

  // Merender seluruh isi halaman Transaksi.
  return (
    // Wadah vertikal utama dengan jarak seragam antar bagian.
    <div className="space-y-6">
      {/* Header Utama Halaman Transaksi dengan latar navy khas FinTrack. */}
      <section className="ft-navy-vault rounded-2xl p-6 sm:p-8">
        {/* Susunan judul di kiri dan tombol aksi cepat di kanan. */}
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          {/* Blok judul dan deskripsi halaman. */}
          <div className="space-y-1.5">
            {/* Label kecil penanda bagian. */}
            <p className="text-xs font-medium text-white/70">Riwayat Keuangan</p>
            {/* Judul utama halaman. */}
            <h1 className="text-2xl font-bold text-white sm:text-3xl">Transaksi</h1>
            {/* Keterangan singkat fungsi halaman. */}
            <p className="text-xs text-white/75">
              Catat pemasukan, pengeluaran, dan pindah saldo antar kantong secara terstruktur.
            </p>
          </div>

          {/* Kumpulan tombol aksi cepat: tambah pemasukan, pengeluaran, pindah saldo, dan ekspor. */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Tombol membuka modal dengan tab awal Pemasukan. */}
            <Button
              variant="primary"
              className="rounded-full px-4 font-semibold"
              // Buka modal tambah transaksi pada tab income.
              onPress={() => setTxModalState({ open: true, type: 'income' })}
            >
              {/* Ikon grafik naik. */}
              <TrendingUp size={15} />
              {/* Label tombol pemasukan. */}
              <span>Pemasukan</span>
            </Button>

            {/* Tombol membuka modal dengan tab awal Pengeluaran. */}
            <Button
              variant="danger"
              className="rounded-full px-4 font-semibold"
              // Buka modal tambah transaksi pada tab expense.
              onPress={() => setTxModalState({ open: true, type: 'expense' })}
            >
              {/* Ikon grafik turun. */}
              <TrendingDown size={15} />
              {/* Label tombol pengeluaran. */}
              <span>Pengeluaran</span>
            </Button>

            {/* Tombol membuka modal dengan tab awal Pindah Saldo. */}
            <Button
              variant="ghost"
              className="rounded-full border border-white/20 bg-white/10 px-4 font-semibold text-white hover:bg-white/15"
              // Buka modal tambah transaksi pada tab transfer.
              onPress={() => setTxModalState({ open: true, type: 'transfer' })}
            >
              {/* Ikon panah dua arah. */}
              <ArrowLeftRight size={15} />
              {/* Label tombol pindah saldo. */}
              <span>Pindah Saldo</span>
            </Button>

            {/* Tombol membuka modal ekspor data ke Excel atau CSV. */}
            <Button
              variant="ghost"
              className="rounded-full border border-white/20 bg-white/10 px-4 font-semibold text-white hover:bg-white/15"
              // Ubah state exportOpen menjadi true.
              onPress={() => setExportOpen(true)}
            >
              {/* Ikon unduh file. */}
              <Download size={15} />
              {/* Label tombol ekspor. */}
              <span>Ekspor</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Kotak peringatan merah ditampilkan bila terjadi error pemuatan data. */}
      {errorMessage && (
        // Banner merah lembut berisi ikon dan pesan error.
        <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-4 py-3 text-sm text-expense-soft-text">
          {/* Ikon tanda seru penanda error. */}
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {/* Teks pesan error. */}
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Kartu buku besar menyatu: ringkasan KPI, bilah pencarian/filter, dan daftar transaksi. */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Strip Ringkasan 3 Kolom yang mengikuti hasil filter aktif. */}
        <div className="grid grid-cols-1 divide-y divide-border border-b border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {/* Kolom total pemasukan. */}
          <div className="px-5 py-4 sm:px-6">
            {/* Label metrik pemasukan. */}
            <p className="text-xs font-medium text-muted">Total Pemasukan</p>
            {/* Nominal total pemasukan berwarna hijau dengan digit tabular. */}
            <p className="mt-1 tabular-nums text-xl font-bold text-income">
              {formatCurrency(summary.totalIncome)}
            </p>
          </div>
          {/* Kolom total pengeluaran. */}
          <div className="px-5 py-4 sm:px-6">
            {/* Label metrik pengeluaran. */}
            <p className="text-xs font-medium text-muted">Total Pengeluaran</p>
            {/* Nominal total pengeluaran berwarna merah dengan digit tabular. */}
            <p className="mt-1 tabular-nums text-xl font-bold text-expense">
              {formatCurrency(summary.totalExpense)}
            </p>
          </div>
          {/* Kolom jumlah baris transaksi yang tampil. */}
          <div className="px-5 py-4 sm:px-6">
            {/* Label metrik jumlah transaksi. */}
            <p className="text-xs font-medium text-muted">Jumlah Transaksi</p>
            {/* Angka jumlah transaksi yang cocok dengan filter aktif. */}
            <p className="mt-1 tabular-nums text-xl font-bold text-foreground">
              {summary.count} Transaksi
            </p>
          </div>
        </div>

        {/* Baris Pencarian & Filter Utama. */}
        <div className="space-y-3 border-b border-border p-4 sm:p-5">
          {/* Kontrol filter baris pertama: cari, jenis, toggle filter lanjutan, dan reset. */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Kolom pencarian dengan ikon kaca pembesar di sisi kiri. */}
            <div className="relative min-w-[220px] flex-1">
              {/* Ikon kaca pembesar dekoratif di dalam kotak input. */}
              <Search
                size={16}
                className="pointer-events-none absolute inset-y-0 left-3 my-auto text-muted"
              />
              {/* Input kata kunci pencarian bebas. */}
              <input
                type="text"
                value={searchQuery}
                // Simpan kata kunci pencarian setiap kali pengguna mengetik.
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama transaksi, kategori, kantong..."
                className={`${TX_INPUT_CLASS} pl-9`}
              />
            </div>

            {/* Dropdown filter cepat jenis transaksi dengan panel membulat. */}
            <div className="w-full sm:w-[172px]">
              <FinSelect
                value={typeFilter}
                // Perbarui filter jenis saat pengguna memilih opsi.
                onChange={setTypeFilter}
                ariaLabel="Filter jenis transaksi"
                // Daftar opsi filter jenis transaksi.
                options={[
                  // Opsi menampilkan seluruh jenis transaksi.
                  { value: 'all', label: 'Semua Jenis' },
                  // Opsi khusus pemasukan.
                  { value: 'income', label: 'Pemasukan', colorDot: '#16A36A' },
                  // Opsi khusus pengeluaran.
                  { value: 'expense', label: 'Pengeluaran', colorDot: '#DC5252' },
                  // Opsi khusus pindah saldo.
                  { value: 'transfer', label: 'Pindah Saldo', colorDot: '#2563EB' },
                ]}
              />
            </div>

            {/* Tombol untuk menampilkan atau menyembunyikan panel filter lanjutan. */}
            <Button
              variant="secondary"
              size="sm"
              className="h-10 rounded-xl"
              // Balikkan nilai boolean showAdvancedFilters (buka ↔ tutup).
              onPress={() => setShowAdvancedFilters((prev) => !prev)}
            >
              {/* Ikon pengatur filter. */}
              <SlidersHorizontal size={14} />
              {/* Label tombol filter lanjutan. */}
              <span>Filter Lanjutan</span>
            </Button>

            {/* Tombol untuk mengosongkan seluruh filter kembali ke awal. */}
            <Button
              variant="ghost"
              size="sm"
              className="h-10 rounded-xl text-muted"
              // Panggil fungsi pembersih seluruh filter.
              onPress={resetFilters}
            >
              {/* Ikon putar balik. */}
              <RotateCcw size={14} />
              {/* Label tombol atur ulang. */}
              <span>Atur Ulang</span>
            </Button>
          </div>

          {/* Panel Filter Lanjutan (muncul hanya bila pengguna mengaktifkan tombol di atas). */}
          {showAdvancedFilters && (
            // Grid filter responsif 1, 2, hingga 4 kolom.
            <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2 lg:grid-cols-4">
              {/* Filter dropdown kantong dengan panel membulat. */}
              <FinSelect
                value={pocketFilter}
                // Simpan kantong pilihan filter.
                onChange={setPocketFilter}
                ariaLabel="Filter kantong"
                // Opsi default mencakup semua kantong diikuti daftar kantong milik pengguna.
                options={[
                  // Opsi menampilkan seluruh kantong.
                  { value: 'all', label: 'Semua Kantong' },
                  // Daftar seluruh kantong milik pengguna beserta titik warnanya.
                  ...pockets.map((p) => ({
                    // ID kantong sebagai nilai filter.
                    value: p.id,
                    // Nama kantong.
                    label: p.name,
                    // Warna identitas kantong.
                    colorDot: p.color || '#142B4A',
                  })),
                ]}
              />

              {/* Filter dropdown pos alokasi gabungan dengan panel membulat. */}
              <FinSelect
                value={allocationFilter}
                // Simpan pos alokasi pilihan filter.
                onChange={setAllocationFilter}
                ariaLabel="Filter alokasi"
                // Opsi default mencakup semua pos alokasi diikuti pos dari tiap kantong.
                options={[
                  // Opsi menampilkan seluruh pos alokasi.
                  { value: 'all', label: 'Semua Pos Alokasi' },
                  // Daftar seluruh pos alokasi dari seluruh kantong.
                  ...allocationOptions.map((a) => ({
                    // ID pos alokasi sebagai nilai filter.
                    value: a.id,
                    // Nama pos alokasi.
                    label: a.name,
                    // Nama kantong induk sebagai keterangan kecil.
                    description: a.pocketName,
                  })),
                ]}
              />

              {/* Filter dropdown kategori transaksi dengan panel membulat. */}
              <FinSelect
                value={categoryFilter}
                // Simpan kategori pilihan filter.
                onChange={setCategoryFilter}
                ariaLabel="Filter kategori"
                // Opsi default mencakup semua kategori diikuti daftar kategori pengguna.
                options={[
                  // Opsi menampilkan seluruh kategori.
                  { value: 'all', label: 'Semua Kategori' },
                  // Daftar seluruh kategori milik pengguna beserta titik warnanya.
                  ...categories.map((c) => ({
                    // ID kategori sebagai nilai filter.
                    value: c.id,
                    // Nama kategori.
                    label: c.name,
                    // Warna identitas kategori.
                    colorDot: c.color || '#64748B',
                  })),
                ]}
              />

              {/* Pasangan input tanggal mulai dan tanggal selesai (1 kolom di HP, 2 kolom di tablet+). */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {/* Input batas tanggal awal. */}
                <input
                  type="date"
                  value={startDate}
                  // Simpan batas tanggal awal baru.
                  onChange={(e) => setStartDate(e.target.value)}
                  aria-label="Tanggal mulai"
                  className={TX_INPUT_CLASS}
                />
                {/* Input batas tanggal akhir. */}
                <input
                  type="date"
                  value={endDate}
                  // Simpan batas tanggal akhir baru.
                  onChange={(e) => setEndDate(e.target.value)}
                  aria-label="Tanggal selesai"
                  className={TX_INPUT_CLASS}
                />
              </div>

              {/* Input nominal minimum (mendukung desimal maks 2 digit). */}
              <input
                type="text"
                inputMode="decimal"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                placeholder="Nominal minimum (Rp)"
                className={TX_INPUT_CLASS}
              />
              {/* Input nominal maksimum (mendukung desimal maks 2 digit). */}
              <input
                type="text"
                inputMode="decimal"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                placeholder="Nominal maksimum (Rp)"
                className={TX_INPUT_CLASS}
              />
            </div>
          )}
        </div>

        {/* Daftar Riwayat Transaksi dengan tiga kemungkinan kondisi: loading, kosong, atau berisi data. */}
        {loading ? (
          // Tampilan saat data transaksi masih diambil.
          <div className="py-16 text-center text-sm text-muted">Memuat riwayat transaksi...</div>
        ) : filteredTransactions.length === 0 ? (
          // Tampilan kosong saat tidak ada transaksi yang cocok.
          <div className="py-16 text-center">
            {/* Judul kondisi kosong. */}
            <p className="text-sm font-semibold text-foreground">
              Belum ada transaksi yang sesuai
            </p>
            {/* Petunjuk singkat untuk mulai mencatat transaksi. */}
            <p className="mt-1 text-xs text-muted">
              Catat pemasukan, pengeluaran, atau pindah saldo baru menggunakan tombol di atas.
            </p>
          </div>
        ) : (
          // Daftar baris transaksi dipisahkan garis tipis horizontal.
          <div className="divide-y divide-border">
            {/* Menampilkan satu baris tautan interaktif untuk setiap transaksi. */}
            {filteredTransactions.map((tx) => {
              // Penanda khusus transaksi pindah saldo antar kantong.
              const isTransfer = tx.type === 'transfer';
              // Pilih ikon panah pindah saldo atau ikon sesuai kategori transaksi.
              const Icon = isTransfer ? ArrowLeftRight : getCategoryIcon(tx.category?.icon);
              // Tentukan warna lencana jenis transaksi (hijau, merah, atau biru lembut).
              const badgeClass =
                tx.type === 'income'
                  // Warna hijau lembut untuk pemasukan.
                  ? 'bg-income-soft text-income-soft-text'
                  : tx.type === 'expense'
                    // Warna merah lembut untuk pengeluaran.
                    ? 'bg-expense-soft text-expense-soft-text'
                    // Warna biru lembut untuk pindah saldo.
                    : 'bg-info-soft text-info-soft-text';
              // Tentukan warna angka nominal (+ hijau, - merah, atau netral untuk transfer).
              const amountClass =
                tx.type === 'income'
                  // Angka pemasukan berwarna hijau.
                  ? 'text-income'
                  : tx.type === 'expense'
                    // Angka pengeluaran berwarna merah.
                    ? 'text-expense'
                    // Angka pindah saldo berwarna teks utama.
                    : 'text-foreground';

              return (
                // Klik baris untuk membuka halaman rincian transaksi.
                <Link
                  key={tx.id}
                  to={`/transactions/${tx.id}`}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-secondary/45 sm:px-6"
                >
                  {/* Sisi kiri baris: ikon berwarna dan detail ringkas transaksi. */}
                  <div className="flex min-w-0 items-center gap-3.5">
                    {/* Latar ikon memakai warna biru untuk transfer atau warna kustom kategori. */}
                    <span
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{
                        // Pilih warna latar sesuai jenis transaksi.
                        backgroundColor: isTransfer
                          ? '#2563EB'
                          : tx.category?.color || '#142B4A',
                      }}
                    >
                      {/* Ikon kategori atau pindah saldo. */}
                      <Icon size={17} />
                    </span>

                    {/* Kolom judul, tanggal, kantong, dan ringkasan alokasi. */}
                    <div className="min-w-0 space-y-0.5">
                      {/* Baris judul transaksi beserta lencana jenisnya. */}
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Judul transaksi dipotong titik-titik bila terlalu panjang. */}
                        <p className="truncate text-sm font-bold text-foreground">{tx.title}</p>
                        {/* Lencana kecil penanda jenis transaksi. */}
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}>
                          {getTransactionTypeLabel(tx.type)}
                        </span>
                      </div>

                      {/* Metadata tanggal serta nama kategori/kantong. */}
                      {(() => {
                        const isSamePocketTransfer = isTransfer && tx.pocket_id === tx.to_pocket_id;
                        const samePocketRoute =
                          isSamePocketTransfer &&
                          (tx.sourceSplits.length > 0 || tx.destinationSplits.length > 0)
                            ? `${tx.pocket?.name || '-'}: ${formatSplitSummary(
                                tx.sourceSplits
                              )} → ${formatSplitSummary(tx.destinationSplits)}`
                            : null;
                        return (
                          <>
                            <p className="text-xs text-muted">
                              {formatDate(tx.transaction_date, dateFormat)} ·{' '}
                              {isSamePocketTransfer
                                ? samePocketRoute || `${tx.pocket?.name || '-'} (Antar Alokasi)`
                                : isTransfer
                                  // Format khusus pindah saldo menampilkan panah asal → tujuan.
                                  ? `${tx.pocket?.name || '-'} → ${tx.toPocket?.name || '-'}`
                                  // Format pemasukan/pengeluaran menampilkan kategori dan kantong.
                                  : `${tx.category?.name || '-'} · ${tx.pocket?.name || '-'}`}
                            </p>

                            {/* Tampilkan ringkasan pembagian pos alokasi jika transaksi memakai split (hindari duplikasi untuk transfer sesama kantong). */}
                            {!samePocketRoute &&
                              (tx.sourceSplits.length > 0 || tx.destinationSplits.length > 0) && (
                                // Teks ringkasan kecil nama pos alokasi yang terlibat.
                                <p className="text-[11px] text-muted">
                                  {isTransfer
                                    // Untuk pindah saldo tampilkan alokasi asal → tujuan.
                                    ? `Alokasi: ${formatSplitSummary(tx.sourceSplits)} → ${formatSplitSummary(
                                        tx.destinationSplits
                                      )}`
                                    // Untuk pemasukan pakai alokasi tujuan, untuk pengeluaran pakai sumber.
                                    : `Alokasi: ${formatSplitSummary(
                                        tx.type === 'income' ? tx.destinationSplits : tx.sourceSplits
                                      )}`}
                                </p>
                              )}
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Sisi kanan baris: nominal rupiah bertanda (+ / -). */}
                  <p className={`shrink-0 tabular-nums text-sm font-bold ${amountClass}`}>
                    {formatSignedCurrency(tx.amount, tx.type)}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Tambah Transaksi yang memuat ulang daftar setelah transaksi berhasil disimpan. */}
      <TransactionFormModal
        // Status buka/tutup modal tambah transaksi.
        isOpen={txModalState.open}
        // Tutup modal tanpa mengubah pilihan jenis terakhir.
        onClose={() => setTxModalState((prev) => ({ ...prev, open: false }))}
        // ID pengguna aktif untuk penyimpanan transaksi.
        userId={user?.id}
        // Tab awal modal sesuai tombol yang ditekan pengguna.
        initialType={txModalState.type}
        // Muat ulang riwayat transaksi setelah simpan berhasil.
        onSaved={loadData}
      />

      {/* Modal Ekspor CSV / Excel dengan data transaksi, kantong, kategori, dan format tanggal. */}
      <ExportTransactionsModal
        // Status buka/tutup modal ekspor.
        isOpen={exportOpen}
        // Tutup modal ekspor.
        onClose={() => setExportOpen(false)}
        // Daftar seluruh transaksi untuk disaring di dalam modal ekspor.
        transactions={transactions}
        // Daftar kantong untuk dropdown filter ekspor.
        pockets={pockets}
        // Daftar kategori untuk dropdown filter ekspor.
        categories={categories}
        // Preferensi format tanggal untuk isi kolom tanggal di file ekspor.
        dateFormat={dateFormat}
      />
    </div>
  );
}
