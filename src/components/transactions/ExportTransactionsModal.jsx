// Mengimpor hook React useMemo untuk meng-cache hasil filter dan useState untuk menyimpan input pengguna.
import { useMemo, useState } from 'react';
// Mengimpor komponen tombol dan jendela dialog (modal) dari pustaka HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon unduh (panah ke bawah) dari pustaka lucide-react.
import { Download } from 'lucide-react';
// Mengimpor fungsi pembantu untuk mengubah daftar transaksi menjadi file CSV atau Excel.
import { exportTransactionsToFile } from '../../services/transactionService';
// Mengimpor komponen dropdown membulat seragam FinTrack berbasis HeroUI v3.
import FinSelect from '../ui/FinSelect';
// Mengimpor kelas CSS standar kolom input agar tampilan form seragam dengan modal transaksi.
import { TX_INPUT_CLASS } from './TransactionFormModal';
// Mengimpor hook notifikasi toast global.
import { useFeedback } from '../../context/FeedbackContext';

// Modal Ekspor Transaksi ke format CSV atau Excel (.xlsx) dengan filter opsional.
export default function ExportTransactionsModal({
  // Menentukan apakah modal sedang terbuka (true) atau tertutup (false).
  isOpen,
  // Fungsi callback untuk menutup modal.
  onClose,
  // Daftar seluruh transaksi yang tersedia untuk disaring lalu diekspor.
  transactions,
  // Daftar kantong milik pengguna untuk mengisi pilihan filter kantong.
  pockets,
  // Daftar kategori milik pengguna untuk mengisi pilihan filter kategori.
  categories,
  // Preferensi format tanggal tampilan, default DD/MM/YYYY bila tidak dikirim.
  dateFormat = 'DD/MM/YYYY',
}) {
  // Mengambil helper toast global untuk notifikasi ekspor berhasil.
  const { showFeedback } = useFeedback();
  // State filter tanggal mulai (kosong berarti tanpa batas awal).
  const [startDate, setStartDate] = useState('');
  // State filter tanggal selesai (kosong berarti tanpa batas akhir).
  const [endDate, setEndDate] = useState('');
  // State filter jenis transaksi ('all', 'income', 'expense', atau 'transfer').
  const [txType, setTxType] = useState('all');
  // State filter id kantong ('all' berarti semua kantong ikut diekspor).
  const [pocketId, setPocketId] = useState('all');
  // State filter id kategori ('all' berarti semua kategori ikut diekspor).
  const [categoryId, setCategoryId] = useState('all');
  // State format file ekspor ('xlsx' untuk Excel atau 'csv' untuk teks dipisah koma).
  const [format, setFormat] = useState('xlsx');

  // Menghitung ulang daftar transaksi yang cocok hanya saat data atau filter berubah.
  const matchedTransactions = useMemo(() => {
    // Pastikan transactions selalu berbentuk array agar .filter tidak error bila bernilai null/undefined.
    return (transactions || []).filter((tx) => {
      // Abaikan transaksi yang tanggalnya lebih awal dari filter tanggal mulai.
      if (startDate && tx.transaction_date < startDate) return false;
      // Abaikan transaksi yang tanggalnya melewati filter tanggal selesai.
      if (endDate && tx.transaction_date > endDate) return false;
      // Abaikan transaksi jika jenisnya tidak sesuai pilihan (kecuali 'all').
      if (txType !== 'all' && tx.type !== txType) return false;
      // Untuk pindah saldo, cek baik kantong asal maupun kantong tujuan agar keduanya ikut terjaring.
      if (pocketId !== 'all' && tx.pocket_id !== pocketId && tx.to_pocket_id !== pocketId) {
        // Tidak cocok dengan kantong yang dipilih sehingga dikeluarkan dari hasil.
        return false;
      }
      // Abaikan transaksi jika kategorinya berbeda dari kategori yang dipilih.
      if (categoryId !== 'all' && tx.category_id !== categoryId) return false;
      // Lolos semua filter aktif sehingga transaksi dimasukkan ke file ekspor.
      return true;
    });
  }, [transactions, startDate, endDate, txType, pocketId, categoryId]);

  // Menjalankan proses pembuatan serta pengunduhan file lalu menutup modal.
  const handleExport = () => {
    // Memanggil helper ekspor dengan daftar transaksi terfilter, format pilihan, dan format tanggal.
    exportTransactionsToFile(matchedTransactions, format, dateFormat);
    // Tampilkan toast sukses setelah file CSV atau Excel dibuat.
    showFeedback({
      title: format === 'csv' ? 'Berhasil mengekspor CSV' : 'Berhasil mengekspor Excel',
      description: `${matchedTransactions.length} transaksi telah diunduh.`,
      variant: 'success',
    });
    // Menutup modal setelah pengunduhan dipicu.
    onClose();
  };

  // Merender struktur modal menggunakan komponen majemuk HeroUI v3.
  return (
    // Latar belakang gelap (backdrop) yang bisa diklik untuk menutup modal.
    <Modal.Backdrop
      isOpen={Boolean(isOpen)}
      // Jika pengguna menutup modal lewat tombol silang, klik luar, atau tombol Escape.
      onOpenChange={(open) => {
        // Jalankan callback onClose saat status berubah menjadi tertutup.
        if (!open) onClose();
      }}
    >
      {/* Wadah modal dengan perilaku scroll di dalam badan modal saat layar kecil. */}
      <Modal.Container scroll="inside">
        {/* Kotak dialog utama dengan lebar maksimum ukuran lg pada layar sm ke atas. */}
        <Modal.Dialog className="sm:max-w-lg">
          {/* Tombol silang (X) bawaan untuk menutup modal. */}
          <Modal.CloseTrigger />

          {/* Bagian kepala modal berisi judul dan keterangan singkat. */}
          <Modal.Header>
            {/* Susunan vertikal judul dan subjudul modal. */}
            <div className="space-y-1">
              {/* Judul utama dialog ekspor. */}
              <Modal.Heading>Ekspor Data Transaksi</Modal.Heading>
              {/* Penjelasan fungsi modal bagi pengguna. */}
              <p className="text-xs text-muted">
                Pilih filter dan format file untuk mengunduh riwayat transaksi Anda.
              </p>
            </div>
          </Modal.Header>

          {/* Bagian isi modal berisi seluruh pilihan filter ekspor. */}
          <Modal.Body>
            {/* Wadah vertikal semua kelompok filter dengan jarak seragam. */}
            <div className="space-y-4">
              {/* Filter Rentang Tanggal (2 kolom di layar sm ke atas). */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Kolom input tanggal awal. */}
                <div className="space-y-1">
                  {/* Label yang terhubung ke input tanggal mulai. */}
                  <label htmlFor="exp-start" className="text-xs font-semibold text-foreground">
                    Dari Tanggal
                  </label>
                  {/* Pemilih tanggal awal menggunakan input date bawaan browser. */}
                  <input
                    id="exp-start"
                    type="date"
                    value={startDate}
                    // Simpan tanggal awal baru setiap kali pengguna mengubah nilainya.
                    onChange={(e) => setStartDate(e.target.value)}
                    className={TX_INPUT_CLASS}
                  />
                </div>
                {/* Kolom input tanggal akhir. */}
                <div className="space-y-1">
                  {/* Label yang terhubung ke input tanggal selesai. */}
                  <label htmlFor="exp-end" className="text-xs font-semibold text-foreground">
                    Sampai Tanggal
                  </label>
                  {/* Pemilih tanggal akhir menggunakan input date bawaan browser. */}
                  <input
                    id="exp-end"
                    type="date"
                    value={endDate}
                    // Simpan tanggal akhir baru setiap kali pengguna mengubah nilainya.
                    onChange={(e) => setEndDate(e.target.value)}
                    className={TX_INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Filter Jenis & Kantong (2 kolom sejajar di layar sm ke atas). */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Kolom dropdown filter jenis transaksi. */}
                <div className="space-y-1">
                  {/* Label dropdown jenis transaksi. */}
                  <label htmlFor="exp-type" className="text-xs font-semibold text-foreground">
                    Jenis Transaksi
                  </label>
                  {/* Pilihan jenis transaksi dengan panel popover membulat. */}
                  <FinSelect
                    id="exp-type"
                    value={txType}
                    // Perbarui state txType sesuai pilihan pengguna.
                    onChange={setTxType}
                    ariaLabel="Jenis transaksi ekspor"
                    // Daftar opsi jenis transaksi untuk file ekspor.
                    options={[
                      // Opsi mencakup seluruh jenis transaksi.
                      { value: 'all', label: 'Semua Jenis' },
                      // Opsi khusus transaksi pemasukan.
                      { value: 'income', label: 'Pemasukan', colorDot: '#16A36A' },
                      // Opsi khusus transaksi pengeluaran.
                      { value: 'expense', label: 'Pengeluaran', colorDot: '#DC5252' },
                      // Opsi khusus transaksi pindah saldo antar kantong.
                      { value: 'transfer', label: 'Pindah Saldo', colorDot: '#2563EB' },
                    ]}
                  />
                </div>

                {/* Kolom dropdown filter kantong. */}
                <div className="space-y-1">
                  {/* Label dropdown kantong. */}
                  <label htmlFor="exp-pocket" className="text-xs font-semibold text-foreground">
                    Kantong
                  </label>
                  {/* Pilihan kantong dengan panel popover membulat. */}
                  <FinSelect
                    id="exp-pocket"
                    value={pocketId}
                    // Perbarui state pocketId saat pengguna memilih kantong.
                    onChange={setPocketId}
                    ariaLabel="Kantong ekspor"
                    // Opsi default mencakup seluruh kantong diikuti daftar kantong.
                    options={[
                      // Opsi mencakup semua kantong.
                      { value: 'all', label: 'Semua Kantong' },
                      // Daftar kantong milik pengguna beserta titik warnanya.
                      ...(pockets || []).map((p) => ({
                        // ID kantong.
                        value: p.id,
                        // Nama kantong.
                        label: p.name,
                        // Warna identitas kantong.
                        colorDot: p.color || '#142B4A',
                      })),
                    ]}
                  />
                </div>
              </div>

              {/* Filter Kategori (lebar penuh). */}
              <div className="space-y-1">
                {/* Label dropdown kategori. */}
                <label htmlFor="exp-cat" className="text-xs font-semibold text-foreground">
                  Kategori
                </label>
                {/* Pilihan kategori dengan panel popover membulat. */}
                <FinSelect
                  id="exp-cat"
                  value={categoryId}
                  // Perbarui state categoryId saat pengguna memilih kategori.
                  onChange={setCategoryId}
                  ariaLabel="Kategori ekspor"
                  // Opsi default mencakup seluruh kategori diikuti daftar kategori.
                  options={[
                    // Opsi mencakup semua kategori.
                    { value: 'all', label: 'Semua Kategori' },
                    // Daftar kategori milik pengguna beserta titik warnanya.
                    ...(categories || []).map((c) => ({
                      // ID kategori.
                      value: c.id,
                      // Nama kategori.
                      label: c.name,
                      // Warna identitas kategori.
                      colorDot: c.color || '#64748B',
                    })),
                  ]}
                />
              </div>

              {/* Pilihan Format CSV / Excel. */}
              <div className="space-y-1.5">
                {/* Judul kelompok tombol pemilih format file. */}
                <p className="text-xs font-semibold text-foreground">Format File</p>
                {/* Dua tombol berdampingan untuk memilih Excel atau CSV. */}
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Tombol memilih format Microsoft Excel (.xlsx). */}
                  <button
                    type="button"
                    // Mengubah state format menjadi 'xlsx'.
                    onClick={() => setFormat('xlsx')}
                    className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                      format === 'xlsx'
                        ? 'border-accent bg-info-soft text-accent'
                        : 'border-border bg-surface text-muted hover:text-foreground'
                    }`}
                  >
                    Excel (.xlsx)
                  </button>
                  {/* Tombol memilih format CSV (.csv). */}
                  <button
                    type="button"
                    // Mengubah state format menjadi 'csv'.
                    onClick={() => setFormat('csv')}
                    className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                      format === 'csv'
                        ? 'border-accent bg-info-soft text-accent'
                        : 'border-border bg-surface text-muted hover:text-foreground'
                    }`}
                  >
                    CSV (.csv)
                  </button>
                </div>
              </div>

              {/* Ringkasan jumlah baris transaksi yang akan diekspor sesuai filter aktif. */}
              <p className="rounded-xl bg-surface-secondary px-3.5 py-2.5 text-xs text-muted">
                Ditemukan <strong className="text-foreground">{matchedTransactions.length}</strong>{' '}
                transaksi yang sesuai filter untuk diekspor.
              </p>
            </div>
          </Modal.Body>

          {/* Bagian kaki modal berisi tombol Batal dan Ekspor. */}
          <Modal.Footer>
            {/* Wadah dua tombol dengan lebar seimbang. */}
            <div className="flex w-full gap-2.5">
              {/* Tombol sekunder untuk membatalkan dan menutup modal. */}
              <Button variant="secondary" className="flex-1 rounded-xl font-medium" onPress={onClose}>
                Batal
              </Button>
              {/* Tombol utama untuk memulai unduhan file (nonaktif jika 0 data cocok). */}
              <Button
                variant="primary"
                className="flex-1 rounded-xl font-semibold"
                isDisabled={matchedTransactions.length === 0}
                onPress={handleExport}
              >
                {/* Ikon unduh di sebelah teks tombol. */}
                <Download size={15} />
                {/* Teks aksi utama tombol. */}
                <span>Ekspor Sekarang</span>
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
