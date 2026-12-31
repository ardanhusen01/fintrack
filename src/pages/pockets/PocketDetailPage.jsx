// Mengimpor hook React untuk state, memoization callback, dan efek samping.
import { useCallback, useEffect, useState } from 'react';
// Mengimpor hook navigasi dan parameter URL id kantong.
import { Link, useNavigate, useParams } from 'react-router-dom';
// Mengimpor tombol dari HeroUI v3.
import { Button } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import {
  // Ikon tanda seru untuk pesan error.
  AlertCircle,
  // Ikon panah masuk miring untuk KPI transfer masuk.
  ArrowDownLeft,
  // Ikon panah kembali ke halaman daftar kantong.
  ArrowLeft,
  // Ikon panah kiri-kanan untuk transaksi transfer.
  ArrowLeftRight,
  // Ikon panah keluar miring untuk KPI transfer keluar.
  ArrowUpRight,
  // Ikon gembok penanda pos alokasi terkunci target aktif.
  Lock,
  // Ikon pensil untuk tombol ubah identitas kantong.
  Pencil,
  // Ikon pengatur untuk tombol kelola alokasi.
  SlidersHorizontal,
  // Ikon tempat sampah untuk tombol hapus kantong.
  Trash2,
} from 'lucide-react';
// Mengimpor modal hapus seragam dan modal peringatan Target aktif.
import DeleteConfirmModal from '../../components/ui/DeleteConfirmModal';
import PocketGoalWarningModal from '../../components/pockets/PocketGoalWarningModal';
// Mengimpor helper ikon kantong, ikon kategori, dan penerjemah error.
import {
  // Mengambil ikon Lucide kategori transaksi.
  getCategoryIcon,
  // Mengambil ikon Lucide kantong.
  getPocketIcon,
  // Menerjemahkan error Supabase menjadi pesan Bahasa Indonesia.
  translatePocketError,
} from '../../constants/pocketOptions';
// Mengimpor hook autentikasi dan toast global.
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor fungsi pengambil rincian kantong lengkap & target terhubung.
import {
  fetchPocketDetail,
  getLinkedActiveGoalsForPocket,
} from '../../services/pocketService';
// Mengimpor layanan hapus/pulihkan kantong.
import {
  hardDeletePocket,
  restorePocket,
  softDeletePocket,
} from '../../services/trashService';
// Mengimpor helper label jenis transaksi Bahasa Indonesia.
import { getTransactionTypeLabel } from '../../services/transactionService';
// Mengimpor formatter rupiah, tanggal, persentase, dan nominal bertanda +/-.
import {
  // Format angka ke Rupiah penuh.
  formatCurrency,
  // Format tanggal sesuai preferensi profil pengguna.
  formatDate,
  // Format angka menjadi persentase lokal Indonesia.
  formatPercentage,
  // Format nominal bertanda + untuk pemasukan dan - untuk pengeluaran.
  formatSignedCurrency,
} from '../../utils/formatters';
// Mengimpor modal ubah identitas kantong.
import PocketModal from './PocketModal';

// Halaman rincian 1 Kantong (/pockets/:id).
export default function PocketDetailPage() {
  // Mengambil id kantong dari URL.
  const { id: pocketId } = useParams();
  // Hook untuk perpindahan halaman.
  const navigate = useNavigate();
  // Mengambil data pengguna, preferensi format tanggal, dan fungsi penyegar onboarding.
  const { user, profile, refreshOnboardingStatus } = useAuth();
  const { showFeedback } = useFeedback();

  // State data lengkap kantong (kantong, alokasi, transaksi, statistik).
  const [detail, setDetail] = useState(null);
  // State status loading halaman.
  const [loading, setLoading] = useState(true);
  // State pesan error jika gagal memuat data.
  const [errorMessage, setErrorMessage] = useState('');
  // State buka/tutup modal ubah identitas kantong.
  const [editOpen, setEditOpen] = useState(false);
  // State modal hapus kantong & peringatan Target aktif.
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [goalWarning, setGoalWarning] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Memuat ulang data rincian kantong dari Supabase.
  const loadDetail = useCallback(async () => {
    // Jangan jalankan query bila user atau pocketId belum siap.
    if (!user?.id || !pocketId) return;
    // Menyalakan loading dan mengosongkan error sebelumnya.
    setLoading(true);
    setErrorMessage('');
    try {
      // Mengambil rincian lengkap kantong dari pocketService.
      const result = await fetchPocketDetail(user.id, pocketId);
      // Jika kantong tidak ditemukan (mis. id salah), kembalikan ke daftar kantong.
      if (!result) {
        navigate('/pockets', { replace: true });
        return;
      }
      // Menyimpan rincian kantong ke state.
      setDetail(result);
    } catch (err) {
      // Menampilkan pesan error Bahasa Indonesia.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Mematikan status loading.
      setLoading(false);
    }
  }, [user?.id, pocketId, navigate]);

  // Menjalankan pemuatan saat halaman pertama dibuka atau pocketId berubah.
  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  // Tampilan sementara saat data sedang dimuat.
  if (loading) {
    // Mengembalikan kotak pesan loading sederhana di tengah layar.
    return (
      <div className="ft-ledger-sheet py-16 text-center text-sm text-muted">
        Memuat rincian kantong...
      </div>
    );
  }

  // Jika terjadi error dan detail kosong, tampilkan tautan kembali dan pemberitahuan.
  if (!detail) {
    // Mengembalikan tampilan fallback aman beserta tombol kembali.
    return (
      <div className="space-y-4">
        {/* Tautan kembali ke daftar kantong. */}
        <Link
          to="/pockets"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          {/* Ikon panah kiri. */}
          <ArrowLeft size={16} />
          {/* Teks tautan kembali. */}
          <span>Kembali ke Kantong &amp; Alokasi</span>
        </Link>
        {/* Kotak pesan error jika ada. */}
        {errorMessage && (
          <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-4 py-3 text-sm text-expense-soft-text">
            {/* Ikon peringatan error. */}
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {/* Isi pesan error. */}
            <p>{errorMessage}</p>
          </div>
        )}
      </div>
    );
  }

  // Memecah data agar lebih mudah dibaca pada JSX.
  const { pocket, allocations, transactions, stats } = detail;
  // Mengambil komponen ikon kantong.
  const PocketIcon = getPocketIcon(pocket.icon);
  // Mengonversi saldo saat ini menjadi angka aman.
  const currentBalance = Number(pocket.current_balance) || 0;
  // Handler klik Hapus Kantong dari halaman detail.
  const handleClickDelete = async () => {
    if (!detail?.pocket || !user?.id) return;
    setErrorMessage('');
    try {
      const linkedGoals = await getLinkedActiveGoalsForPocket(user.id, detail.pocket.id);
      if (linkedGoals.length > 0) {
        setGoalWarning(linkedGoals);
      } else {
        setDeleteOpen(true);
      }
    } catch (err) {
      setErrorMessage(translatePocketError(err));
    }
  };

  const runSoftDelete = async (allowWithActiveGoals = false) => {
    if (!detail?.pocket || !user?.id) return;
    setDeleting(true);
    setErrorMessage('');
    try {
      const target = detail.pocket;
      await softDeletePocket(user.id, target.id, { allowWithActiveGoals });
      await refreshOnboardingStatus();
      showFeedback({
        title: `Kantong "${target.name}" dipindahkan ke Sampah`,
        description: 'Disimpan 30 hari. Riwayat transaksi lama tetap utuh.',
        variant: 'delete',
        actionLabel: 'Urungkan',
        onAction: async () => {
          try {
            await restorePocket(user.id, target.id);
            await refreshOnboardingStatus();
            showFeedback({ title: 'Kantong dipulihkan', variant: 'success' });
          } catch (err) {
            showFeedback({ title: 'Gagal memulihkan kantong', description: err?.message, variant: 'error' });
          }
        },
      });
      navigate('/pockets', { replace: true });
    } catch (err) {
      setErrorMessage(err?.message || translatePocketError(err));
      setDeleteOpen(false);
      setGoalWarning(null);
    } finally {
      setDeleting(false);
    }
  };

  const handlePermanentDelete = async () => {
    if (!detail?.pocket || !user?.id) return;
    setDeleting(true);
    setErrorMessage('');
    try {
      await hardDeletePocket(user.id, detail.pocket.id);
      await refreshOnboardingStatus();
      showFeedback({ title: `Kantong "${detail.pocket.name}" dihapus permanen`, variant: 'delete' });
      navigate('/pockets', { replace: true });
    } catch (err) {
      setErrorMessage(err?.message || translatePocketError(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  // Menentukan format tanggal sesuai profil pengguna (default DD/MM/YYYY).
  const dateFormat = profile?.date_format || 'DD/MM/YYYY';

  // Merender tampilan lengkap rincian kantong.
  return (
    <div className="space-y-6">
      {/* Tautan kembali ke halaman daftar kantong. */}
      <Link
        to="/pockets"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} />
        <span>Kembali ke Kantong &amp; Alokasi</span>
      </Link>

      {/* Hero Navy Rincian Kantong */}
      <section className="ft-navy-vault rounded-2xl p-6 sm:p-8">
        {/* Tata letak bertumpuk di layar kecil, mendatar di layar besar. */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          {/* Blok kiri: ikon, nama, saldo saat ini, dan saldo awal. */}
          <div className="space-y-4">
            {/* Baris identitas utama kantong. */}
            <div className="flex items-center gap-3.5">
              {/* Kotak ikon berwarna sesuai warna kantong. */}
              <span
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 text-white"
                style={{ backgroundColor: pocket.color || 'rgba(255,255,255,0.12)' }}
              >
                {/* Ikon Lucide ukuran 22px. */}
                <PocketIcon size={22} />
              </span>
              {/* Nama dan deskripsi kantong. */}
              <div>
                {/* Nama utama kantong. */}
                <h1 className="text-2xl font-bold text-white">{pocket.name}</h1>
                {/* Deskripsi singkat atau fallback keterangan default. */}
                <p className="text-xs text-white/75">
                  {pocket.description || 'Kantong keuangan pribadi'}
                </p>
              </div>
            </div>

            {/* Baris angka saldo saat ini dan saldo awal pembukaan. */}
            <div className="flex flex-wrap items-end gap-8">
              {/* Saldo terkini yang dihitung otomatis dari seluruh transaksi. */}
              <div>
                {/* Label saldo berjalan. */}
                <p className="text-xs text-white/70">Saldo Saat Ini</p>
                {/* Nominal saldo berjalan format Rupiah. */}
                <p className="tabular-nums text-3xl font-bold text-white">
                  {formatCurrency(currentBalance)}
                </p>
              </div>
              {/* Saldo awal ketika kantong pertama dibuat. */}
              <div>
                {/* Label saldo awal. */}
                <p className="text-xs text-white/65">Saldo Awal</p>
                {/* Nominal saldo awal format Rupiah. */}
                <p className="tabular-nums text-base font-semibold text-white/90">
                  {formatCurrency(pocket.opening_balance)}
                </p>
              </div>
            </div>
          </div>

          {/* Tombol aksi cepat kantong. */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Tombol Kelola/Aktifkan Alokasi hanya tampil bila kantong masih aktif. */}
            {pocket.is_active && (
              <Button
                variant="primary"
                className="rounded-full px-5 font-semibold"
                onPress={() => navigate(`/pockets/${pocket.id}/allocations`)}
              >
                <SlidersHorizontal size={15} />
                <span>{pocket.has_allocation ? 'Kelola Alokasi' : 'Aktifkan Alokasi'}</span>
              </Button>
            )}

            {/* Tombol membuka modal ubah identitas & saldo awal kantong. */}
            <Button
              variant="ghost"
              className="rounded-full border border-white/20 bg-white/10 px-5 font-semibold text-white hover:bg-white/15"
              onPress={() => setEditOpen(true)}
            >
              <Pencil size={15} />
              <span>Ubah Kantong</span>
            </Button>

            {/* Tombol hapus kantong (Soft Delete 30 hari / Hapus Permanen). */}
            <Button
              variant="ghost"
              className="rounded-full border border-red-300/30 bg-red-500/20 px-4 font-semibold text-red-100 hover:bg-red-500/30"
              onPress={handleClickDelete}
            >
              <Trash2 size={15} />
              <span>Hapus</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Unified Ledger Sheet: KPI 4 kolom + Daftar Alokasi + Riwayat Transaksi */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Strip 4 Statistik Kantong */}
        <div className="grid grid-cols-2 divide-x divide-y divide-border border-b border-border lg:grid-cols-4 lg:divide-y-0">
          {/* Total uang masuk (pemasukan eksternal) pada kantong ini. */}
          <div className="p-5">
            {/* Label KPI pemasukan. */}
            <p className="text-xs font-medium text-muted">Total Pemasukan</p>
            {/* Nominal total pemasukan berwarna hijau. */}
            <p className="mt-1 tabular-nums text-lg font-bold text-income">
              {formatCurrency(stats.totalIncome)}
            </p>
          </div>
          {/* Total uang keluar (pengeluaran eksternal) pada kantong ini. */}
          <div className="p-5">
            {/* Label KPI pengeluaran. */}
            <p className="text-xs font-medium text-muted">Total Pengeluaran</p>
            {/* Nominal total pengeluaran berwarna merah. */}
            <p className="mt-1 tabular-nums text-lg font-bold text-expense">
              {formatCurrency(stats.totalExpense)}
            </p>
          </div>
          {/* Total dana pindah masuk dari kantong lain. */}
          <div className="p-5">
            {/* Label KPI transfer masuk dengan ikon panah. */}
            <div className="flex items-center gap-1 text-xs font-medium text-muted">
              <ArrowDownLeft size={13} className="text-accent" />
              <span>Transfer Masuk</span>
            </div>
            {/* Nominal transfer masuk. */}
            <p className="mt-1 tabular-nums text-lg font-bold text-foreground">
              {formatCurrency(stats.totalTransferIn)}
            </p>
          </div>
          {/* Total dana pindah keluar ke kantong lain. */}
          <div className="p-5">
            {/* Label KPI transfer keluar dengan ikon panah. */}
            <div className="flex items-center gap-1 text-xs font-medium text-muted">
              <ArrowUpRight size={13} className="text-muted" />
              <span>Transfer Keluar</span>
            </div>
            {/* Nominal transfer keluar. */}
            <p className="mt-1 tabular-nums text-lg font-bold text-foreground">
              {formatCurrency(stats.totalTransferOut)}
            </p>
          </div>
        </div>

        {/* Bagian Daftar Pos Alokasi */}
        <div className="border-b border-border p-5 sm:p-6">
          {/* Kepala bagian alokasi beserta tautan menuju halaman pengaturan. */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-foreground">Daftar Pos Alokasi</h2>
              <p className="text-xs text-muted">
                {pocket.has_allocation
                  ? 'Total seluruh pos alokasi selalu seimbang dengan saldo kantong ini.'
                  : 'Kantong ini menggunakan mode simpel tanpa pembagian pos alokasi.'}
              </p>
            </div>
            {/* Tautan cepat atur ulang alokasi bila kantong aktif. */}
            {pocket.is_active && (
              <Link
                to={`/pockets/${pocket.id}/allocations`}
                className="text-xs font-semibold text-accent hover:underline"
              >
                {pocket.has_allocation ? 'Atur Ulang Pos Alokasi' : 'Mulai Bagi Alokasi'}
              </Link>
            )}
          </div>

          {/* Tampilkan pesan kosong bila mode simpel, atau daftar baris pos alokasi bila aktif. */}
          {!pocket.has_allocation || allocations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-surface-secondary/40 px-4 py-6 text-center text-xs text-muted">
              Belum ada pos alokasi. Anda tetap bisa mencatat transaksi langsung menggunakan kantong
              ini.
            </div>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border">
              {allocations.map((alloc) => {
                // Saldo masing-masing pos alokasi.
                const balance = Number(alloc.balance) || 0;
                // Persentase porsi pos ini terhadap total saldo kantong.
                const percent =
                  currentBalance > 0 ? Math.min(100, (balance / currentBalance) * 100) : 0;

                // Merender satu baris pos alokasi lengkap dengan indikator gembok bila terikat target.
                return (
                  <div key={alloc.id} className="space-y-2 p-4">
                    {/* Baris atas: nama pos, lencana target aktif, nominal, dan persentase. */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {/* Nama pos alokasi dan lencana penguncian target jika ada. */}
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Nama pos alokasi. */}
                        <span className="text-sm font-semibold text-foreground">{alloc.name}</span>
                        {/* Jika pos alokasi dikunci oleh Target Tabungan aktif, tampilkan tautan ke target. */}
                        {alloc.activeGoal && (
                          <Link
                            to={`/goals/${alloc.activeGoal.id}`}
                            className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2.5 py-0.5 text-[11px] font-semibold text-info-soft-text hover:underline"
                          >
                            {/* Ikon gembok penanda saldo terkunci. */}
                            <Lock size={11} />
                            {/* Nama target tabungan yang mengunci pos ini. */}
                            <span>Target: {alloc.activeGoal.name}</span>
                          </Link>
                        )}
                      </div>
                      {/* Nominal rupiah dan persentase porsi pos alokasi. */}
                      <div className="text-right">
                        {/* Nominal saldo pos alokasi. */}
                        <span className="tabular-nums text-sm font-bold text-foreground">
                          {formatCurrency(balance)}
                        </span>
                        {/* Persentase terhadap total saldo kantong. */}
                        <span className="ml-2 tabular-nums text-xs text-muted">
                          {formatPercentage(percent)}
                        </span>
                      </div>
                    </div>
                    {/* Jalur batang progres proporsi pos alokasi. */}
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary">
                      {/* Isi batang biru sesuai persentase. */}
                      <div
                        className="h-full rounded-full bg-accent transition-all"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bagian Riwayat Transaksi Kantong */}
        <div className="p-5 sm:p-6">
          {/* Kepala bagian riwayat dengan tautan ke seluruh transaksi. */}
          <div className="mb-4 flex items-center justify-between gap-2">
            {/* Judul dan jumlah transaksi terkait kantong ini. */}
            <h2 className="text-sm font-bold text-foreground">
              Riwayat Transaksi Kantong ({transactions.length})
            </h2>
            {/* Tautan cepat menuju halaman daftar transaksi penuh. */}
            <Link to="/transactions" className="text-xs font-semibold text-accent hover:underline">
              Buka Semua Transaksi
            </Link>
          </div>

          {/* Tampilkan pesan kosong jika belum ada aktivitas, atau daftar baris transaksi. */}
          {transactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-surface-secondary/40 px-4 py-8 text-center text-xs text-muted">
              Belum ada aktivitas transaksi pada kantong ini.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {transactions.map((tx) => {
                // Mengecek apakah transaksi bertipe transfer internal.
                const isTransfer = tx.type === 'transfer';
                // Mengecek apakah transfer dilakukan antar pos alokasi di kantong yang sama.
                const isSamePocketTransfer = Boolean(
                  tx.isSamePocketTransfer || (isTransfer && tx.pocket_id === tx.to_pocket_id)
                );
                // Mengecek apakah kantong ini menjadi penerima pada transfer antar kantong berbeda.
                const isIncomingTransfer =
                  isTransfer && !isSamePocketTransfer && tx.to_pocket_id === pocket.id;
                // Memilih ikon panah ganda untuk transfer, atau ikon kategori untuk pemasukan/pengeluaran.
                const CatIcon = isTransfer ? ArrowLeftRight : getCategoryIcon(tx.category?.icon);
                // Menentukan warna teks nominal sesuai jenis dan arah transaksi.
                const amountClass =
                  tx.type === 'income'
                    ? 'text-income'
                    : tx.type === 'expense'
                      ? 'text-expense'
                      : isSamePocketTransfer
                        ? 'text-muted'
                        : isIncomingTransfer
                          ? 'text-accent'
                          : 'text-foreground';

                // Merender baris tautan menuju detail transaksi.
                return (
                  <Link
                    key={tx.id}
                    to={`/transactions/${tx.id}`}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-surface-secondary/50"
                  >
                    {/* Sisi kiri: ikon kategori, judul, tanggal, dan keterangan asal/tujuan. */}
                    <div className="flex min-w-0 items-center gap-3">
                      {/* Kotak ikon kategori atau ikon transfer. */}
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-foreground">
                        <CatIcon size={16} />
                      </span>
                      {/* Blok teks judul dan keterangan transaksi. */}
                      <div className="min-w-0">
                        {/* Judul transaksi. */}
                        <p className="truncate text-sm font-semibold text-foreground">{tx.title}</p>
                        {/* Baris metadata tanggal dan kategori/arah transfer. */}
                        <p className="text-xs text-muted">
                          {formatDate(tx.transaction_date, dateFormat)} ·{' '}
                          {isSamePocketTransfer
                            ? tx.allocationRoute
                              ? `Antar Alokasi · ${tx.allocationRoute}`
                              : 'Pindah Antar Alokasi'
                            : isTransfer
                              ? isIncomingTransfer
                                ? `Dari ${tx.pocketName}`
                                : `Ke ${tx.toPocketName}`
                              : `${getTransactionTypeLabel(tx.type)} · ${tx.category?.name || '-'}`}
                        </p>
                      </div>
                    </div>

                    {/* Sisi kanan: nominal bertanda +/- dengan warna sesuai jenis transaksi. */}
                    <p className={`shrink-0 tabular-nums text-sm font-bold ${amountClass}`}>
                      {/* Transfer sesama kantong bersifat netral (tidak mengubah saldo total kantong). */}
                      {isSamePocketTransfer
                        ? formatCurrency(tx.amount)
                        : isTransfer
                          ? `${isIncomingTransfer ? '+' : '-'}${formatCurrency(tx.amount)}`
                          : formatSignedCurrency(tx.amount, tx.type)}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Modal Ubah Kantong (menyertakan daftar alokasi agar edit saldo awal kantong ber-alokasi aman) */}
      <PocketModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        userId={user?.id}
        editingPocket={{ ...pocket, allocations }}
        onSaved={loadDetail}
      />

      {/* Modal Hapus Kantong Seragam */}
      <DeleteConfirmModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onSoftDelete={() => runSoftDelete(false)}
        onPermanentDelete={handlePermanentDelete}
        isLoading={deleting}
        entityLabel="Kantong"
        itemTitle={pocket.name}
        itemMeta={pocket.has_allocation ? 'Kantong Ber-Alokasi' : 'Kantong Simpel'}
        itemAmount={currentBalance}
        softDeleteNote="Kantong & alokasinya disimpan di Tempat Sampah 30 hari. Riwayat transaksi lama tetap utuh."
      />

      {/* Modal Peringatan Konfirmasi khusus kantong yang terhubung ke Target aktif */}
      <PocketGoalWarningModal
        isOpen={Boolean(goalWarning)}
        onClose={() => setGoalWarning(null)}
        onConfirm={() => runSoftDelete(true)}
        isLoading={deleting}
        actionType="delete"
        pocketName={pocket.name}
        linkedGoals={goalWarning || []}
      />
    </div>
  );
}
