// Mengimpor hook React untuk state, memoization (optimasi hitung ulang), dan efek samping.
import { useCallback, useEffect, useMemo, useState } from 'react';
// Mengimpor komponen Link untuk navigasi antar halaman tanpa memuat ulang browser.
import { Link } from 'react-router-dom';
// Mengimpor komponen tombol dari HeroUI v3.
import { Button } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import {
  // Ikon tanda seru untuk pesan error.
  AlertCircle,
  // Ikon segitiga peringatan untuk banner pengingat tenggat.
  AlertTriangle,
  // Ikon panah kanan untuk tautan rincian target.
  ArrowRight,
  // Ikon kalender untuk informasi tenggat tanggal.
  Calendar,
  // Ikon tambah untuk tombol Buat Target.
  Plus,
  // Ikon target untuk tampilan kosong (empty state).
  Target,
} from 'lucide-react';
// Mengimpor helper untuk memilih komponen ikon target dan penerjemah pesan error.
import { getGoalIcon, translatePocketError } from '../../constants/pocketOptions';
// Mengimpor hook autentikasi untuk mendapatkan data user dan profil.
import { useAuth } from '../../context/AuthContext';
// Mengimpor fungsi pengambil daftar target tabungan dari Supabase.
import { fetchGoals } from '../../services/goalService';
// Mengimpor helper pemformat mata uang Rupiah, tanggal, dan persentase.
import { formatCurrency, formatDate, formatPercentage } from '../../utils/formatters';
// Mengimpor komponen modal buat target tabungan baru.
import CreateGoalModal from './CreateGoalModal';

// Daftar pilihan tab filter berdasarkan status target tabungan.
const STATUS_FILTERS = [
  // Menampilkan semua status sekaligus.
  { value: 'all', label: 'Semua' },
  // Hanya menampilkan target yang sedang aktif berjalan.
  { value: 'active', label: 'Berjalan' },
  // Hanya menampilkan target yang sudah berhasil tercapai.
  { value: 'completed', label: 'Tercapai' },
  // Hanya menampilkan target yang dibatalkan.
  { value: 'cancelled', label: 'Dibatalkan' },
];

// Halaman utama daftar seluruh Target Tabungan (rute: /goals).
export default function GoalsPage() {
  // Mengambil data pengguna yang login beserta preferensi profilnya.
  const { user, profile } = useAuth();
  // Menentukan format tampilan tanggal (default DD/MM/YYYY).
  const dateFormat = profile?.date_format || 'DD/MM/YYYY';

  // State daftar seluruh target tabungan milik pengguna.
  const [goals, setGoals] = useState([]);
  // State tab filter status yang sedang aktif dipilih.
  const [statusFilter, setStatusFilter] = useState('all');
  // State penanda apakah data sedang dimuat dari server.
  const [loading, setLoading] = useState(true);
  // State pesan kesalahan jika gagal memuat data.
  const [errorMessage, setErrorMessage] = useState('');
  // State pengontrol buka/tutup modal buat target baru.
  const [createOpen, setCreateOpen] = useState(false);

  // Fungsi untuk memuat seluruh target tabungan milik pengguna dari Supabase.
  const loadGoals = useCallback(async () => {
    // Hentikan jika pengguna belum tersedia.
    if (!user?.id) return;
    // Nyalakan indikator loading.
    setLoading(true);
    // Hapus pesan error lama sebelum request baru.
    setErrorMessage('');
    try {
      // Mengambil data target tabungan dari service goalService.
      const data = await fetchGoals(user.id);
      // Menyimpan daftar target ke dalam state.
      setGoals(data);
    } catch (err) {
      // Menampilkan pesan error dalam Bahasa Indonesia jika gagal memuat.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Mematikan indikator loading setelah selesai.
      setLoading(false);
    }
  }, [user?.id]);

  // Efek untuk memuat data target pertama kali saat halaman dibuka.
  useEffect(() => {
    // Panggil fungsi pemuat daftar target.
    loadGoals();
  }, [loadGoals]);

  // Menyaring daftar target sesuai tab filter status yang dipilih pengguna.
  const filteredGoals = useMemo(() => {
    // Jika memilih tab "Semua", kembalikan seluruh daftar tanpa penyaringan.
    if (statusFilter === 'all') return goals;
    // Selain itu, ambil hanya target dengan status yang cocok.
    return goals.filter((g) => g.status === statusFilter);
  }, [goals, statusFilter]);

  // Menghitung ringkasan total target dana dan total dana yang sudah terkumpul.
  const totals = useMemo(() => {
    // Abaikan target yang sudah dibatalkan dari perhitungan ringkasan.
    const activeAndCompleted = goals.filter((g) => g.status !== 'cancelled');
    // Kembalikan jumlah total target nominal dan dana terkumpul.
    return {
      // Penjumlahan seluruh nominal target yang dihitung.
      targetSum: activeAndCompleted.reduce((s, g) => s + g.target_amount, 0),
      // Penjumlahan seluruh dana yang sudah terkumpul saat ini.
      collectedSum: activeAndCompleted.reduce((s, g) => s + g.current_amount, 0),
    };
  }, [goals]);

  // Mencari target aktif yang memerlukan pengingat dalam aplikasi (mendekati, hari H, atau lewat tenggat).
  const reminders = useMemo(
    () =>
      // Saring hanya target aktif dengan status pengingat tertentu.
      goals.filter(
        (g) =>
          // Harus berstatus masih berjalan.
          g.status === 'active' &&
          // Tipe pengingat mendekati, jatuh tempo hari ini, atau melewati tenggat.
          (g.deadlineInfo.reminderType === 'approaching' ||
            g.deadlineInfo.reminderType === 'due_today' ||
            g.deadlineInfo.reminderType === 'overdue')
      ),
    [goals]
  );

  // Merender antarmuka halaman Daftar Target Tabungan.
  return (
    <div className="space-y-6">
      {/* Bagian hero berwarna navy berisi ringkasan total dana dan tombol Buat Target */}
      <section className="ft-navy-vault rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="space-y-3">
            {/* Judul utama dan deskripsi konsep wadah alokasi */}
            <div>
              {/* Label kategori halaman di atas judul */}
              <p className="text-xs font-medium text-white/70">Target Tabungan</p>
              {/* Judul utama hero */}
              <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                Wujudkan Rencana Finansial Anda
              </h1>
              {/* Penjelasan singkat cara kerja target terikat kantong / pos alokasi */}
              <p className="mt-1 max-w-xl text-xs text-white/75">
                Setiap target terhubung langsung ke kantong pilihan Anda—atau ke pos alokasi khusus
                bila kantong mengaktifkan alokasi.
              </p>
            </div>

            {/* Ringkasan dua angka utama: dana terkumpul dan total target */}
            <div className="flex flex-wrap gap-8 pt-1">
              {/* Kolom pertama: total dana yang sudah terkumpul */}
              <div>
                <p className="text-xs text-white/65">Total Dana Terkumpul</p>
                {/* Angka menggunakan tabular-nums agar lebar digit selalu sejajar */}
                <p className="tabular-nums text-2xl font-bold text-white">
                  {loading ? '—' : formatCurrency(totals.collectedSum)}
                </p>
              </div>
              {/* Kolom kedua: total target dana yang ingin dicapai */}
              <div>
                <p className="text-xs text-white/65">Total Target Dana</p>
                {/* Menampilkan tanda strip saat masih memuat data */}
                <p className="tabular-nums text-2xl font-bold text-white/90">
                  {loading ? '—' : formatCurrency(totals.targetSum)}
                </p>
              </div>
            </div>
          </div>

          {/* Tombol untuk membuka modal pembuatan target tabungan baru */}
          <Button
            data-tour="goals-add-btn"
            variant="primary"
            className="h-11 shrink-0 rounded-full px-5 font-semibold"
            onPress={() => setCreateOpen(true)}
          >
            {/* Ikon tambah di dalam tombol */}
            <Plus size={16} />
            {/* Label tombol */}
            <span>Buat Target</span>
          </Button>
        </div>
      </section>

      {/* Banner pengingat in-app jika ada target yang mendekati atau melewati tenggat waktu */}
      {reminders.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3.5 text-sm text-warning-soft-text">
          {/* Ikon peringatan kuning di sisi kiri banner */}
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          {/* Teks judul dan daftar nama target yang mendekati/lewat tenggat */}
          <div className="space-y-0.5">
            {/* Judul banner pengingat */}
            <p className="font-semibold">Pengingat Tenggat Target Tabungan</p>
            {/* Daftar target yang digabungkan dengan tanda koma */}
            <p className="text-xs leading-relaxed">
              Ada {reminders.length} target yang mendekati atau sudah melewati tenggat waktu (
              {reminders.map((r) => r.name).join(', ')}). Buka rincian target untuk menambah dana
              atau memperbarui tanggal.
            </p>
          </div>
        </div>
      )}

      {/* Banner pesan kesalahan jika pengambilan data dari server gagal */}
      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-4 py-3 text-sm text-expense-soft-text">
          {/* Ikon tanda seru merah */}
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {/* Teks pesan kesalahan */}
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Lembar daftar target tabungan dengan batas garis tipis */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Baris kepala daftar berisi jumlah hasil dan tombol tab filter status */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-sm font-bold text-foreground">
            Daftar Target Tabungan ({filteredGoals.length})
          </h2>

          {/* Tombol pil untuk menyaring target berdasarkan status */}
          <div className="flex flex-wrap gap-1 rounded-full bg-surface-secondary p-1">
            {STATUS_FILTERS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  statusFilter === opt.value
                    ? 'bg-navy text-white shadow-xs'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Isi daftar: loading, kosong, atau baris-baris target tabungan */}
        {loading ? (
          // Tampilan indikator sedang memuat
          <div className="py-16 text-center text-sm text-muted">Memuat target tabungan...</div>
        ) : filteredGoals.length === 0 ? (
          // Tampilan kosong ketika belum ada target pada tab filter ini
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            {/* Wadah ikon bulat/persegi membulat untuk empty state */}
            <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-secondary text-muted">
              {/* Ikon target */}
              <Target size={22} />
            </span>
            {/* Judul kondisi kosong */}
            <p className="text-sm font-semibold text-foreground">Belum ada target tabungan</p>
            {/* Petunjuk singkat langkah berikutnya */}
            <p className="mt-1 text-xs text-muted">
              Klik Buat Target untuk mulai mengumpulkan dana secara terencana.
            </p>
          </div>
        ) : (
          // Menampilkan setiap target tabungan sebagai baris yang dapat diklik
          <div className="divide-y divide-border">
            {filteredGoals.map((goal) => {
              // Mengambil komponen ikon Lucide berdasarkan nama ikon target.
              const GoalIcon = getGoalIcon(goal.icon);
              // Menentukan warna lencana status sesuai status target atau keterlambatan.
              const statusBadgeClass =
                goal.status === 'completed'
                  ? 'bg-income-soft text-income-soft-text'
                  : goal.status === 'cancelled'
                    ? 'bg-surface-secondary text-muted'
                    : goal.deadlineInfo.reminderType === 'overdue'
                      ? 'bg-expense-soft text-expense-soft-text'
                      : 'bg-info-soft text-info-soft-text';
              // Menentukan label teks Bahasa Indonesia untuk status target.
              const statusText =
                goal.status === 'completed'
                  ? 'Tercapai'
                  : goal.status === 'cancelled'
                    ? 'Dibatalkan'
                    : 'Berjalan';

              return (
                // Tautan menuju halaman rincian target (/goals/:id)
                <Link
                  key={goal.id}
                  to={`/goals/${goal.id}`}
                  className="block space-y-3 p-5 transition-colors hover:bg-surface-secondary/40 sm:p-6"
                >
                  {/* Baris informasi utama target di kiri dan angka dana di kanan */}
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      {/* Wadah ikon target dengan warna identitas pilihan pengguna */}
                      <span
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
                        style={{ backgroundColor: goal.color || '#2563EB' }}
                      >
                        <GoalIcon size={20} />
                      </span>

                      <div className="space-y-0.5">
                        {/* Nama target dan lencana status */}
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Judul nama target tabungan */}
                          <h3 className="text-base font-bold text-foreground">{goal.name}</h3>
                          {/* Lencana pil status (Berjalan / Tercapai / Dibatalkan) */}
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass}`}>
                            {statusText}
                          </span>
                        </div>
                        {/* Info tenggat tanggal, sisa waktu, serta nama kantong dan pos alokasi */}
                        <p className="inline-flex flex-wrap items-center gap-2 text-xs text-muted">
                          {/* Tanggal tenggat disertai ikon kalender */}
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={12} />
                            {formatDate(goal.target_date, dateFormat)}
                          </span>
                          {/* Pemisah titik */}
                          <span>·</span>
                          {/* Label sisa hari atau status tenggat */}
                          <span>{goal.deadlineInfo.label}</span>
                          {/* Pemisah titik */}
                          <span>·</span>
                          {/* Nama kantong dan pos alokasi wadah (jika memakai alokasi) */}
                          <span>
                            {goal.pocket?.name || '-'}
                            {goal.allocation?.name
                              ? ` / ${goal.allocation.name}`
                              : ' · Tanpa alokasi'}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Ringkasan dana terkumpul dibandingkan dengan target nominal */}
                    <div className="text-left sm:text-right">
                      {/* Nominal yang sudah terkumpul */}
                      <p className="tabular-nums text-base font-bold text-foreground">
                        {formatCurrency(goal.current_amount)}
                      </p>
                      {/* Total target nominal */}
                      <p className="tabular-nums text-xs text-muted">
                        dari {formatCurrency(goal.target_amount)}
                      </p>
                    </div>
                  </div>

                  {/* Bar visual progres pencapaian target tabungan */}
                  <div className="space-y-1.5">
                    {/* Latar belakang track batang progres */}
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-secondary">
                      {/* Batang isi progres berwarna hijau saat selesai, biru saat berjalan */}
                      <div
                        className={`h-full rounded-full transition-all ${
                          goal.status === 'completed' ? 'bg-income' : 'bg-accent'
                        }`}
                        // Mengatur lebar batang progres sesuai persentase pencapaian.
                        style={{ width: `${goal.progressPercent}%` }}
                      />
                    </div>
                    {/* Baris teks persentase progres dan ajakan lihat rincian */}
                    <div className="flex items-center justify-between text-xs">
                      {/* Persentase progres dalam format angka Indonesia */}
                      <span className="tabular-nums font-semibold text-foreground">
                        {formatPercentage(goal.progressPercent)}
                      </span>
                      {/* Teks penanda bahwa baris ini bisa diklik untuk melihat detail */}
                      <span className="inline-flex items-center gap-1 font-semibold text-accent">
                        Lihat Rincian
                        {/* Ikon panah kanan */}
                        <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal untuk membuat Target Tabungan baru */}
      <CreateGoalModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        userId={user?.id}
        onSaved={loadGoals}
      />
    </div>
  );
}
