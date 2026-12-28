// Mengimpor hook React untuk state, memoization fungsi, dan efek samping.
import { useCallback, useEffect, useState } from 'react';
// Mengimpor Link, hook navigasi, dan hook pembaca parameter URL (id catatan).
import { Link, useNavigate, useParams } from 'react-router-dom';
// Mengimpor komponen tombol, kotak centang, dan modal dari HeroUI v3.
import { Button, Checkbox, Modal } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import { AlertCircle, ArrowLeft, Calendar, Download, Pencil, Trash2 } from 'lucide-react';
// Mengimpor modal konfirmasi hapus seragam (Soft Delete 30 hari vs Hapus Permanen).
import DeleteConfirmModal from '../../components/ui/DeleteConfirmModal';
// Mengimpor penerjemah pesan error database menjadi Bahasa Indonesia.
import { translatePocketError } from '../../constants/pocketOptions';
// Mengimpor hook autentikasi untuk mengambil data user dan profil.
import { useAuth } from '../../context/AuthContext';
// Mengimpor hook notifikasi toast global.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor fungsi ekspor file dan pengambil detail catatan keuangan.
import {
  // Mengekspor catatan menjadi file PDF atau Excel (.xlsx).
  exportFinancialNoteToFile,
  // Mengambil detail lengkap satu catatan berdasarkan ID.
  fetchFinancialNoteById,
} from '../../services/noteService';
// Mengimpor helper soft delete, restore (Undo), dan hapus permanen catatan.
import { hardDeleteNote, restoreNote, softDeleteNote } from '../../services/trashService';
// Mengimpor helper pemformat mata uang Rupiah dan tanggal.
import { formatCurrency, formatDate } from '../../utils/formatters';

// Halaman rincian 1 Catatan Keuangan (rute: /notes/:id) beserta modal ekspor PDF & Excel.
export default function NoteDetailPage() {
  // Mengambil ID catatan dari parameter URL.
  const { id: noteId } = useParams();
  // Hook untuk berpindah halaman secara terprogram.
  const navigate = useNavigate();
  // Mengambil data pengguna yang login beserta preferensi format tanggalnya.
  const { user, profile } = useAuth();
  // Mengambil helper toast global.
  const { showFeedback } = useFeedback();
  // Menentukan format tanggal aktif (default DD/MM/YYYY).
  const dateFormat = profile?.date_format || 'DD/MM/YYYY';

  // State objek lengkap data catatan keuangan.
  const [note, setNote] = useState(null);
  // State penanda apakah rincian catatan sedang dimuat.
  const [loading, setLoading] = useState(true);
  // State pesan error untuk ditampilkan di banner atas.
  const [errorMessage, setErrorMessage] = useState('');
  // State pembuka dialog konfirmasi hapus catatan.
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  // State loading ketika proses hapus sedang berlangsung.
  const [deleting, setDeleting] = useState(false);

  // State pembuka modal pengaturan ekspor dokumen.
  const [exportOpen, setExportOpen] = useState(false);
  // State format file tujuan ekspor ('pdf' atau 'xlsx').
  const [exportFormat, setExportFormat] = useState('pdf');
  // State opsi untuk menyertakan teks deskripsi catatan di file ekspor.
  const [includeDescription, setIncludeDescription] = useState(true);
  // State opsi untuk menyertakan tabel rincian seluruh item di file ekspor.
  const [includeItems, setIncludeItems] = useState(true);
  // State loading saat file PDF/Excel sedang disiapkan.
  const [exporting, setExporting] = useState(false);

  // Fungsi untuk memuat detail catatan keuangan dari Supabase.
  const loadNote = useCallback(async () => {
    // Hentikan bila ID pengguna atau catatan belum tersedia.
    if (!user?.id || !noteId) return;
    // Nyalakan indikator loading.
    setLoading(true);
    // Hapus pesan error lama sebelum request baru.
    setErrorMessage('');
    try {
      // Mengambil detail catatan beserta daftar item dan ringkasannya.
      const result = await fetchFinancialNoteById(user.id, noteId);
      // Jika catatan tidak ditemukan, kembali ke daftar catatan.
      if (!result) {
        navigate('/notes', { replace: true });
        return;
      }
      // Simpan objek catatan ke state.
      setNote(result);
    } catch (err) {
      // Tampilkan pesan error berbahasa Indonesia jika gagal memuat.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan status loading setelah proses selesai.
      setLoading(false);
    }
  }, [user?.id, noteId, navigate]);

  // Efek untuk memuat detail catatan pertama kali saat halaman dibuka.
  useEffect(() => {
    // Panggil fungsi pemuat detail catatan.
    loadNote();
  }, [loadNote]);

  // Memindahkan catatan ke Tempat Sampah (30 hari) dengan aksi cepat Urungkan.
  const handleSoftDelete = async () => {
    if (!note || !user?.id) return;
    setDeleting(true);
    try {
      await softDeleteNote(user.id, note.id);
      showFeedback({
        title: 'Catatan dipindahkan ke Sampah',
        description: `"${note.title}" disimpan 30 hari sebelum dihapus permanen.`,
        variant: 'delete',
        actionLabel: 'Urungkan',
        onAction: async () => {
          try {
            await restoreNote(user.id, note.id);
            showFeedback({ title: 'Catatan dipulihkan', variant: 'success' });
          } catch (err) {
            showFeedback({ title: 'Gagal memulihkan catatan', description: translatePocketError(err), variant: 'error' });
          }
        },
      });
      navigate('/notes', { replace: true });
    } catch (err) {
      setErrorMessage(translatePocketError(err));
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  // Menghapus catatan secara permanen setelah konfirmasi checkbox.
  const handlePermanentDelete = async () => {
    if (!note || !user?.id) return;
    setDeleting(true);
    try {
      await hardDeleteNote(user.id, note.id);
      showFeedback({
        title: 'Catatan dihapus permanen',
        description: `Catatan "${note.title}" tidak dapat dikembalikan.`,
        variant: 'delete',
      });
      navigate('/notes', { replace: true });
    } catch (err) {
      setErrorMessage(translatePocketError(err));
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  // Fungsi untuk menjalankan unduhan file ekspor sesuai format dan opsi yang dicentang.
  const handleExport = async () => {
    // Pastikan data catatan tersedia dan tidak sedang memproses ekspor ganda.
    if (!note || exporting) return;
    setExporting(true);
    try {
      // Panggil helper pembuat & pengunduh file PDF/Excel (memuat logo resmi FinTrack secara aman).
      await exportFinancialNoteToFile(
        note,
        { format: exportFormat, includeDescription, includeItems },
        dateFormat
      );
      // Tampilkan toast sukses setelah file selesai dibuat dan diunduh.
      showFeedback({
        title: exportFormat === 'pdf' ? 'Berhasil mengekspor PDF' : 'Berhasil mengekspor Excel',
        description: `Dokumen "${note.title}" siap digunakan.`,
        variant: 'success',
      });
      // Tutup modal ekspor setelah unduhan dipicu.
      setExportOpen(false);
    } catch (err) {
      showFeedback({
        title: 'Gagal mengekspor dokumen',
        description: err?.message || 'Silakan coba beberapa saat lagi.',
        variant: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  // Menampilkan tampilan loading sementara sebelum data catatan selesai diambil.
  if (loading) {
    return (
      <div className="ft-ledger-sheet py-16 text-center text-sm text-muted">
        Memuat rincian catatan...
      </div>
    );
  }

  // Jangan merender apapun jika data catatan kosong (sedang redirect).
  if (!note) return null;

  // Merender antarmuka halaman Rincian Catatan Keuangan.
  return (
    <div className="mx-auto max-w-[900px] space-y-5">
      {/* Baris atas berisi tautan kembali di kiri dan tombol aksi Ekspor/Ubah/Hapus di kanan */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Tautan kembali ke halaman daftar Pencatatan */}
        <Link
          to="/notes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          {/* Ikon panah kiri */}
          <ArrowLeft size={16} />
          {/* Teks tautan kembali */}
          <span>Kembali ke Pencatatan</span>
        </Link>

        {/* Kelompok tombol aksi untuk catatan ini */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Tombol pembuka modal ekspor PDF/Excel */}
          <Button
            variant="secondary"
            size="sm"
            className="rounded-full"
            onPress={() => setExportOpen(true)}
          >
            {/* Ikon unduh */}
            <Download size={14} />
            {/* Label tombol */}
            <span>Ekspor</span>
          </Button>
          {/* Tombol menuju halaman edit catatan */}
          <Button
            variant="primary"
            size="sm"
            className="rounded-full"
            onPress={() => navigate(`/notes/${note.id}/edit`)}
          >
            {/* Ikon pensil */}
            <Pencil size={14} />
            {/* Label tombol */}
            <span>Ubah</span>
          </Button>
          {/* Tombol pembuka dialog konfirmasi hapus */}
          <Button
            variant="danger-soft"
            size="sm"
            className="rounded-full"
            onPress={() => setConfirmDeleteOpen(true)}
          >
            {/* Ikon tempat sampah */}
            <Trash2 size={14} />
            {/* Label tombol */}
            <span>Hapus</span>
          </Button>
        </div>
      </div>

      {/* Banner pesan kesalahan jika terjadi kegagalan */}
      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-4 py-3 text-sm text-expense-soft-text">
          {/* Ikon peringatan merah */}
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {/* Teks pesan error */}
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Lembar rincian utama catatan keuangan */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Bagian metadata catatan: label informasi, judul, rentang tanggal, dan deskripsi */}
        <div className="space-y-2 border-b border-border p-6 sm:p-8">
          {/* Lencana penegasan catatan tidak terhubung dengan saldo kantong */}
          <span className="inline-flex rounded-full bg-info-soft px-3 py-1 text-[11px] font-semibold text-info-soft-text">
            Catatan Terpisah (Tidak Mengubah Saldo Kantong)
          </span>
          {/* Judul utama catatan */}
          <h1 className="text-2xl font-bold text-foreground">{note.title}</h1>
          {/* Rentang tanggal periode catatan */}
          <p className="inline-flex items-center gap-1.5 text-xs text-muted">
            {/* Ikon kalender kecil */}
            <Calendar size={13} />
            {/* Tanggal mulai dan selesai diformat sesuai preferensi pengguna */}
            <span>
              {formatDate(note.period_start, dateFormat)} s.d.{' '}
              {formatDate(note.period_end, dateFormat)}
            </span>
          </p>
          {/* Tampilkan paragraf deskripsi hanya jika diisi pengguna */}
          {note.description && (
            <p className="pt-1 text-sm leading-relaxed text-muted">{note.description}</p>
          )}
        </div>

        {/* Strip ringkasan 3 kolom: total pemasukan, total pengeluaran, dan selisih */}
        <div className="grid grid-cols-1 divide-y divide-border border-b border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {/* Kolom total pemasukan */}
          <div className="px-6 py-4 sm:px-8">
            {/* Label pemasukan */}
            <p className="text-xs font-medium text-muted">Total Pemasukan</p>
            {/* Nilai total pemasukan berwarna hijau */}
            <p className="mt-1 tabular-nums text-xl font-bold text-income">
              {formatCurrency(note.totalIncome)}
            </p>
          </div>
          {/* Kolom total pengeluaran */}
          <div className="px-6 py-4 sm:px-8">
            {/* Label pengeluaran */}
            <p className="text-xs font-medium text-muted">Total Pengeluaran</p>
            {/* Nilai total pengeluaran berwarna merah */}
            <p className="mt-1 tabular-nums text-xl font-bold text-expense">
              {formatCurrency(note.totalExpense)}
            </p>
          </div>
          {/* Kolom selisih bersih */}
          <div className="px-6 py-4 sm:px-8">
            {/* Label selisih */}
            <p className="text-xs font-medium text-muted">Selisih</p>
            {/* Nilai selisih dengan warna menyesuaikan positif/negatif/nol */}
            <p
              className={`mt-1 tabular-nums text-xl font-bold ${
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

        {/* Bagian tabel daftar seluruh item di dalam catatan */}
        <div className="p-6 sm:p-8">
          <h2 className="mb-4 text-sm font-bold text-foreground">
            Daftar Item ({note.items.length})
          </h2>

          {note.items.length === 0 ? (
            // Tampilan kosong jika belum ada item tercatat
            <div className="rounded-xl border border-dashed border-border bg-surface-secondary/40 px-4 py-10 text-center text-xs text-muted">
              Belum ada item tercatat di catatan ini.
            </div>
          ) : (
            // Pembungkus tabel agar bisa digeser ke samping pada layar kecil
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                {/* Baris judul kolom tabel */}
                <thead>
                  <tr className="border-b border-border text-xs font-semibold text-muted">
                    {/* Kolom nama item */}
                    <th className="py-2.5 pr-4">Nama Item</th>
                    {/* Kolom tanggal */}
                    <th className="py-2.5 pr-4">Tanggal</th>
                    {/* Kolom kategori */}
                    <th className="py-2.5 pr-4">Kategori</th>
                    {/* Kolom jenis pemasukan/pengeluaran */}
                    <th className="py-2.5 pr-4">Jenis</th>
                    {/* Kolom nominal rata kanan */}
                    <th className="py-2.5 text-right">Nominal</th>
                  </tr>
                </thead>
                {/* Baris-baris data setiap item */}
                <tbody className="divide-y divide-border">
                  {note.items.map((item) => (
                    <tr key={item.id}>
                      {/* Kolom nama item beserta catatan tambahan kecil di bawahnya */}
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-foreground">{item.name}</p>
                        {item.notes && <p className="text-xs text-muted">{item.notes}</p>}
                      </td>
                      {/* Kolom tanggal kejadian item */}
                      <td className="whitespace-nowrap py-3 pr-4 text-xs text-muted">
                        {formatDate(item.item_date, dateFormat)}
                      </td>
                      {/* Kolom nama kategori (tanda '-' jika tanpa kategori) */}
                      <td className="whitespace-nowrap py-3 pr-4 text-xs text-muted">
                        {item.category?.name || '-'}
                      </td>
                      {/* Kolom lencana jenis pemasukan atau pengeluaran */}
                      <td className="whitespace-nowrap py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            item.type === 'income'
                              ? 'bg-income-soft text-income-soft-text'
                              : 'bg-expense-soft text-expense-soft-text'
                          }`}
                        >
                          {item.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                        </span>
                      </td>
                      {/* Kolom nominal rata kanan dengan warna hijau/merah dan tanda +/- */}
                      <td
                        className={`whitespace-nowrap py-3 text-right tabular-nums font-bold ${
                          item.type === 'income' ? 'text-income' : 'text-expense'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Modal pengaturan ekspor catatan ke file PDF atau Excel */}
      <Modal.Backdrop
        isOpen={exportOpen}
        onOpenChange={(open) => {
          // Tutup modal ekspor saat pengguna klik area luar atau tekan Escape.
          if (!open) setExportOpen(false);
        }}
      >
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-md">
            <Modal.CloseTrigger />
      {/* Bagian judul utama dan deskripsi di dalam kepala modal */}
            <Modal.Header>
              {/* Pembungkus judul dan subjudul */}
              <div className="space-y-1">
                {/* Judul modal ekspor */}
                <Modal.Heading>Ekspor Catatan Keuangan</Modal.Heading>
                {/* Keterangan singkat opsi ekspor */}
                <p className="text-xs text-muted">
                  Pilih format dokumen dan bagian yang ingin disertakan.
                </p>
              </div>
            </Modal.Header>
            {/* Isi modal: pemilih format dan kotak centang isi dokumen */}
            <Modal.Body>
              <div className="space-y-4">
                {/* Tombol pilihan format dokumen: PDF atau Excel (.xlsx) */}
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Opsi ekspor PDF */}
                  <button
                    type="button"
                    onClick={() => setExportFormat('pdf')}
                    className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${
                      exportFormat === 'pdf'
                        ? 'border-accent bg-info-soft text-accent'
                        : 'border-border bg-surface text-muted'
                    }`}
                  >
                    PDF (.pdf)
                  </button>
                  {/* Opsi ekspor Excel */}
                  <button
                    type="button"
                    onClick={() => setExportFormat('xlsx')}
                    className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${
                      exportFormat === 'xlsx'
                        ? 'border-accent bg-info-soft text-accent'
                        : 'border-border bg-surface text-muted'
                    }`}
                  >
                    Excel (.xlsx)
                  </button>
                </div>

                {/* Opsi bagian konten yang ikut dicetak di file */}
                <div className="space-y-2.5">
                  {/* Centang untuk menyertakan deskripsi catatan */}
                  <Checkbox
                    isSelected={includeDescription}
                    onChange={setIncludeDescription}
                  >
                    <Checkbox.Content>
                      {/* Wadah ikon kotak centang */}
                      <Checkbox.Control>
                        {/* Indikator tanda centang aktif */}
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                      {/* Label opsi deskripsi */}
                      <span className="text-sm text-foreground">Sertakan deskripsi catatan</span>
                    </Checkbox.Content>
                  </Checkbox>

                  {/* Centang untuk menyertakan rincian semua item */}
                  <Checkbox isSelected={includeItems} onChange={setIncludeItems}>
                    <Checkbox.Content>
                      {/* Wadah ikon kotak centang */}
                      <Checkbox.Control>
                        {/* Indikator tanda centang aktif */}
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                      {/* Label opsi rincian item */}
                      <span className="text-sm text-foreground">Sertakan rincian seluruh item</span>
                    </Checkbox.Content>
                  </Checkbox>
                </div>
              </div>
            </Modal.Body>
            {/* Footer modal ekspor berisi tombol Batal dan Unduh File */}
            <Modal.Footer>
              <div className="flex w-full gap-2.5">
                {/* Tombol batal menutup modal ekspor */}
                <Button
                  variant="secondary"
                  className="flex-1 rounded-xl"
                  isDisabled={exporting}
                  onPress={() => setExportOpen(false)}
                >
                  Batal
                </Button>
                {/* Tombol utama untuk membuat dan mengunduh file ekspor */}
                <Button
                  variant="primary"
                  className="flex-1 rounded-xl font-semibold"
                  isPending={exporting}
                  isDisabled={exporting}
                  onPress={handleExport}
                >
                  {/* Ikon unduh */}
                  <Download size={15} />
                  {/* Label tombol */}
                  <span>{exporting ? 'Menyiapkan...' : 'Unduh File'}</span>
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      {/* Dialog konfirmasi hapus seragam (Sampah 30 hari vs Hapus Permanen) */}
      <DeleteConfirmModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onSoftDelete={handleSoftDelete}
        onPermanentDelete={handlePermanentDelete}
        isLoading={deleting}
        entityLabel="Catatan"
        itemTitle={note.title}
        itemMeta="Catatan Terpisah (tanpa efek saldo)"
        itemDate={note.period_start}
        dateFormat={dateFormat}
      />
    </div>
  );
}
