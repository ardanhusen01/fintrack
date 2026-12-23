// Mengimpor hook React untuk state, memoization fungsi, dan efek samping.
import { useCallback, useEffect, useState } from 'react';
// Mengimpor Link, hook navigasi, dan hook pembaca parameter URL (id target).
import { Link, useNavigate, useParams } from 'react-router-dom';
// Mengimpor komponen tombol dan modal dari HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import {
  // Ikon tanda seru untuk pesan error.
  AlertCircle,
  // Ikon segitiga peringatan untuk modal penolakan penyelesaian target.
  AlertTriangle,
  // Ikon panah kiri untuk tautan kembali.
  ArrowLeft,
  // Ikon kalender untuk tanggal tenggat target.
  Calendar,
  // Ikon centang dalam lingkaran untuk aksi Selesaikan target.
  CheckCircle2,
  // Ikon pensil untuk tombol Ubah Target.
  Pencil,
  // Ikon plus untuk tombol Tambah Dana.
  Plus,
  // Ikon dompet untuk informasi kantong dan wadah alokasi.
  Wallet,
} from 'lucide-react';
// Mengimpor modal konfirmasi dan popup informasi (pengganti window.alert dan window.confirm).
import ConfirmModal from '../../components/ui/ConfirmModal';
// Mengimpor modal selebrasi khusus saat target berhasil diselesaikan (100% selesai).
import GoalCelebrationModal from '../../components/goals/GoalCelebrationModal';
// Mengimpor helper ikon target dan penerjemah pesan error.
import { getGoalIcon, translatePocketError } from '../../constants/pocketOptions';
// Mengimpor hook autentikasi untuk mengambil data user dan profil.
import { useAuth } from '../../context/AuthContext';
// Mengimpor fungsi pengambil rincian target dan RPC penyelesaian target.
import { completeGoal, fetchGoalById } from '../../services/goalService';
// Mengimpor helper pemformat mata uang Rupiah, tanggal, dan persentase.
import { formatCurrency, formatDate, formatPercentage } from '../../utils/formatters';
// Mengimpor modal untuk menyetor dana tambahan ke target tabungan.
import AddGoalContributionModal from './AddGoalContributionModal';
// Mengimpor modal untuk mengubah data target tabungan.
import CreateGoalModal from './CreateGoalModal';

// Halaman rincian 1 Target Tabungan (rute: /goals/:id).
export default function GoalDetailPage() {
  // Mengambil parameter id target dari URL dan menamainya goalId.
  const { id: goalId } = useParams();
  // Hook untuk berpindah halaman secara terprogram.
  const navigate = useNavigate();
  // Mengambil data pengguna yang login beserta preferensi profilnya.
  const { user, profile } = useAuth();
  // Format tanggal sesuai preferensi pengguna (default DD/MM/YYYY).
  const dateFormat = profile?.date_format || 'DD/MM/YYYY';

  // State objek data lengkap target tabungan beserta riwayat setorannya.
  const [goal, setGoal] = useState(null);
  // State penanda apakah halaman sedang memuat data dari Supabase.
  const [loading, setLoading] = useState(true);
  // State pesan kesalahan untuk ditampilkan pada banner error.
  const [errorMessage, setErrorMessage] = useState('');

  // State pembuka modal Tambah Dana.
  const [contribOpen, setContribOpen] = useState(false);
  // State pembuka modal Ubah Target.
  const [editOpen, setEditOpen] = useState(false);
  // State pembuka modal konfirmasi menyelesaikan target secara manual.
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  // State pembuka modal peringatan bila dana/saldo terkait belum cukup untuk menyelesaikan target.
  const [insufficientModalOpen, setInsufficientModalOpen] = useState(false);
  // State loading ketika proses ubah status ke Tercapai sedang berjalan.
  const [completing, setCompleting] = useState(false);

  // State popup ucapan selamat ketika Target Tercapai (100% atau diselesaikan).
  const [achievedPopupOpen, setAchievedPopupOpen] = useState(false);
  // State popup peringatan saat Target Belum Tercapai melewati tenggat waktu.
  const [unachievedPopupOpen, setUnachievedPopupOpen] = useState(false);
  // Penanda agar popup pengingat keterlambatan hanya muncul otomatis satu kali.
  const [shownUnachievedOnce, setShownUnachievedOnce] = useState(false);

  // Fungsi untuk memuat detail lengkap target tabungan dari Supabase.
  const loadGoal = useCallback(async () => {
    // Hentikan bila userId atau goalId belum tersedia.
    if (!user?.id || !goalId) return;
    // Nyalakan indikator loading.
    setLoading(true);
    // Bersihkan pesan error lama.
    setErrorMessage('');
    try {
      // Mengambil detail target beserta relasi kantong, alokasi, dan riwayat setoran.
      const result = await fetchGoalById(user.id, goalId);
      // Jika target tidak ditemukan di database, arahkan kembali ke halaman daftar target.
      if (!result) {
        navigate('/goals', { replace: true });
        return;
      }
      // Simpan data target ke state.
      setGoal(result);
    } catch (err) {
      // Tampilkan pesan error berbahasa Indonesia jika gagal memuat data.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan indikator loading setelah proses selesai.
      setLoading(false);
    }
  }, [user?.id, goalId, navigate]);

  // Efek untuk memuat data target pertama kali saat halaman dibuka atau id berubah.
  useEffect(() => {
    // Panggil fungsi pemuat rincian target.
    loadGoal();
  }, [loadGoal]);

  // Efek untuk memunculkan popup "Target Belum Tercapai" otomatis satu kali jika sudah lewat tenggat.
  useEffect(() => {
    if (
      goal &&
      goal.status === 'active' &&
      goal.deadlineInfo?.reminderType === 'overdue' &&
      !shownUnachievedOnce
    ) {
      // Membuka modal peringatan keterlambatan.
      setUnachievedPopupOpen(true);
      // Menandai bahwa popup sudah pernah ditampilkan pada kunjungan ini.
      setShownUnachievedOnce(true);
    }
  }, [goal, shownUnachievedOnce]);

  // Fungsi callback yang dipanggil setelah setoran dana berhasil dilakukan.
  const handleContributed = async (result) => {
    // Muat ulang data target agar saldo terkumpul dan riwayat setoran terbarui.
    await loadGoal();
    // Jika setoran membuat target mencapai 100%, tampilkan popup Target Tercapai.
    if (result?.status === 'completed') {
      setAchievedPopupOpen(true);
    }
  };

  // Memeriksa kecukupan dana terkumpul dan saldo nyata sebelum membuka konfirmasi selesai.
  const handleRequestComplete = () => {
    // Pastikan objek target sudah termuat.
    if (!goal) return;
    // Ambil nilai terkecil antara dana tercatat di target dan saldo nyata wadah terkait.
    const linked = Number(goal.linkedBalance ?? 0);
    // Dana efektif yang benar-benar siap digunakan untuk menyelesaikan target.
    const effective = Math.min(goal.current_amount, linked);
    // Jika dana belum memenuhi target nominal, tampilkan modal peringatan HeroUI dan batalkan.
    if (effective < goal.target_amount) {
      // Buka modal penolakan lengkap dengan rincian kekurangan dana.
      setInsufficientModalOpen(true);
      // Hentikan agar dialog konfirmasi selesai tidak terbuka.
      return;
    }
    // Jika sudah mencukupi, buka dialog konfirmasi akhir.
    setConfirmCompleteOpen(true);
  };

  // Fungsi untuk menandai target tabungan selesai (Tercapai) melalui RPC backend yang tervalidasi.
  const handleConfirmComplete = async () => {
    // Pastikan data target dan pengguna tersedia.
    if (!goal || !user?.id) return;
    // Aktifkan indikator loading pada tombol konfirmasi.
    setCompleting(true);
    // Bersihkan error lama sebelum memanggil RPC.
    setErrorMessage('');
    try {
      // Panggil RPC complete_goal agar backend ikut memvalidasi saldo & dana terkumpul.
      await completeGoal(goal.id);
      // Tutup dialog konfirmasi.
      setConfirmCompleteOpen(false);
      // Muat ulang rincian target terbaru (progress bar otomatis 100%).
      await loadGoal();
      // Tampilkan popup ucapan selamat Target Tercapai.
      setAchievedPopupOpen(true);
    } catch (err) {
      // Tutup modal konfirmasi terlebih dahulu.
      setConfirmCompleteOpen(false);
      // Tampilkan pesan error yang diterjemahkan dari validasi backend.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan indikator loading.
      setCompleting(false);
    }
  };

  // Menampilkan status loading sebelum data target selesai dimuat.
  if (loading) {
    return (
      <div className="ft-ledger-sheet py-16 text-center text-sm text-muted">
        Memuat rincian target tabungan...
      </div>
    );
  }

  // Jangan render apapun jika data target tidak tersedia (sedang redirect).
  if (!goal) return null;

  // Mengambil komponen ikon Lucide berdasarkan nama ikon target.
  const GoalIcon = getGoalIcon(goal.icon);
  // Saldo nyata wadah terkait (pos alokasi jika ada, atau saldo kantong jika tanpa alokasi).
  const linkedBalance = Number(goal.linkedBalance ?? 0);
  // Dana efektif yang tersedia untuk menyelesaikan target.
  const effectiveAmount = Math.min(goal.current_amount, linkedBalance);
  // Kekurangan dana untuk modal peringatan apabila belum mencapai target nominal.
  const completionShortfall = Math.max(0, goal.target_amount - effectiveAmount);
  // Persentase progress bar wajib 100% penuh ketika status sudah completed.
  const displayProgress = goal.status === 'completed' ? 100 : goal.progressPercent;
  // Menghitung sisa nominal yang masih dibutuhkan agar target tercapai (minimal Rp 0).
  const remainingTarget =
    goal.status === 'completed' ? 0 : Math.max(0, goal.target_amount - goal.current_amount);

  // Merender tampilan lengkap halaman Rincian Target Tabungan.
  return (
    <div className="space-y-6">
      {/* Tautan navigasi kembali ke halaman daftar target */}
      <Link
        to="/goals"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
      >
        {/* Ikon panah kiri */}
        <ArrowLeft size={16} />
        {/* Teks label tautan kembali */}
        <span>Kembali ke Target Tabungan</span>
      </Link>

      {/* Banner pesan kesalahan jika terjadi error saat memuat atau mengubah data */}
      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-4 py-3 text-sm text-expense-soft-text">
          {/* Ikon peringatan merah */}
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {/* Teks pesan error */}
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Bagian Hero Navy berisi info target, progres tabungan, dan tombol aksi */}
      <section className="ft-navy-vault rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="flex-1 space-y-5">
            {/* Baris ikon target, nama, lencana tenggat waktu, dan deskripsi */}
            <div className="flex flex-wrap items-center gap-3.5">
              {/* Kotak ikon target berwarna sesuai pilihan pengguna */}
              <span
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 text-white"
                style={{ backgroundColor: goal.color || '#2563EB' }}
              >
                {/* Komponen ikon target */}
                <GoalIcon size={22} />
              </span>
              {/* Kontainer teks judul, lencana tenggat, dan deskripsi */}
              <div>
                {/* Baris judul target dan lencana tanggal */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Nama target tabungan */}
                  <h1 className="text-2xl font-bold text-white">{goal.name}</h1>
                  {/* Lencana sisa waktu dan tanggal tenggat target */}
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-white">
                    {/* Ikon kalender kecil */}
                    <Calendar size={11} />
                    {/* Teks label sisa hari beserta tanggal format lokal */}
                    <span>
                      {goal.deadlineInfo.label} · {formatDate(goal.target_date, dateFormat)}
                    </span>
                  </span>
                </div>
                {/* Tampilkan deskripsi motivasi jika diisi oleh pengguna */}
                {goal.description && (
                  <p className="mt-1 text-xs text-white/75">{goal.description}</p>
                )}
              </div>
            </div>

            {/* Ringkasan nominal terkumpul, target nominal, dan bar progres */}
            <div className="space-y-2.5">
              {/* Baris nominal dana terkumpul dan target nominal */}
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                {/* Sisi kiri: dana yang telah terkumpul */}
                <div>
                  <p className="text-xs text-white/70">Dana Terkumpul</p>
                  {/* Angka besar menggunakan tabular-nums */}
                  <p className="tabular-nums text-3xl font-bold text-white">
                    {formatCurrency(goal.current_amount)}
                  </p>
                </div>
                {/* Sisi kanan: target nominal akhir */}
                <div className="text-left sm:text-right">
                  <p className="text-xs text-white/70">Target Nominal</p>
                  {/* Nominal target diformat Rupiah */}
                  <p className="tabular-nums text-xl font-bold text-white/90">
                    {formatCurrency(goal.target_amount)}
                  </p>
                </div>
              </div>

              {/* Track dan batang isi progres target tabungan */}
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                {/* Batang berwarna hijau jika tercapai, biru jika masih berjalan */}
                <div
                  className={`h-full rounded-full transition-all ${
                    goal.status === 'completed' ? 'bg-[#16A36A]' : 'bg-[#3B82F6]'
                  }`}
                  // Mengatur panjang bar sesuai persentase pencapaian (100% saat completed).
                  style={{ width: `${displayProgress}%` }}
                />
              </div>

              {/* Informasi persentase progres dan sisa nominal target */}
              <div className="flex flex-wrap justify-between gap-2 text-xs text-white/80">
                {/* Teks persentase pencapaian */}
                <span className="tabular-nums font-semibold">
                  Progres: {formatPercentage(displayProgress)}
                </span>
                {/* Teks keterangan sisa dana atau status tercapai penuh */}
                <span className="tabular-nums">
                  {goal.status === 'completed'
                    ? 'Target sudah tercapai penuh'
                    : `Sisa target: ${formatCurrency(remainingTarget)}`}
                </span>
              </div>
            </div>
          </div>

          {/* Kumpulan tombol aksi di sisi kanan hero */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Tombol Tambah Dana hanya muncul jika target masih berstatus aktif */}
            {goal.status === 'active' && (
              <Button
                variant="primary"
                className="rounded-full px-5 font-semibold"
                onPress={() => setContribOpen(true)}
              >
                {/* Ikon plus pada tombol Tambah Dana */}
                <Plus size={15} />
                {/* Teks label tombol */}
                <span>Tambah Dana</span>
              </Button>
            )}

            {/* Tombol untuk membuka modal Ubah Target */}
            <Button
              variant="ghost"
              className="rounded-full border border-white/20 bg-white/10 px-4 font-semibold text-white hover:bg-white/15"
              onPress={() => setEditOpen(true)}
            >
              {/* Ikon pensil pada tombol Ubah Target */}
              <Pencil size={15} />
              {/* Teks label tombol */}
              <span>Ubah Target</span>
            </Button>

            {/* Tombol Selesaikan hanya tampil selama target masih berjalan */}
            {goal.status === 'active' && (
              <Button
                variant="ghost"
                className="rounded-full border border-white/20 bg-white/10 px-4 font-semibold text-white hover:bg-white/15"
                onPress={handleRequestComplete}
              >
                {/* Ikon centang lingkaran pada tombol Selesaikan */}
                <CheckCircle2 size={15} />
                {/* Teks label tombol */}
                <span>Selesaikan</span>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Lembar rincian relasi Kantong/Alokasi dan daftar riwayat setoran dana */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Baris info kantong dan pos alokasi yang terikat dengan target ini */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-secondary/40 px-5 py-4 sm:px-6">
          {/* Nama kantong dan nama pos alokasi wadah */}
          <div className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
            {/* Ikon dompet berwarna aksen */}
            <Wallet size={14} className="text-accent" />
            {/* Label pasangan kantong dan wadah alokasi (atau keterangan tanpa alokasi) */}
            <span>
              Kantong: <strong>{goal.pocket?.name || '-'}</strong> · Wadah:{' '}
              <strong>
                {goal.allocation?.name || 'Langsung di Kantong (Tanpa Alokasi)'}
              </strong>
            </span>
          </div>
          {/* Lencana yang menampilkan saldo nyata wadah terkait */}
          <span className="tabular-nums rounded-full bg-income-soft px-3 py-1 text-[11px] font-semibold text-income-soft-text">
            Saldo Terkait: {formatCurrency(linkedBalance)}
          </span>
        </div>

        {/* Bagian tabel/daftar riwayat setoran dana */}
        <div className="p-5 sm:p-6">
          {/* Judul daftar beserta jumlah transaksi setoran */}
          <h2 className="mb-4 text-sm font-bold text-foreground">
            Riwayat Setoran Dana ({goal.contributions.length})
          </h2>

          {goal.contributions.length === 0 ? (
            // Tampilan kosong jika belum pernah ada setoran ke target ini
            <div className="rounded-xl border border-dashed border-border bg-surface-secondary/40 px-4 py-10 text-center text-xs text-muted">
              Belum ada setoran dana ke target tabungan ini.
            </div>
          ) : (
            // Menampilkan seluruh baris riwayat setoran dari yang terbaru
            <div className="divide-y divide-border">
              {goal.contributions.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  {/* Informasi sumber dana, tanggal setoran, dan catatan opsional */}
                  <div className="space-y-0.5">
                    {/* Nama kantong asal dan pos alokasi sumber jika ada */}
                    <p className="text-sm font-semibold text-foreground">
                      Dari {item.sourcePocketName}
                      {item.sourceAllocationName && item.sourceAllocationName !== 'Tanpa alokasi'
                        ? ` · ${item.sourceAllocationName}`
                        : ''}
                    </p>
                    {/* Tanggal transaksi setoran dan catatan tambahan */}
                    <p className="text-xs text-muted">
                      {formatDate(item.contribution_date, dateFormat)}
                      {item.notes ? ` · ${item.notes}` : ''}
                    </p>
                  </div>

                  {/* Nominal setoran berwarna hijau dengan tanda plus */}
                  <p className="tabular-nums text-sm font-bold text-income">
                    +{formatCurrency(item.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Modal Tambah Dana Target */}
      <AddGoalContributionModal
        isOpen={contribOpen}
        onClose={() => setContribOpen(false)}
        userId={user?.id}
        goal={goal}
        onContributed={handleContributed}
      />

      {/* Modal Ubah atribut Target */}
      <CreateGoalModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        userId={user?.id}
        editingGoal={goal}
        onSaved={loadGoal}
      />

      {/* Modal konfirmasi sebelum menyelesaikan target secara manual */}
      <ConfirmModal
        isOpen={confirmCompleteOpen}
        onClose={() => setConfirmCompleteOpen(false)}
        onConfirm={handleConfirmComplete}
        isLoading={completing}
        variant="primary"
        title="Selesaikan Target Tabungan Ini?"
        description={
          goal.allocation_id
            ? 'Status target akan diubah menjadi Tercapai dan kunci transaksi pada pos alokasi wadahnya akan dilepas.'
            : 'Status target akan diubah menjadi Tercapai dengan progres penuh 100%.'
        }
        confirmLabel="Ya, Selesaikan"
      />

      {/* Modal peringatan HeroUI jika dana/saldo terkait belum mencapai nominal target */}
      <Modal.Backdrop
        isOpen={insufficientModalOpen}
        onOpenChange={(open) => {
          // Tutup modal peringatan bila pengguna klik luar atau tekan Escape.
          if (!open) setInsufficientModalOpen(false);
        }}
      >
        {/* Wadah modal peringatan dana belum cukup. */}
        <Modal.Container>
          {/* Kotak dialog ukuran sedang. */}
          <Modal.Dialog className="sm:max-w-md">
            {/* Tombol silang penutup modal. */}
            <Modal.CloseTrigger />
            {/* Kepala modal berisi ikon peringatan dan judul jelas. */}
            <Modal.Header>
              <div className="flex items-start gap-3">
                {/* Badge ikon segitiga peringatan berwarna kuning amber. */}
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning-soft-text">
                  <AlertTriangle size={20} />
                </span>
                {/* Judul dan penjelasan singkat alasan penolakan. */}
                <div className="space-y-1">
                  <Modal.Heading>Target Belum Dapat Diselesaikan</Modal.Heading>
                  <p className="text-xs leading-relaxed text-muted">
                    Dana terkumpul atau saldo wadah terkait belum memenuhi nominal target yang
                    ditetapkan.
                  </p>
                </div>
              </div>
            </Modal.Header>

            {/* Ringkasan angka Target, Dana Saat Ini, dan Kekurangan Dana. */}
            <Modal.Body>
              <div className="divide-y divide-border rounded-xl border border-border bg-surface-secondary/45 px-4 text-sm">
                {/* Baris nominal target keseluruhan. */}
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-muted">Target Nominal</span>
                  <span className="tabular-nums font-bold text-foreground">
                    {formatCurrency(goal.target_amount)}
                  </span>
                </div>
                {/* Baris dana saat ini (terkecil antara dana tercatat & saldo nyata). */}
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-muted">Dana Saat Ini</span>
                  <span className="tabular-nums font-bold text-foreground">
                    {formatCurrency(effectiveAmount)}
                  </span>
                </div>
                {/* Baris kekurangan dana berwarna merah tegas. */}
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-muted">Kekurangan</span>
                  <span className="tabular-nums font-bold text-expense">
                    {formatCurrency(completionShortfall)}
                  </span>
                </div>
              </div>

              {/* Catatan kecil jika saldo wadah nyata lebih kecil daripada dana yang tercatat. */}
              {linkedBalance < goal.current_amount && (
                <p className="mt-2.5 text-[11px] leading-relaxed text-warning-soft-text">
                  Saldo nyata di {goal.allocation_id ? 'pos alokasi' : 'kantong'} terkait saat ini (
                  {formatCurrency(linkedBalance)}) lebih kecil daripada dana tercatat (
                  {formatCurrency(goal.current_amount)}).
                </p>
              )}
            </Modal.Body>

            {/* Tombol aksi di footer: Tutup atau langsung buka modal Tambah Dana. */}
            <Modal.Footer>
              <div className="flex w-full gap-2.5">
                {/* Tombol menutup modal peringatan. */}
                <Button
                  variant="secondary"
                  className="flex-1 rounded-xl font-medium"
                  onPress={() => setInsufficientModalOpen(false)}
                >
                  Tutup
                </Button>
                {/* Tombol pintas untuk langsung menambah dana ke target ini. */}
                <Button
                  variant="primary"
                  className="flex-1 rounded-xl font-semibold"
                  onPress={() => {
                    // Tutup modal peringatan dulu lalu buka modal setor dana.
                    setInsufficientModalOpen(false);
                    setContribOpen(true);
                  }}
                >
                  Tambah Dana
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      {/* Modal selebrasi meriah namun berkelas saat Target berhasil diselesaikan */}
      <GoalCelebrationModal
        isOpen={achievedPopupOpen}
        onClose={() => setAchievedPopupOpen(false)}
        goal={goal}
      />

      {/* Popup pengingat ketika Target Belum Tercapai sudah melewati tenggat */}
      <ConfirmModal
        isOpen={unachievedPopupOpen}
        onClose={() => setUnachievedPopupOpen(false)}
        onConfirm={() => {
          // Tutup popup peringatan lalu langsung buka modal ubah target untuk memperpanjang tenggat.
          setUnachievedPopupOpen(false);
          setEditOpen(true);
        }}
        variant="warning"
        title="Target Belum Tercapai"
        description="Target belum tercapai. Kamu dapat memperbarui tenggat waktu atau melanjutkan menabung."
        cancelLabel="Lanjutkan Nanti"
        confirmLabel="Perbarui Tenggat"
      />
    </div>
  );
}
