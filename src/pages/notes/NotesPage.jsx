// Mengimpor hook React untuk state, memoization (optimasi hitung ulang), dan efek samping.
import { useCallback, useEffect, useMemo, useState } from 'react';
// Mengimpor komponen Link dan hook navigasi dari react-router-dom.
import { Link, useNavigate } from 'react-router-dom';
// Mengimpor komponen tombol dari HeroUI v3.
import { Button } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import {
  // Ikon tanda seru untuk pesan error.
  AlertCircle,
  // Ikon panah kanan untuk tombol Lihat Rincian.
  ArrowRight,
  // Ikon kalender untuk informasi periode catatan.
  Calendar,
  // Ikon buku catatan untuk tampilan kosong (empty state).
  NotebookPen,
  // Ikon pensil untuk tombol Ubah catatan.
  Pencil,
  // Ikon plus untuk tombol Buat Catatan.
  Plus,
  // Ikon kaca pembesar untuk kolom pencarian.
  Search,
  // Ikon tempat sampah untuk tombol Hapus catatan.
  Trash2,
} from 'lucide-react';
// Mengimpor modal konfirmasi hapus seragam (Soft Delete 30 hari vs Hapus Permanen).
import DeleteConfirmModal from '../../components/ui/DeleteConfirmModal';
// Mengimpor kelas CSS standar input agar seragam dengan halaman lain.
import { TX_INPUT_CLASS } from '../../components/transactions/TransactionFormModal';
// Mengimpor penerjemah pesan error database ke Bahasa Indonesia.
import { translatePocketError } from '../../constants/pocketOptions';
// Mengimpor hook autentikasi untuk mengakses data user dan profil.
import { useAuth } from '../../context/AuthContext';
// Mengimpor hook notifikasi toast global.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor fungsi hapus dan pengambil daftar catatan keuangan dari Supabase.
import { fetchFinancialNotes } from '../../services/noteService';
// Mengimpor helper soft delete, restore (Undo), dan hapus permanen catatan.
import { hardDeleteNote, restoreNote, softDeleteNote } from '../../services/trashService';
// Mengimpor helper pemformat mata uang Rupiah dan tanggal.
import { formatCurrency, formatDate } from '../../utils/formatters';

// Halaman utama daftar Pencatatan Keuangan Terpisah (rute: /notes).
export default function NotesPage() {
  // Hook untuk berpindah halaman secara terprogram.
  const navigate = useNavigate();
  // Mengambil informasi pengguna yang login beserta preferensi profilnya.
  const { user, profile } = useAuth();
  // Mengambil helper toast global.
  const { showFeedback } = useFeedback();
  // Menentukan format tanggal aktif pengguna (default DD/MM/YYYY).
  const dateFormat = profile?.date_format || 'DD/MM/YYYY';

  // State daftar seluruh catatan keuangan milik pengguna.
  const [notes, setNotes] = useState([]);
  // State penanda apakah data catatan sedang dimuat dari server.
  const [loading, setLoading] = useState(true);
  // State pesan error untuk ditampilkan pada banner peringatan.
  const [errorMessage, setErrorMessage] = useState('');
  // State kata kunci pencarian judul atau deskripsi catatan.
  const [searchQuery, setSearchQuery] = useState('');
  // State filter bulan/tahun periode catatan (format YYYY-MM).
  const [monthFilter, setMonthFilter] = useState('');
  // State objek catatan yang sedang dipilih untuk dihapus (null jika dialog tertutup).
  const [deleteTarget, setDeleteTarget] = useState(null);
  // State loading ketika proses penghapusan catatan sedang berjalan.
  const [deleting, setDeleting] = useState(false);

  // Fungsi untuk memuat seluruh catatan keuangan milik pengguna dari Supabase.
  const loadNotes = useCallback(async () => {
    // Hentikan bila pengguna belum tersedia.
    if (!user?.id) return;
    // Nyalakan indikator loading.
    setLoading(true);
    // Hapus pesan error lama sebelum request baru.
    setErrorMessage('');
    try {
      // Mengambil daftar catatan beserta ringkasan nominalnya dari noteService.
      const data = await fetchFinancialNotes(user.id);
      // Simpan hasilnya ke state.
      setNotes(data);
    } catch (err) {
      // Tampilkan pesan error berbahasa Indonesia bila gagal memuat.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan indikator loading setelah selesai.
      setLoading(false);
    }
  }, [user?.id]);

  // Efek untuk memuat data catatan pertama kali saat halaman dibuka.
  useEffect(() => {
    // Panggil fungsi pemuat daftar catatan.
    loadNotes();
  }, [loadNotes]);

  // Menyaring daftar catatan berdasarkan kata kunci pencarian dan filter bulan/tahun.
  const filteredNotes = useMemo(() => {
    // Ubah kata kunci pencarian ke huruf kecil tanpa spasi tepi.
    const q = searchQuery.trim().toLowerCase();
    // Kembalikan catatan yang lolos seluruh kriteria filter.
    return notes.filter((note) => {
      // Jika pengguna mengisi kotak pencarian, cocokkan ke judul atau deskripsi.
      if (q) {
        // Gabungkan judul dan deskripsi menjadi satu teks huruf kecil.
        const hay = `${note.title} ${note.description || ''}`.toLowerCase();
        // Sembunyikan catatan jika tidak mengandung kata kunci.
        if (!hay.includes(q)) return false;
      }
      // Jika filter bulan dipilih, pastikan awal atau akhir periode berada di bulan tersebut.
      if (monthFilter) {
        // Cek apakah tanggal mulai berada di bulan/tahun pilihan.
        const startsWithMonth = String(note.period_start || '').startsWith(monthFilter);
        // Cek apakah tanggal selesai berada di bulan/tahun pilihan.
        const endsWithMonth = String(note.period_end || '').startsWith(monthFilter);
        // Sembunyikan jika kedua tanggal tidak cocok dengan filter bulan.
        if (!startsWithMonth && !endsWithMonth) return false;
      }
      // Tampilkan catatan jika lolos semua pengecekan.
      return true;
    });
  }, [notes, searchQuery, monthFilter]);

  // Memindahkan catatan ke Tempat Sampah (retensi 30 hari) dengan tombol cepat Urungkan.
  const handleSoftDelete = async () => {
    if (!deleteTarget || !user?.id) return;
    const target = deleteTarget;
    setDeleting(true);
    try {
      await softDeleteNote(user.id, target.id);
      setDeleteTarget(null);
      await loadNotes();
      showFeedback({
        title: 'Catatan dipindahkan ke Sampah',
        description: `"${target.title}" disimpan 30 hari sebelum dihapus permanen.`,
        variant: 'delete',
        actionLabel: 'Urungkan',
        onAction: async () => {
          try {
            await restoreNote(user.id, target.id);
            await loadNotes();
            showFeedback({ title: 'Catatan dipulihkan', variant: 'success' });
          } catch (err) {
            showFeedback({ title: 'Gagal memulihkan catatan', description: translatePocketError(err), variant: 'error' });
          }
        },
      });
    } catch (err) {
      setErrorMessage(translatePocketError(err));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // Menghapus catatan secara permanen setelah pengguna mencentang konfirmasi.
  const handlePermanentDelete = async () => {
    if (!deleteTarget || !user?.id) return;
    setDeleting(true);
    try {
      await hardDeleteNote(user.id, deleteTarget.id);
      showFeedback({
        title: 'Catatan dihapus permanen',
        description: `Catatan "${deleteTarget.title}" tidak dapat dikembalikan.`,
        variant: 'delete',
      });
      setDeleteTarget(null);
      await loadNotes();
    } catch (err) {
      setErrorMessage(translatePocketError(err));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // Merender antarmuka halaman Daftar Pencatatan Keuangan.
  return (
    <div className="space-y-6">
      {/* Bagian header berwarna navy dengan penjelasan dan tombol Buat Catatan */}
      <section className="ft-navy-vault rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="space-y-2">
            {/* Lencana informasi bahwa modul ini terpisah dari saldo utama */}
            <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
              Tidak memengaruhi saldo Kantong &amp; Alokasi
            </span>
            {/* Judul halaman Pencatatan */}
            <h1 className="text-2xl font-bold text-white sm:text-3xl">Pencatatan</h1>
            {/* Deskripsi singkat tujuan modul pencatatan terpisah */}
            <p className="max-w-xl text-xs leading-relaxed text-white/75">
              Simpan rencana anggaran, rekap keluarga, atau catatan pengeluaran khusus secara
              terpisah tanpa mengubah saldo kantong utama Anda.
            </p>
          </div>

          {/* Tombol utama untuk berpindah ke halaman pembuatan catatan baru */}
          <Button
            data-tour="notes-add-btn"
            variant="primary"
            className="h-11 shrink-0 rounded-full px-5 font-semibold"
            onPress={() => navigate('/notes/new')}
          >
            {/* Ikon tambah */}
            <Plus size={16} />
            {/* Label tombol */}
            <span>Buat Catatan</span>
          </Button>
        </div>
      </section>

      {/* Banner pesan error jika pengambilan atau penghapusan data gagal */}
      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-4 py-3 text-sm text-expense-soft-text">
          {/* Ikon peringatan merah */}
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {/* Teks pesan kesalahan */}
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Lembar daftar catatan keuangan */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Baris kontrol pencarian kata kunci dan filter bulan/tahun */}
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4 sm:p-5">
          {/* Kolom input pencarian teks dengan ikon kaca pembesar di dalam sisi kiri */}
          <div className="relative min-w-[220px] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute inset-y-0 left-3 my-auto text-muted"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul atau deskripsi catatan..."
              className={`${TX_INPUT_CLASS} pl-9`}
            />
          </div>

          {/* Input pemilih bulan dan tahun untuk menyaring periode catatan */}
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter bulan dan tahun catatan"
            className="rounded-xl border border-border bg-field-background px-3 py-2.5 text-sm text-foreground"
          />

          {/* Tombol reset filter bulan hanya tampil jika filter sedang aktif */}
          {monthFilter && (
            <Button
              variant="ghost"
              size="sm"
              className="rounded-xl text-muted"
              onPress={() => setMonthFilter('')}
            >
              Semua Bulan
            </Button>
          )}
        </div>

        {/* Konten daftar: loading, tampilan kosong, atau baris-baris catatan */}
        {loading ? (
          <div className="py-16 text-center text-sm text-muted">Memuat daftar catatan...</div>
        ) : filteredNotes.length === 0 ? (
          // Tampilan kosong ketika belum ada catatan atau hasil filter nihil
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          {/* Wadah ikon untuk tampilan kosong */}
            <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-secondary text-muted">
              {/* Ikon buku catatan */}
              <NotebookPen size={22} />
            </span>
            {/* Judul kondisi kosong */}
            <p className="text-sm font-semibold text-foreground">Belum ada catatan keuangan</p>
            {/* Petunjuk singkat untuk membuat catatan pertama */}
            <p className="mt-1 text-xs text-muted">
              Klik tombol Buat Catatan untuk mulai merencanakan atau merekap anggaran terpisah.
            </p>
          </div>
        ) : (
          // Daftar seluruh catatan yang dipisahkan garis tipis
          <div className="divide-y divide-border">
            {filteredNotes.map((note) => (
              <div
                key={note.id}
                className="space-y-4 p-5 transition-colors hover:bg-surface-secondary/35 sm:p-6"
              >
                {/* Baris atas kartu: metadata catatan di kiri dan 3 ringkasan angka di kanan */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  {/* Blok kiri: judul, rentang tanggal, jumlah item, dan deskripsi */}
                  <div className="space-y-1">
                    {/* Judul catatan */}
                    <h2 className="text-base font-bold text-foreground">{note.title}</h2>
                    {/* Rentang tanggal periode dan jumlah total item di dalam catatan */}
                    <p className="inline-flex items-center gap-1.5 text-xs text-muted">
                      {/* Ikon kalender */}
                      <Calendar size={12} />
                      {/* Teks tanggal mulai sampai selesai dan jumlah item */}
                      <span>
                        {formatDate(note.period_start, dateFormat)} s.d.{' '}
                        {formatDate(note.period_end, dateFormat)} · {note.itemCount} item
                      </span>
                    </p>
                    {/* Deskripsi singkat jika tersedia */}
                    {note.description && (
                      <p className="max-w-xl text-xs text-muted">{note.description}</p>
                    )}
                  </div>

                  {/* Ringkasan 3 kolom: Pemasukan, Pengeluaran, dan Selisih */}
                  <div className="grid grid-cols-3 gap-4 text-left sm:text-right">
                    {/* Kolom pemasukan */}
                    <div>
                      <p className="text-[11px] text-muted">Pemasukan</p>
                      <p className="tabular-nums text-sm font-bold text-income">
                        {formatCurrency(note.totalIncome)}
                      </p>
                    </div>
                    {/* Kolom pengeluaran */}
                    <div>
                      <p className="text-[11px] text-muted">Pengeluaran</p>
                      <p className="tabular-nums text-sm font-bold text-expense">
                        {formatCurrency(note.totalExpense)}
                      </p>
                    </div>
                    {/* Kolom selisih */}
                    <div>
                      <p className="text-[11px] text-muted">Selisih</p>
                      <p
                        className={`tabular-nums text-sm font-bold ${
                          note.difference > 0
                            ? 'text-income'
                            : note.difference < 0
                              ? 'text-expense'
                              : 'text-foreground'
                        }`}
                      >
                        {note.difference > 0 ? '+' : ''}
                        {formatCurrency(note.difference)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Baris bawah kartu berisi tombol Lihat Rincian, Ubah, dan Hapus */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {/* Tautan menuju halaman rincian catatan */}
                  <Link
                    to={`/notes/${note.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent"
                  >
                    {/* Label tombol rincian */}
                    <span>Lihat Rincian</span>
                    {/* Ikon panah kanan */}
                    <ArrowRight size={13} />
                  </Link>

                  {/* Aksi cepat ubah dan hapus catatan */}
                  <div className="flex items-center gap-1.5">
                    {/* Tautan menuju halaman editor catatan */}
                    <Link
                      to={`/notes/${note.id}/edit`}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-secondary hover:text-foreground"
                    >
                      {/* Ikon pensil */}
                      <Pencil size={13} />
                      {/* Label tautan ubah */}
                      <span>Ubah</span>
                    </Link>

                    {/* Tombol untuk memunculkan dialog konfirmasi hapus */}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(note)}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-expense-soft hover:text-expense-soft-text"
                    >
                      {/* Ikon tempat sampah */}
                      <Trash2 size={13} />
                      {/* Label tombol hapus */}
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dialog konfirmasi hapus seragam (Sampah 30 hari vs Hapus Permanen) */}
      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onSoftDelete={handleSoftDelete}
        onPermanentDelete={handlePermanentDelete}
        isLoading={deleting}
        entityLabel="Catatan"
        itemTitle={deleteTarget?.title}
        itemMeta="Catatan Terpisah (tanpa efek saldo)"
        itemDate={deleteTarget?.period_start}
        dateFormat={dateFormat}
      />
    </div>
  );
}
