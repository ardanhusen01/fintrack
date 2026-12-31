// Mengimpor hook React untuk fungsi memo (useCallback), efek samping (useEffect), dan state (useState).
import { useCallback, useEffect, useState } from 'react';
// Mengimpor tautan, navigasi terprogram, dan pembaca parameter URL dari react-router-dom.
import { Link, useNavigate, useParams } from 'react-router-dom';
// Mengimpor komponen tombol dari pustaka HeroUI v3.
import { Button } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import {
  // Ikon tanda seru untuk pesan error.
  AlertCircle,
  // Ikon panah kiri untuk tautan kembali.
  ArrowLeft,
  // Ikon panah kiri-kanan untuk transaksi pindah saldo.
  ArrowLeftRight,
  // Ikon pensil untuk tombol ubah transaksi.
  Pencil,
  // Ikon tempat sampah untuk tombol hapus transaksi.
  Trash2,
} from 'lucide-react';
// Mengimpor modal konfirmasi hapus seragam (Soft Delete 30 hari vs Hapus Permanen).
import DeleteConfirmModal from '../../components/ui/DeleteConfirmModal';
// Mengimpor helper ikon kategori dan penerjemah pesan error database ke Bahasa Indonesia.
import { getCategoryIcon, translatePocketError } from '../../constants/pocketOptions';
// Mengimpor hook autentikasi untuk mengambil data user login dan profilnya.
import { useAuth } from '../../context/AuthContext';
// Mengimpor hook notifikasi toast global & panduan interaktif opsional.
import { useFeedback } from '../../context/FeedbackContext';
import { useTourOptional } from '../../context/TourContext';
// Mengimpor fungsi database untuk menghapus, memuat detail, dan memberi label jenis transaksi.
import {
  deleteTransaction,
  fetchTransactionById,
  getTransactionTypeLabel,
} from '../../services/transactionService';
// Mengimpor helper soft delete dan restore (Undo) transaksi.
import { restoreTransaction, softDeleteTransaction } from '../../services/trashService';
// Mengimpor fungsi pemformat nominal rupiah, tanggal, dan nominal bertanda (+ / -).
import {
  formatCurrency,
  formatDate,
  formatSignedCurrency,
} from '../../utils/formatters';

// Halaman rincian 1 Transaksi (/transactions/:id).
export default function TransactionDetailPage() {
  // Mengambil parameter :id dari URL sebagai id transaksi yang sedang dibuka.
  const { id: transactionId } = useParams();
  // Hook untuk memindahkan pengguna ke halaman lain lewat kode JavaScript.
  const navigate = useNavigate();
  // Mengambil user yang sedang login dan profil preferensi pengguna.
  const { user, profile } = useAuth();
  // Mengambil helper notifikasi toast global & tour context opsional.
  const { notifyTransaction, showFeedback } = useFeedback();
  const tour = useTourOptional();
  // Menentukan format tanggal sesuai preferensi profil, default DD/MM/YYYY.
  const dateFormat = profile?.date_format || 'DD/MM/YYYY';

  // State untuk menyimpan objek transaksi lengkap beserta rincian pembagian alokasi.
  const [tx, setTx] = useState(null);
  // State penanda data masih diambil dari database.
  const [loading, setLoading] = useState(true);
  // State teks pesan error yang ditampilkan bila pengambilan atau penghapusan gagal.
  const [errorMessage, setErrorMessage] = useState('');
  // State penanda modal konfirmasi hapus sedang terbuka atau tertutup.
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  // State penanda proses penghapusan transaksi sedang berjalan di server.
  const [deleting, setDeleting] = useState(false);

  // Memuat detail transaksi dari database (dibungkus useCallback agar aman dipakai di useEffect).
  const loadTransaction = useCallback(async () => {
    // Hentikan lebih awal jika user belum login atau id transaksi tidak tersedia.
    if (!user?.id || !transactionId) return;
    // Aktifkan indikator loading dan bersihkan error lama.
    setLoading(true);
    setErrorMessage('');
    // Jalankan permintaan ke database dalam blok try/catch agar error tertangani rapi.
    try {
      // Ambil 1 transaksi berdasarkan id milik user saat ini.
      const result = await fetchTransactionById(user.id, transactionId);
      // Jika transaksi tidak ditemukan (misalnya sudah dihapus), arahkan balik ke daftar transaksi.
      if (!result) {
        // replace: true agar tombol Back browser tidak kembali ke halaman yang kosong.
        navigate('/transactions', { replace: true });
        return;
      }
      // Simpan data transaksi yang berhasil diambil ke state.
      setTx(result);
    } catch (err) {
      // Ubah error teknis menjadi pesan Bahasa Indonesia yang ramah pemula.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan indikator loading baik sukses maupun gagal.
      setLoading(false);
    }
  }, [user?.id, transactionId, navigate]);

  // Menjalankan pemuatan awal transaksi setiap halaman dibuka atau id transaksi berubah.
  useEffect(() => {
    loadTransaction();
  }, [loadTransaction]);

  // Memindahkan transaksi ke Tempat Sampah (30 hari) & membalik saldo secara atomik + Undo.
  const handleSoftDelete = async () => {
    if (!tx) return;
    setDeleting(true);
    setErrorMessage('');
    try {
      await softDeleteTransaction(tx.id);
      tour?.notifyPracticeTxDeleted(tx.id, 'soft');
      showFeedback({
        title: 'Transaksi dipindahkan ke Sampah',
        description: `"${tx.title}" disimpan 30 hari & saldo terkait telah dikembalikan.`,
        variant: 'delete',
        actionLabel: 'Urungkan',
        onAction: async () => {
          try {
            await restoreTransaction(tx.id);
            tour?.notifyPracticeTxRestored(tx.id);
            showFeedback({ title: 'Transaksi dipulihkan', variant: 'success' });
          } catch (err) {
            showFeedback({
              title: 'Gagal memulihkan transaksi',
              description: err?.message || translatePocketError(err),
              variant: 'error',
            });
          }
        },
      });
      navigate('/transactions', { replace: true });
    } catch (err) {
      setErrorMessage(translatePocketError(err));
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  // Menghapus transaksi secara permanen lewat RPC delete_transaction setelah konfirmasi checkbox.
  const handlePermanentDelete = async () => {
    if (!tx) return;
    setDeleting(true);
    setErrorMessage('');
    try {
      await deleteTransaction(tx.id);
      tour?.notifyPracticeTxDeleted(tx.id, 'permanent');
      notifyTransaction({
        action: 'delete',
        type: tx.type,
        amount: tx.amount,
        title: tx.title,
        pocketName: tx.pocket?.name || '',
        toPocketName: tx.toPocket?.name || '',
      });
      navigate('/transactions', { replace: true });
    } catch (err) {
      setErrorMessage(translatePocketError(err));
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  // Tampilan sementara ketika rincian transaksi masih dimuat.
  if (loading) {
    return (
      // Kartu putih datar berisi teks loading di tengah.
      <div className="ft-ledger-sheet py-16 text-center text-sm text-muted">
        Memuat rincian transaksi...
      </div>
    );
  }

  // Jika data kosong (misalnya sedang proses redirect), jangan merender apa pun.
  if (!tx) return null;

  // Penanda apakah transaksi ini berjenis pindah saldo antar kantong.
  const isTransfer = tx.type === 'transfer';
  // Memilih ikon panah pindah saldo atau ikon kategori sesuai jenis transaksi.
  const Icon = isTransfer ? ArrowLeftRight : getCategoryIcon(tx.category?.icon);

  // Merender tampilan utama halaman rincian transaksi.
  return (
    // Wadah tengah dengan lebar maksimal 760px dan jarak vertikal antar bagian.
    <div className="mx-auto max-w-[760px] space-y-5">
      {/* Tautan navigasi untuk kembali ke halaman daftar transaksi. */}
      <Link
        to="/transactions"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        {/* Ikon panah kiri di sebelah label kembali. */}
        <ArrowLeft size={16} />
        {/* Teks tautan kembali. */}
        <span>Kembali ke Transaksi</span>
      </Link>

      {/* Kotak peringatan merah hanya ditampilkan bila ada pesan error. */}
      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-4 py-3 text-sm text-expense-soft-text">
          {/* Ikon tanda seru penanda error. */}
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {/* Teks pesan error. */}
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Kartu utama bergaya buku besar untuk menampilkan seluruh info transaksi. */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Header Navy Rincian Nominal di bagian atas kartu. */}
        <div className="ft-navy-vault p-6 sm:p-8">
          {/* Baris fleksibel: identitas transaksi di kiri dan nominal di kanan. */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            {/* Kelompok ikon kategori/transfer dan judul transaksi. */}
            <div className="flex items-center gap-3.5">
              {/* Kotak ikon bulat berwarna biru untuk transfer atau warna kategori. */}
              <span
                className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 text-white"
                style={{
                  // Pilih warna latar sesuai jenis atau warna kustom kategori.
                  backgroundColor: isTransfer ? '#2563EB' : tx.category?.color || 'rgba(255,255,255,0.12)',
                }}
              >
                {/* Ikon utama transaksi. */}
                <Icon size={22} />
              </span>
              {/* Label jenis transaksi dan judul utama. */}
              <div>
                {/* Label kecil seperti Pemasukan, Pengeluaran, atau Pindah Saldo. */}
                <p className="text-xs font-medium text-white/75">
                  {getTransactionTypeLabel(tx.type)}
                </p>
                {/* Judul atau deskripsi utama transaksi. */}
                <h1 className="text-xl font-bold text-white sm:text-2xl">{tx.title}</h1>
              </div>
            </div>

            {/* Bagian tampilan nominal rupiah dengan tanda + / -. */}
            <div className="text-left sm:text-right">
              {/* Label kecil di atas nominal. */}
              <p className="text-xs text-white/70">Nominal</p>
              {/* Angka nominal tabular agar digit rapi sejajar. */}
              <p className="tabular-nums text-2xl font-bold text-white sm:text-3xl">
                {formatSignedCurrency(tx.amount, tx.type)}
              </p>
            </div>
          </div>
        </div>

        {/* Rincian Metadata Transaksi dipisahkan garis tipis horizontal. */}
        <div className="divide-y divide-border px-6 py-2 sm:px-8">
          {/* Baris informasi tanggal transaksi. */}
          <div className="flex items-center justify-between gap-4 py-3.5 text-sm">
            {/* Label kolom tanggal. */}
            <span className="text-muted">Tanggal Transaksi</span>
            {/* Nilai tanggal diformat sesuai preferensi pengguna. */}
            <span className="font-semibold text-foreground">
              {formatDate(tx.transaction_date, dateFormat)}
            </span>
          </div>

          {/* Baris kategori hanya ditampilkan untuk pemasukan dan pengeluaran (bukan pindah saldo). */}
          {!isTransfer && (
            <div className="flex items-center justify-between gap-4 py-3.5 text-sm">
              {/* Label kolom kategori. */}
              <span className="text-muted">Kategori</span>
              {/* Nama kategori transaksi atau tanda '-' jika kosong. */}
              <span className="font-semibold text-foreground">{tx.category?.name || '-'}</span>
            </div>
          )}

          {/* Baris kantong utama (khusus transfer sesama kantong ditampilkan 1 baris ringkas). */}
          {isTransfer && tx.pocket_id === tx.to_pocket_id ? (
            <div className="flex items-center justify-between gap-4 py-3.5 text-sm">
              <span className="text-muted">Kantong</span>
              <span className="font-semibold text-foreground">
                {tx.pocket?.name || '-'} (Antar Alokasi)
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4 py-3.5 text-sm">
                {/* Label kantong asal / tujuan / sumber sesuai jenis. */}
                <span className="text-muted">
                  {isTransfer ? 'Kantong Asal' : tx.type === 'income' ? 'Kantong Tujuan' : 'Kantong Sumber'}
                </span>
                {/* Nama kantong terkait atau tanda '-' jika tidak ditemukan. */}
                <span className="font-semibold text-foreground">{tx.pocket?.name || '-'}</span>
              </div>

              {/* Baris kantong tujuan tambahan khusus transaksi pindah saldo antar kantong berbeda. */}
              {isTransfer && (
                <div className="flex items-center justify-between gap-4 py-3.5 text-sm">
                  {/* Label kolom kantong tujuan. */}
                  <span className="text-muted">Kantong Tujuan</span>
                  {/* Nama kantong tujuan atau tanda '-' jika kosong. */}
                  <span className="font-semibold text-foreground">{tx.toPocket?.name || '-'}</span>
                </div>
              )}
            </>
          )}

          {/* Rincian pembagian pos alokasi sumber bila transaksi memotong pos alokasi. */}
          {tx.sourceSplits.length > 0 && (
            <div className="space-y-2 py-3.5 text-sm">
              {/* Judul kelompok rincian alokasi sumber. */}
              <p className="text-muted">Pembagian Pos Alokasi Sumber</p>
              {/* Kotak latar lembut daftar pembagian nominal tiap pos. */}
              <div className="space-y-1.5 rounded-xl bg-surface-secondary/60 p-3">
                {/* Menampilkan tiap baris pos alokasi beserta nominalnya. */}
                {tx.sourceSplits.map((split, idx) => (
                  // Baris nama pos di kiri dan nominal di kanan (aman bila allocation_id null).
                  <div
                    key={split.id || `${split.allocation_id || 'deleted'}-src-${idx}`}
                    className="flex justify-between text-xs"
                  >
                    {/* Nama pos alokasi sumber. */}
                    <span className="font-medium text-foreground">{split.allocationName}</span>
                    {/* Nominal yang diambil dari pos alokasi ini. */}
                    <span className="tabular-nums font-semibold text-foreground">
                      {formatCurrency(split.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rincian pembagian pos alokasi tujuan bila transaksi menambah pos alokasi. */}
          {tx.destinationSplits.length > 0 && (
            <div className="space-y-2 py-3.5 text-sm">
              {/* Judul kelompok rincian alokasi tujuan. */}
              <p className="text-muted">Pembagian Pos Alokasi Tujuan</p>
              {/* Kotak latar lembut daftar pembagian nominal tiap pos. */}
              <div className="space-y-1.5 rounded-xl bg-surface-secondary/60 p-3">
                {/* Menampilkan tiap baris pos alokasi tujuan beserta nominalnya. */}
                {tx.destinationSplits.map((split, idx) => (
                  // Baris nama pos di kiri dan nominal di kanan (aman bila allocation_id null).
                  <div
                    key={split.id || `${split.allocation_id || 'deleted'}-dst-${idx}`}
                    className="flex justify-between text-xs"
                  >
                    {/* Nama pos alokasi tujuan. */}
                    <span className="font-medium text-foreground">{split.allocationName}</span>
                    {/* Nominal yang masuk ke pos alokasi ini. */}
                    <span className="tabular-nums font-semibold text-foreground">
                      {formatCurrency(split.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Baris catatan tambahan opsional milik transaksi. */}
          <div className="flex flex-col gap-1 py-3.5 text-sm sm:flex-row sm:justify-between">
            {/* Label kolom catatan. */}
            <span className="text-muted">Catatan</span>
            {/* Isi catatan atau teks bawaan bila pengguna tidak menulis catatan. */}
            <span className="max-w-md text-left text-foreground sm:text-right">
              {tx.notes || 'Tidak ada catatan tambahan.'}
            </span>
          </div>
        </div>

        {/* Tombol Aksi Ubah & Hapus di bagian bawah kartu. */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border px-6 py-4 sm:px-8">
          {/* Tombol merah lembut untuk membuka modal konfirmasi hapus. */}
          <Button
            data-tour="tx-delete-btn"
            variant="danger-soft"
            className="rounded-full px-5 font-semibold"
            onPress={() => setConfirmDeleteOpen(true)}
          >
            {/* Ikon tempat sampah di sebelah teks tombol. */}
            <Trash2 size={15} />
            {/* Label tombol hapus. */}
            <span>Hapus Transaksi</span>
          </Button>
          {/* Tombol utama untuk menuju halaman ubah transaksi. */}
          <Button
            variant="primary"
            className="rounded-full px-5 font-semibold"
            onPress={() => navigate(`/transactions/${tx.id}/edit`)}
          >
            {/* Ikon pensil di sebelah teks tombol. */}
            <Pencil size={15} />
            {/* Label tombol ubah. */}
            <span>Ubah Transaksi</span>
          </Button>
        </div>
      </section>

      {/* Dialog Konfirmasi Hapus seragam (Sampah 30 hari vs Hapus Permanen) */}
      <DeleteConfirmModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onSoftDelete={handleSoftDelete}
        onPermanentDelete={handlePermanentDelete}
        isLoading={deleting}
        entityLabel="Transaksi"
        itemTitle={tx.title}
        itemMeta={`${getTransactionTypeLabel(tx.type)}${tx.category?.name ? ` · ${tx.category.name}` : ''}`}
        itemAmount={tx.amount}
        itemDate={tx.transaction_date}
        dateFormat={dateFormat}
        softDeleteNote="Saldo kantong dan pos alokasi dikembalikan otomatis. Transaksi disimpan 30 hari di Tempat Sampah."
      />
    </div>
  );
}
