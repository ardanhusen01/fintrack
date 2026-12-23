// Mengimpor hook React untuk state, memoization callback, dan efek pengambilan data.
import { useCallback, useEffect, useState } from 'react';
// Mengimpor utilitas navigasi halaman dari react-router-dom.
import { Link, useNavigate } from 'react-router-dom';
// Mengimpor komponen tombol dari HeroUI v3.
import { Button } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import {
  // Ikon tanda seru untuk kotak pesan error.
  AlertCircle,
  // Ikon panah kanan untuk tombol rincian.
  ArrowRight,
  // Ikon pensil untuk mengubah identitas kantong.
  Pencil,
  // Ikon tambah untuk tombol buat kantong baru.
  Plus,
  // Ikon daya untuk mengaktifkan kembali kantong.
  Power,
  // Ikon daya mati untuk menonaktifkan kantong.
  PowerOff,
  // Ikon pengatur untuk membuka kelola alokasi.
  SlidersHorizontal,
} from 'lucide-react';
// Mengimpor dialog konfirmasi HeroUI (pengganti confirm bawaan browser).
import ConfirmModal from '../../components/ui/ConfirmModal';
// Mengimpor helper ikon dan penerjemah error kantong.
import { getPocketIcon, translatePocketError } from '../../constants/pocketOptions';
// Mengimpor hook autentikasi untuk mengambil ID pengguna dan memperbarui status onboarding.
import { useAuth } from '../../context/AuthContext';
// Mengimpor hook notifikasi toast global.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor layanan database Kantong & Alokasi.
import {
  // Mengambil daftar kantong lengkap dengan pos alokasi dan target aktifnya.
  fetchPocketsWithAllocations,
  // Mengubah status aktif/nonaktif satu kantong.
  togglePocketActive,
} from '../../services/pocketService';
// Mengimpor formatter rupiah dan persentase.
import { formatCurrency, formatPercentage } from '../../utils/formatters';
// Mengimpor modal tambah/ubah kantong.
import PocketModal from './PocketModal';

// Halaman daftar seluruh Kantong & ringkasan Alokasi (/pockets).
export default function PocketsPage() {
  // Hook navigasi antarhalaman.
  const navigate = useNavigate();
  // Mengambil data user login dan fungsi penyegar status kantong global.
  const { user, refreshOnboardingStatus } = useAuth();
  // Mengambil helper toast global untuk umpan balik status kantong.
  const { showFeedback } = useFeedback();

  // State daftar seluruh kantong milik pengguna.
  const [pockets, setPockets] = useState([]);
  // State status loading awal.
  const [loading, setLoading] = useState(true);
  // State pesan error jika gagal memuat atau mengubah data.
  const [errorMessage, setErrorMessage] = useState('');
  // State untuk membuka/menutup modal tambah atau ubah kantong.
  const [modalOpen, setModalOpen] = useState(false);
  // State kantong yang sedang diubah (null bila membuat kantong baru).
  const [editingPocket, setEditingPocket] = useState(null);
  // State kantong yang menunggu konfirmasi nonaktifkan/aktifkan.
  const [confirmTarget, setConfirmTarget] = useState(null);
  // State loading ketika konfirmasi status sedang diproses.
  const [toggling, setToggling] = useState(false);

  // Fungsi memuat ulang seluruh daftar kantong dari Supabase.
  const loadPockets = useCallback(async () => {
    // Jangan mengambil data sebelum ID pengguna tersedia.
    if (!user?.id) return;
    // Mengaktifkan indikator loading dan membersihkan error lama.
    setLoading(true);
    setErrorMessage('');
    try {
      // Mengambil daftar kantong beserta pos alokasinya.
      const data = await fetchPocketsWithAllocations(user.id);
      // Menyimpan hasil query ke state.
      setPockets(data);
    } catch (err) {
      // Menerjemahkan dan menampilkan pesan error ramah pemula.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Mematikan indikator loading setelah proses selesai.
      setLoading(false);
    }
  }, [user?.id]);

  // Menjalankan pemuatan awal ketika komponen dibuka.
  useEffect(() => {
    loadPockets();
  }, [loadPockets]);

  // Memisahkan daftar kantong aktif agar mudah ditampilkan di bagian utama.
  const activePockets = pockets.filter((p) => p.is_active);
  // Memisahkan daftar kantong nonaktif untuk bagian arsip di bawah.
  const inactivePockets = pockets.filter((p) => !p.is_active);
  // Menghitung total saldo seluruh kantong aktif.
  const totalBalance = activePockets.reduce(
    (sum, pocket) => sum + (Number(pocket.current_balance) || 0),
    0
  );

  // Membuka modal untuk menambah kantong baru.
  const openCreateModal = () => {
    // Pastikan mode edit dimatikan (null).
    setEditingPocket(null);
    // Menampilkan dialog modal.
    setModalOpen(true);
  };

  // Membuka modal untuk mengubah identitas kantong yang dipilih.
  const openEditModal = (pocket) => {
    // Menyimpan kantong yang akan diedit.
    setEditingPocket(pocket);
    // Menampilkan dialog modal.
    setModalOpen(true);
  };

  // Callback setelah kantong berhasil ditambah atau diubah lewat modal.
  const handlePocketSaved = async (savedPocket, goToAllocations) => {
    // Segarkan status keberadaan kantong aktif pada AuthContext.
    await refreshOnboardingStatus();
    // Jika pengguna memilih langsung membagi alokasi saat membuat kantong baru.
    if (goToAllocations && savedPocket?.id) {
      // Mengarahkan langsung ke halaman Kelola Alokasi milik kantong baru tersebut.
      navigate(`/pockets/${savedPocket.id}/allocations`);
      return;
    }
    // Muat ulang daftar kantong terbaru dari server.
    await loadPockets();
  };

  // Menjalankan perubahan status aktif/nonaktif setelah dikonfirmasi di modal.
  const handleConfirmToggle = async () => {
    // Pengaman jika target atau user tidak tersedia.
    if (!confirmTarget || !user?.id) return;
    // Menyalakan status loading pada tombol konfirmasi.
    setToggling(true);
    setErrorMessage('');
    try {
      // Mengirim pembaruan kebalikan status is_active ke Supabase.
      await togglePocketActive(user.id, confirmTarget.id, !confirmTarget.is_active);
      // Tampilkan toast sukses sesuai aksi aktifkan atau nonaktifkan.
      showFeedback({
        title: confirmTarget.is_active
          ? `Kantong "${confirmTarget.name}" dinonaktifkan`
          : `Kantong "${confirmTarget.name}" diaktifkan kembali`,
        description: confirmTarget.is_active
          ? 'Kantong disembunyikan dari transaksi baru dan total saldo.'
          : 'Kantong kembali muncul di daftar transaksi dan Beranda.',
        variant: 'info',
      });
      // Menutup modal konfirmasi.
      setConfirmTarget(null);
      // Memperbarui status onboarding global (penting jika semua kantong dinonaktifkan).
      await refreshOnboardingStatus();
      // Memuat ulang daftar kantong terbaru.
      await loadPockets();
    } catch (err) {
      // Menampilkan pesan error jika toggle gagal (mis. kantong masih punya target aktif).
      setErrorMessage(translatePocketError(err));
      // Menutup modal konfirmasi agar pesan error terlihat jelas di halaman.
      setConfirmTarget(null);
    } finally {
      // Mematikan indikator proses konfirmasi.
      setToggling(false);
    }
  };

  // Helper merender satu baris/kartu kantong agar tidak menulis ulang JSX.
  const renderPocketCard = (pocket) => {
    // Mengambil komponen ikon sesuai pilihan kantong.
    const PocketIcon = getPocketIcon(pocket.icon);
    // Memastikan nilai saldo berupa angka.
    const balance = Number(pocket.current_balance) || 0;
    // Menghitung jumlah pos alokasi di dalam kantong ini.
    const allocCount = pocket.allocations?.length || 0;
    // Menghitung persentase dana yang sudah teralokasi (maksimal 100%).
    const progress =
      balance > 0 ? Math.min(100, (pocket.allocatedTotal / balance) * 100) : pocket.has_allocation ? 100 : 0;

    // Mengembalikan elemen kartu kantong lengkap dengan ringkasan alokasi dan tombol aksi.
    return (
      <div key={pocket.id} className="space-y-4 p-5 transition-colors hover:bg-surface-secondary/35 sm:p-6">
        {/* Baris atas: ikon, nama, status alokasi, dan saldo. */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          {/* Sisi kiri: ikon berwarna dan identitas teks kantong. */}
          <div className="flex min-w-0 items-center gap-3.5">
            {/* Kotak ikon dengan warna identitas kantong (sedikit redup bila nonaktif). */}
            <span
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white ${
                pocket.is_active ? '' : 'opacity-55'
              }`}
              style={{ backgroundColor: pocket.color || '#142B4A' }}
            >
              {/* Ikon kantong ukuran 20px. */}
              <PocketIcon size={20} />
            </span>

            {/* Nama, lencana status, dan deskripsi singkat. */}
            <div className="min-w-0">
              {/* Baris nama dan lencana status (Nonaktif / jumlah target aktif). */}
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-base font-bold text-foreground">{pocket.name}</h3>
                {/* Lencana nonaktif hanya tampil bila kantong dinonaktifkan. */}
                {!pocket.is_active && (
                  <span className="rounded-full bg-surface-secondary px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                    Nonaktif
                  </span>
                )}
                {/* Lencana jumlah target aktif jika kantong ini mengunci alokasi target. */}
                {pocket.activeGoalCount > 0 && (
                  <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-[11px] font-semibold text-info-soft-text">
                    {pocket.activeGoalCount} target aktif
                  </span>
                )}
              </div>
              {/* Deskripsi kantong atau fallback keterangan mode simpel/alokasi. */}
              <p className="mt-0.5 text-xs text-muted">
                {pocket.description ||
                  (pocket.has_allocation
                    ? `${allocCount} pos alokasi aktif`
                    : 'Mode simpel tanpa alokasi')}
              </p>
            </div>
          </div>

          {/* Sisi kanan: label dan nominal saldo saat ini. */}
          <div className="text-left sm:text-right">
            {/* Label kecil keterangan saldo. */}
            <p className="text-[11px] font-medium text-muted">Saldo Saat Ini</p>
            {/* Menggunakan tabular-nums agar angka sejajar rapi. */}
            <p className="tabular-nums text-lg font-bold text-foreground">
              {/* Menampilkan saldo kantong dalam format Rupiah. */}
              {formatCurrency(balance)}
            </p>
          </div>
        </div>

        {/* Ringkasan daftar pos alokasi jika kantong ini mengaktifkan alokasi. */}
        {pocket.has_allocation && (
          <div className="space-y-2 rounded-xl border border-border bg-surface-secondary/45 p-3.5">
            {/* Baris atas ringkasan: jumlah pos dan persentase pembagian. */}
            <div className="flex items-center justify-between text-xs">
              {/* Menampilkan total pos alokasi aktif di kantong ini. */}
              <span className="font-medium text-muted">
                Dana terbagi ke {allocCount} pos alokasi
              </span>
              {/* Menampilkan persentase saldo yang sudah dibagi ke pos alokasi. */}
              <span className="tabular-nums font-semibold text-income-soft-text">
                {formatPercentage(progress)}
              </span>
            </div>
            {/* Jalur batang progres pembagian dana. */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
              {/* Isi batang progres berwarna hijau sesuai persentase. */}
              <div
                className="h-full rounded-full bg-income transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            {/* Pratinjau hingga 3 pos alokasi pertama. */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {/* Membatasi tampilan agar kartu tidak terlalu panjang. */}
              {pocket.allocations.slice(0, 3).map((alloc) => (
                <span
                  key={alloc.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground"
                >
                  {/* Nama pos alokasi. */}
                  <span>{alloc.name}</span>
                  {/* Saldo nominal pos alokasi. */}
                  <span className="tabular-nums text-muted">
                    {formatCurrency(alloc.balance)}
                  </span>
                </span>
              ))}
              {/* Indikator sisa jumlah pos jika lebih dari 3. */}
              {allocCount > 3 && (
                <span className="inline-flex items-center rounded-full px-2 py-1 text-[11px] font-medium text-muted">
                  +{allocCount - 3} lainnya
                </span>
              )}
            </div>
          </div>
        )}

        {/* Baris tombol aksi kantong. */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {/* Kelompok tombol navigasi: rincian dan kelola alokasi. */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Tautan menuju halaman rincian 1 kantong. */}
            <Link
              to={`/pockets/${pocket.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent"
            >
              {/* Label tautan rincian. */}
              <span>Lihat Rincian</span>
              {/* Ikon panah kanan. */}
              <ArrowRight size={13} />
            </Link>

            {/* Tombol kelola/aktifkan alokasi hanya muncul pada kantong yang masih aktif. */}
            {pocket.is_active && (
              <Link
                to={`/pockets/${pocket.id}/allocations`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-accent hover:text-foreground"
              >
                {/* Ikon pengatur pos alokasi. */}
                <SlidersHorizontal size={13} />
                {/* Teks menyesuaikan apakah mode alokasi sudah aktif atau belum. */}
                <span>{pocket.has_allocation ? 'Kelola Alokasi' : 'Aktifkan Alokasi'}</span>
              </Link>
            )}
          </div>

          {/* Kelompok tombol manajemen: ubah identitas dan nonaktifkan/aktifkan. */}
          <div className="flex items-center gap-1.5">
            {/* Membuka modal ubah identitas kantong ini. */}
            <button
              type="button"
              onClick={() => openEditModal(pocket)}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-secondary hover:text-foreground"
            >
              {/* Ikon pensil ubah. */}
              <Pencil size={13} />
              {/* Label tombol ubah. */}
              <span>Ubah</span>
            </button>

            {/* Membuka dialog konfirmasi aktif/nonaktif kantong. */}
            <button
              type="button"
              onClick={() => setConfirmTarget(pocket)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                pocket.is_active
                  ? 'text-muted hover:bg-expense-soft hover:text-expense-soft-text'
                  : 'text-income-soft-text hover:bg-income-soft'
              }`}
            >
              {/* Ikon berubah sesuai status aktif kantong saat ini. */}
              {pocket.is_active ? <PowerOff size={13} /> : <Power size={13} />}
              {/* Label aksi berubah menjadi Nonaktifkan atau Aktifkan. */}
              <span>{pocket.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Struktur utama halaman daftar Kantong & Alokasi.
  return (
    <div className="space-y-6">
      {/* Hero Ringkasan Kantong (Signature Navy) */}
      <section className="ft-navy-vault rounded-2xl p-6 sm:p-8">
        {/* Tata letak kolom di mobile, baris di layar lebar. */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          {/* Blok judul dan total saldo keseluruhan. */}
          <div className="space-y-2">
            {/* Label kecil nama modul. */}
            <p className="text-xs font-medium text-white/70">Kantong &amp; Alokasi</p>
            {/* Judul utama halaman. */}
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Kelola Kantong Keuangan Anda
            </h1>
            {/* Deskripsi singkat fleksibilitas mode kantong. */}
            <p className="max-w-xl text-xs leading-relaxed text-white/75">
              Setiap kantong bebas memilih mode simpel tanpa alokasi atau membagi saldo ke beberapa
              pos alokasi.
            </p>
            {/* Penampilan angka total saldo seluruh kantong aktif. */}
            <div className="pt-2">
              {/* Keterangan angka saldo gabungan. */}
              <p className="text-xs text-white/70">Total Saldo Seluruh Kantong Aktif</p>
              {/* Menampilkan teks 'Memuat...' selama loading atau nominal Rupiah total. */}
              <p className="tabular-nums text-3xl font-bold text-white">
                {loading ? 'Memuat...' : formatCurrency(totalBalance)}
              </p>
            </div>
          </div>

          {/* Tombol utama menambah kantong baru. */}
          <Button
            variant="primary"
            className="h-11 shrink-0 rounded-full px-5 font-semibold"
            onPress={openCreateModal}
          >
            {/* Ikon tambah. */}
            <Plus size={16} />
            {/* Label tombol tambah kantong. */}
            <span>Tambah Kantong</span>
          </Button>
        </div>
      </section>

      {/* Kotak pesan error jika ada kendala. */}
      {errorMessage && (
        <div
          className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-4 py-3 text-sm text-expense-soft-text"
          role="alert"
        >
          {/* Ikon peringatan. */}
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {/* Teks pesan kesalahan. */}
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Daftar Kantong Aktif */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Kepala tabel menampilkan jumlah kantong aktif. */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
          {/* Judul seksi beserta angka jumlah kantong aktif. */}
          <h2 className="text-sm font-bold text-foreground">
            Kantong Aktif ({activePockets.length})
          </h2>
        </div>

        {/* Menangani kondisi loading, daftar kosong, dan daftar berisi kartu kantong. */}
        {loading ? (
          // Tampilan ketika data sedang diambil dari database.
          <div className="py-12 text-center text-sm text-muted">Memuat daftar kantong...</div>
        ) : activePockets.length === 0 ? (
          // Tampilan kosong ketika belum ada kantong aktif.
          <div className="py-12 text-center text-sm text-muted">
            Belum ada kantong aktif. Klik tombol Tambah Kantong untuk memulai.
          </div>
        ) : (
          // Menampilkan seluruh kartu kantong aktif dipisah garis tipis.
          <div className="divide-y divide-border">{activePockets.map(renderPocketCard)}</div>
        )}
      </section>

      {/* Daftar Kantong Nonaktif (tampil hanya bila ada) */}
      {inactivePockets.length > 0 && (
        <section className="ft-ledger-sheet overflow-hidden">
          {/* Kepala tabel menampilkan jumlah kantong nonaktif. */}
          <div className="border-b border-border px-5 py-4 sm:px-6">
            <h2 className="text-sm font-bold text-muted">
              Kantong Nonaktif ({inactivePockets.length})
            </h2>
          </div>
          {/* Daftar kartu kantong nonaktif dipisah garis tipis. */}
          <div className="divide-y divide-border">{inactivePockets.map(renderPocketCard)}</div>
        </section>
      )}

      {/* Modal Tambah / Ubah Kantong */}
      <PocketModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        userId={user?.id}
        editingPocket={editingPocket}
        onSaved={handlePocketSaved}
      />

      {/* Modal Konfirmasi Nonaktifkan / Aktifkan Kantong */}
      <ConfirmModal
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmToggle}
        variant={confirmTarget?.is_active ? 'danger' : 'primary'}
        isLoading={toggling}
        title={
          confirmTarget?.is_active
            ? `Nonaktifkan "${confirmTarget?.name}"?`
            : `Aktifkan kembali "${confirmTarget?.name}"?`
        }
        description={
          confirmTarget?.is_active
            ? 'Kantong nonaktif tidak akan muncul di pilihan transaksi baru maupun total saldo Beranda. Anda bisa mengaktifkannya kembali kapan saja.'
            : 'Kantong ini akan kembali aktif dan dihitung dalam total saldo Beranda.'
        }
        confirmLabel={confirmTarget?.is_active ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
      />
    </div>
  );
}
