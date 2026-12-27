// Mengimpor hook React untuk state, memoization (penyimpanan hasil hitung), dan efek samping.
import { useEffect, useMemo, useState } from 'react';
// Mengimpor Link, hook navigasi, dan hook pembaca parameter URL (id catatan).
import { Link, useNavigate, useParams } from 'react-router-dom';
// Mengimpor komponen tombol dan modal dari HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import { AlertCircle, ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
// Mengimpor kelas CSS standar input dan helper tanggal lokal hari ini.
import {
  // Kelas dasar input agar seragam dengan halaman transaksi.
  TX_INPUT_CLASS,
  // Kelas tambahan berwarna merah jika input tidak lolos validasi.
  TX_INPUT_ERROR_CLASS,
  // Fungsi pembuat tanggal lokal hari ini format YYYY-MM-DD.
  getTodayIsoDate,
} from '../../components/transactions/TransactionFormModal';
// Mengimpor komponen dropdown membulat seragam FinTrack berbasis HeroUI v3.
import FinSelect from '../../components/ui/FinSelect';
// Mengimpor helper format pemisah ribuan dan penerjemah pesan error database.
import { formatThousandInput, translatePocketError } from '../../constants/pocketOptions';
// Mengimpor hook autentikasi untuk mengambil data user dan profil.
import { useAuth } from '../../context/AuthContext';
// Mengimpor hook notifikasi toast global.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor klien Supabase untuk mengambil daftar kategori milik pengguna.
import { supabase } from '../../lib/supabaseClient';
// Mengimpor fungsi database dan penghitung ringkasan modul Pencatatan.
import {
  // Mengambil detail satu catatan keuangan beserta itemnya.
  fetchFinancialNoteById,
  // Menyimpan catatan baru atau pembaruan catatan ke database.
  saveFinancialNote,
  // Menghitung total pemasukan, pengeluaran, dan selisih dari array item.
  summarizeNoteItems,
} from '../../services/noteService';
// Mengimpor helper pemformat mata uang Rupiah, tanggal, dan pengubah teks ke angka.
import { formatCurrency, formatDate, parseCurrencyInput } from '../../utils/formatters';

// Helper untuk membuat key unik sementara bagi setiap item sebelum disimpan ke database.
function makeKey() {
  // Gunakan crypto.randomUUID jika didukung browser, jika tidak pakai gabungan timestamp dan angka acak.
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Halaman Buat & Ubah Catatan Keuangan (rute: /notes/new dan /notes/:id/edit).
export default function NoteEditorPage() {
  // Mengambil parameter id catatan dari URL (undefined jika membuat catatan baru).
  const { id: noteId } = useParams();
  // Menentukan apakah halaman sedang berjalan dalam mode ubah catatan lama.
  const isEditMode = Boolean(noteId);
  // Hook untuk berpindah halaman secara terprogram setelah menyimpan atau membatalkan.
  const navigate = useNavigate();
  // Mengambil informasi pengguna yang login dan preferensi profilnya.
  const { user, profile } = useAuth();
  // Mengambil helper toast global.
  const { showFeedback } = useFeedback();
  // Menentukan format tampilan tanggal (default DD/MM/YYYY).
  const dateFormat = profile?.date_format || 'DD/MM/YYYY';

  // State judul utama catatan keuangan.
  const [title, setTitle] = useState('');
  // State tanggal mulai periode catatan.
  const [periodStart, setPeriodStart] = useState(getTodayIsoDate());
  // State tanggal selesai periode catatan.
  const [periodEnd, setPeriodEnd] = useState(getTodayIsoDate());
  // State deskripsi atau tujuan singkat catatan (opsional).
  const [description, setDescription] = useState('');
  // State daftar item pemasukan/pengeluaran di dalam catatan ini.
  const [items, setItems] = useState([]);
  // State daftar kategori milik pengguna sebagai pilihan opsional pada tiap item.
  const [categories, setCategories] = useState([]);

  // State objek pesan error validasi untuk masing-masing kolom header catatan.
  const [fieldErrors, setFieldErrors] = useState({});
  // State pesan error umum untuk ditampilkan di banner atas formulir.
  const [errorMessage, setErrorMessage] = useState('');
  // State loading awal (bernilai true otomatis saat mode ubah untuk mengambil data lama).
  const [loading, setLoading] = useState(isEditMode);
  // State loading saat proses penyimpanan seluruh catatan ke Supabase berlangsung.
  const [submitting, setSubmitting] = useState(false);

  // State pembuka modal tambah/ubah item catatan.
  const [itemModalOpen, setItemModalOpen] = useState(false);
  // State penyimpan key item yang sedang diubah (null berarti menambah item baru).
  const [editingItemKey, setEditingItemKey] = useState(null);
  // State seluruh isian formulir di dalam modal item catatan.
  const [itemForm, setItemForm] = useState({
    // Nama atau keterangan item.
    name: '',
    // Jenis item: 'income' (pemasukan) atau 'expense' (pengeluaran).
    type: 'expense',
    // Nominal item dalam bentuk teks berformat titik ribuan.
    amountInput: '',
    // Tanggal kejadian item.
    item_date: getTodayIsoDate(),
    // ID kategori opsional.
    category_id: '',
    // Catatan tambahan khusus item ini.
    notes: '',
  });
  // State objek pesan error validasi pada formulir modal item.
  const [itemErrors, setItemErrors] = useState({});

  // Efek untuk memuat daftar kategori pengguna serta data catatan lama jika dalam mode ubah.
  useEffect(() => {
    // Hentikan bila user belum siap.
    if (!user?.id) return;
    // Penanda pembatalan request agar tidak memperbarui state setelah komponen dilepas.
    let cancelled = false;

    // Query daftar kategori milik pengguna yang diurutkan menurut abjad nama.
    const loadCategories = supabase
      .from('categories')
      .select('id, name, type')
      .eq('user_id', user.id)
      .order('name', { ascending: true });

    // Jika mode ubah, ambil data catatan beserta itemnya; jika mode baru langsung null.
    const loadNote = isEditMode
      ? fetchFinancialNoteById(user.id, noteId)
      : Promise.resolve(null);

    // Menjalankan kedua pengambilan data secara paralel agar lebih cepat.
    Promise.all([loadCategories, loadNote])
      .then(([catRes, noteData]) => {
        // Abaikan hasil jika komponen sudah ditutup.
        if (cancelled) return;
        // Simpan daftar kategori ke state bila query tidak menghasilkan error.
        if (!catRes.error) {
          setCategories(catRes.data || []);
        }
        // Jika berada pada mode ubah, isi formulir dengan data catatan yang ditemukan.
        if (isEditMode) {
          // Jika catatan tidak ada di database, arahkan kembali ke halaman daftar catatan.
          if (!noteData) {
            navigate('/notes', { replace: true });
            return;
          }
          // Isi judul catatan.
          setTitle(noteData.title || '');
          // Isi tanggal mulai periode.
          setPeriodStart(noteData.period_start || getTodayIsoDate());
          // Isi tanggal selesai periode.
          setPeriodEnd(noteData.period_end || getTodayIsoDate());
          // Isi deskripsi catatan.
          setDescription(noteData.description || '');
          // Ubah daftar item dari database ke struktur state lokal editor.
          setItems(
            (noteData.items || []).map((item) => ({
              // Gunakan ID asli item sebagai key (atau key baru jika tidak ada).
              key: item.id || makeKey(),
              // Nama item.
              name: item.name,
              // Jenis item (income/expense).
              type: item.type,
              // Konversi nominal ke tipe angka.
              amount: Number(item.amount) || 0,
              // Tanggal item.
              item_date: item.item_date,
              // ID kategori jika ada.
              category_id: item.category_id || '',
              // Nama kategori untuk ditampilkan pada baris daftar.
              categoryName: item.category?.name || '',
              // Catatan tambahan item.
              notes: item.notes || '',
            }))
          );
        }
      })
      .catch((err) => {
        // Tampilkan pesan error berbahasa Indonesia jika gagal memuat data.
        if (!cancelled) setErrorMessage(translatePocketError(err));
      })
      .finally(() => {
        // Matikan status loading awal setelah semua proses selesai.
        if (!cancelled) setLoading(false);
      });

    // Fungsi pembersih efek saat komponen tidak lagi aktif.
    return () => {
      // Tandai request sudah dibatalkan.
      cancelled = true;
    };
  }, [user?.id, noteId, isEditMode, navigate]);

  // Menghitung ringkasan total pemasukan, total pengeluaran, dan selisih secara langsung (real-time).
  const summary = useMemo(() => summarizeNoteItems(items), [items]);

  // Fungsi untuk membuka modal dalam mode tambah item baru.
  const openAddItemModal = () => {
    // Kosongkan editingItemKey agar dianggap item baru.
    setEditingItemKey(null);
    // Bersihkan error validasi item lama.
    setItemErrors({});
    // Atur nilai awal formulir modal item.
    setItemForm({
      // Kosongkan nama item.
      name: '',
      // Default jenis item adalah pengeluaran.
      type: 'expense',
      // Kosongkan input nominal.
      amountInput: '',
      // Gunakan tanggal mulai periode catatan sebagai tanggal default item.
      item_date: periodStart || getTodayIsoDate(),
      // Tanpa kategori secara default.
      category_id: '',
      // Kosongkan catatan tambahan item.
      notes: '',
    });
    // Buka modal item.
    setItemModalOpen(true);
  };

  // Fungsi untuk membuka modal dalam mode ubah item yang sudah ada di daftar.
  const openEditItemModal = (item) => {
    // Tandai item mana yang sedang diedit berdasarkan key uniknya.
    setEditingItemKey(item.key);
    // Bersihkan error validasi item sebelumnya.
    setItemErrors({});
    // Salin seluruh data item terpilih ke state formulir modal.
    setItemForm({
      // Nama item.
      name: item.name,
      // Jenis item.
      type: item.type,
      // Nominal diformat ribuan + desimal koma (preservasi desimal 2 digit).
      amountInput: formatThousandInput(Number(item.amount)),
      // Tanggal item.
      item_date: item.item_date,
      // ID kategori (kosong jika tidak ada).
      category_id: item.category_id || '',
      // Catatan tambahan item.
      notes: item.notes || '',
    });
    // Buka modal item.
    setItemModalOpen(true);
  };

  // Fungsi untuk memvalidasi dan menyimpan item ke daftar state lokal catatan.
  const handleSaveItem = () => {
    // Menampung pesan error per kolom item.
    const errors = {};
    // Membersihkan spasi berlebih di awal/akhir nama item.
    const trimmedName = itemForm.name.trim();
    // Mengubah teks nominal berformat titik menjadi angka murni.
    const numericAmount = parseCurrencyInput(itemForm.amountInput);

    // Validasi: nama item tidak boleh kosong.
    if (!trimmedName) errors.name = 'Nama item wajib diisi.';
    // Validasi: nominal item harus lebih besar dari Rp 0.
    if (numericAmount <= 0) errors.amount = 'Nominal item harus lebih besar dari Rp 0.';
    // Validasi: tanggal item wajib dipilih.
    if (!itemForm.item_date) errors.date = 'Tanggal item wajib diisi.';

    // Jika terdapat kesalahan validasi, tampilkan error dan hentikan penyimpanan item.
    if (Object.keys(errors).length > 0) {
      setItemErrors(errors);
      return;
    }

    // Mencari data kategori yang cocok untuk mendapatkan namanya.
    const matchedCat = categories.find((c) => c.id === itemForm.category_id);
    // Membentuk objek item siap simpan di state lokal.
    const savedItem = {
      // Pertahankan key lama jika sedang mengedit, atau buat key unik baru.
      key: editingItemKey || makeKey(),
      // Nama item bersih.
      name: trimmedName,
      // Jenis pemasukan atau pengeluaran.
      type: itemForm.type,
      // Nilai angka nominal.
      amount: numericAmount,
      // Tanggal kejadian item.
      item_date: itemForm.item_date,
      // ID kategori pilihan.
      category_id: itemForm.category_id || '',
      // Nama kategori untuk tampilan daftar.
      categoryName: matchedCat?.name || '',
      // Catatan tambahan tanpa spasi berlebih.
      notes: itemForm.notes.trim(),
    };

    // Jika sedang mengedit item lama, ganti objek yang memiliki key cocok.
    if (editingItemKey) {
      setItems((prev) => prev.map((it) => (it.key === editingItemKey ? savedItem : it)));
    } else {
      // Jika item baru, tambahkan ke bagian akhir array items.
      setItems((prev) => [...prev, savedItem]);
    }
    // Tutup modal setelah item tersimpan.
    setItemModalOpen(false);
  };

  // Fungsi untuk menghapus satu item dari daftar state lokal berdasarkan key uniknya.
  const handleRemoveItem = (key) => {
    // Sisakan seluruh item kecuali item yang memiliki key sama.
    setItems((prev) => prev.filter((it) => it.key !== key));
  };

  // Fungsi untuk memvalidasi header catatan lalu menyimpan catatan dan seluruh itemnya ke Supabase.
  const handleSubmit = async (event) => {
    // Mencegah halaman dimuat ulang oleh perilaku default HTML form.
    event.preventDefault();
    // Menghapus pesan error umum sebelumnya.
    setErrorMessage('');

    // Penampung pesan error validasi header catatan.
    const nextErrors = {};
    // Validasi: judul catatan wajib diisi.
    if (!title.trim()) nextErrors.title = 'Judul catatan wajib diisi.';
    // Validasi: tanggal mulai periode wajib diisi.
    if (!periodStart) nextErrors.periodStart = 'Tanggal mulai wajib diisi.';
    // Validasi: tanggal selesai periode wajib diisi.
    if (!periodEnd) nextErrors.periodEnd = 'Tanggal selesai wajib diisi.';
    // Validasi logika tanggal: tanggal selesai tidak boleh lebih awal dari tanggal mulai.
    if (periodStart && periodEnd && periodEnd < periodStart) {
      nextErrors.periodEnd = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
    }

    // Jika masih ada error validasi, tampilkan dan batalkan penyimpanan ke server.
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setErrorMessage('Mohon periksa kembali kolom yang ditandai merah.');
      return;
    }

    // Bersihkan error validasi karena seluruh kolom sudah benar.
    setFieldErrors({});
    // Aktifkan status loading tombol simpan.
    setSubmitting(true);
    try {
      // Menyimpan header dan seluruh item catatan sekaligus ke database Supabase.
      const savedId = await saveFinancialNote(
        user.id,
        noteId || null,
        { title, periodStart, periodEnd, description },
        items
      );
      // Tampilkan toast sukses setelah catatan dan item berhasil tersimpan.
      showFeedback({
        title: isEditMode ? 'Berhasil memperbarui catatan' : 'Berhasil membuat catatan',
        description: `Catatan "${title.trim()}" telah disimpan.`,
        variant: isEditMode ? 'info' : 'success',
      });
      // Arahkan pengguna ke halaman rincian catatan yang baru disimpan.
      navigate(`/notes/${savedId}`, { replace: true });
    } catch (err) {
      // Tampilkan pesan error berbahasa Indonesia jika proses simpan gagal.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan status loading tombol simpan.
      setSubmitting(false);
    }
  };

  // Menyaring kategori di dalam modal agar hanya menampilkan yang sesuai dengan jenis item (pemasukan/pengeluaran).
  const filteredModalCategories = categories.filter((c) => c.type === itemForm.type);

  // Merender antarmuka halaman Buat/Ubah Catatan Keuangan.
  return (
    <div className="mx-auto max-w-[840px] space-y-5">
      {/* Tautan kembali ke halaman rincian (mode ubah) atau daftar catatan (mode baru) */}
      <Link
        to={isEditMode ? `/notes/${noteId}` : '/notes'}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
      >
        {/* Ikon panah kiri */}
        <ArrowLeft size={16} />
        {/* Label tautan kembali yang menyesuaikan mode */}
        <span>{isEditMode ? 'Kembali ke Rincian Catatan' : 'Kembali ke Pencatatan'}</span>
      </Link>

      {/* Kartu utama lembar formulir catatan */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Bagian kepala formulir berisi judul halaman dan lencana penjelasan */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-5 sm:px-8">
          {/* Pembungkus teks judul dan subjudul */}
          <div>
            {/* Judul halaman mengikuti mode buat atau ubah */}
            <h1 className="text-2xl font-bold text-foreground">
              {isEditMode ? 'Ubah Catatan Keuangan' : 'Buat Catatan Keuangan'}
            </h1>
            {/* Keterangan singkat fungsi halaman */}
            <p className="mt-1 text-xs text-muted">
              Catat rencana atau rekap keuangan secara manual tanpa mengubah saldo kantong.
            </p>
          </div>
          {/* Lencana penegasan bahwa catatan tidak mengubah saldo kantong asli */}
          <span className="rounded-full bg-info-soft px-3 py-1 text-[11px] font-semibold text-info-soft-text">
            Tidak memengaruhi saldo Kantong
          </span>
        </div>

        {/* Tampilkan status loading saat mengambil catatan lama, jika selesai tampilkan formulir */}
        {loading ? (
          <div className="py-16 text-center text-sm text-muted">Memuat catatan...</div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {/* Bagian isian metadata header catatan */}
            <div className="space-y-4 p-6 sm:p-8">
              {/* Banner pesan error umum jika validasi atau penyimpanan gagal */}
              {errorMessage && (
                <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text">
                {/* Ikon peringatan merah */}
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                {/* Teks pesan error */}
                <p>{errorMessage}</p>
                </div>
              )}

              {/* Kolom input judul catatan */}
              <div className="space-y-1.5">
                {/* Label input judul catatan */}
                <label htmlFor="note-title" className="block text-sm font-medium text-foreground">
                  Judul Catatan
                </label>
                {/* Input teks judul */}
                <input
                  id="note-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    // Perbarui teks judul saat pengguna mengetik.
                    setTitle(e.target.value);
                    // Hapus error validasi judul segera setelah diubah.
                    setFieldErrors((prev) => ({ ...prev, title: '' }));
                  }}
                  placeholder="Contoh: Anggaran Rumah Tangga April, Liburan Akhir Tahun"
                  className={`${TX_INPUT_CLASS} ${fieldErrors.title ? TX_INPUT_ERROR_CLASS : ''}`}
                />
                {/* Teks pesan error validasi judul */}
                {fieldErrors.title && (
                  <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.title}</p>
                )}
              </div>

              {/* Baris dua kolom: Periode Mulai dan Periode Selesai */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Input tanggal mulai periode */}
                <div className="space-y-1.5">
                  {/* Label tanggal mulai */}
                  <label htmlFor="note-start" className="block text-sm font-medium text-foreground">
                    Periode Mulai
                  </label>
                  {/* Pemilih tanggal mulai */}
                  <input
                    id="note-start"
                    type="date"
                    value={periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                    className={`${TX_INPUT_CLASS} ${
                      fieldErrors.periodStart ? TX_INPUT_ERROR_CLASS : ''
                    }`}
                  />
                  {/* Teks pesan error validasi tanggal mulai */}
                  {fieldErrors.periodStart && (
                    <p className="text-xs font-medium text-expense-soft-text">
                      {fieldErrors.periodStart}
                    </p>
                  )}
                </div>

                {/* Input tanggal selesai periode */}
                <div className="space-y-1.5">
                  {/* Label tanggal selesai */}
                  <label htmlFor="note-end" className="block text-sm font-medium text-foreground">
                    Periode Selesai
                  </label>
                  {/* Pemilih tanggal selesai */}
                  <input
                    id="note-end"
                    type="date"
                    value={periodEnd}
                    onChange={(e) => {
                      // Perbarui tanggal selesai periode.
                      setPeriodEnd(e.target.value);
                      // Hapus error validasi tanggal selesai saat diubah.
                      setFieldErrors((prev) => ({ ...prev, periodEnd: '' }));
                    }}
                    className={`${TX_INPUT_CLASS} ${
                      fieldErrors.periodEnd ? TX_INPUT_ERROR_CLASS : ''
                    }`}
                  />
                  {/* Teks pesan error validasi tanggal selesai */}
                  {fieldErrors.periodEnd && (
                    <p className="text-xs font-medium text-expense-soft-text">
                      {fieldErrors.periodEnd}
                    </p>
                  )}
                </div>
              </div>

              {/* Kolom input deskripsi catatan (opsional) */}
              <div className="space-y-1.5">
                {/* Label deskripsi opsional */}
                <label htmlFor="note-desc" className="block text-sm font-medium text-foreground">
                  Deskripsi <span className="font-normal text-muted">(Opsional)</span>
                </label>
                {/* Kotak teks multi-baris deskripsi catatan */}
                <textarea
                  id="note-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Keterangan singkat tujuan catatan ini..."
                  className={TX_INPUT_CLASS}
                />
              </div>
            </div>

            {/* Strip ringkasan 3 kolom yang otomatis menghitung total dari daftar item */}
            <div className="grid grid-cols-1 divide-y divide-border border-y border-border bg-surface-secondary/40 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {/* Total pemasukan sementara */}
              <div className="px-6 py-4">
                {/* Label kolom pemasukan */}
                <p className="text-xs font-medium text-muted">Total Pemasukan</p>
                {/* Nilai rupiah pemasukan berwarna hijau */}
                <p className="mt-1 tabular-nums text-lg font-bold text-income">
                  {formatCurrency(summary.totalIncome)}
                </p>
              </div>
              {/* Total pengeluaran sementara */}
              <div className="px-6 py-4">
                {/* Label kolom pengeluaran */}
                <p className="text-xs font-medium text-muted">Total Pengeluaran</p>
                {/* Nilai rupiah pengeluaran berwarna merah */}
                <p className="mt-1 tabular-nums text-lg font-bold text-expense">
                  {formatCurrency(summary.totalExpense)}
                </p>
              </div>
              {/* Selisih (pemasukan dikurangi pengeluaran) dengan pewarnaan otomatis */}
              <div className="px-6 py-4">
                {/* Label kolom selisih */}
                <p className="text-xs font-medium text-muted">Selisih</p>
                {/* Nilai selisih disertai tanda plus jika bernilai positif */}
                <p
                  className={`mt-1 tabular-nums text-lg font-bold ${
                    summary.difference > 0
                      ? 'text-income'
                      : summary.difference < 0
                        ? 'text-expense'
                        : 'text-foreground'
                  }`}
                >
                  {summary.difference > 0 ? '+' : ''}
                  {formatCurrency(summary.difference)}
                </p>
              </div>
            </div>

            {/* Bagian daftar item catatan dan tombol simpan utama */}
            <div className="space-y-4 p-6 sm:p-8">
              {/* Kepala daftar item berisi jumlah item dan tombol Tambah Item */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Judul sub-bagian beserta jumlah item saat ini */}
                <h2 className="text-sm font-bold text-foreground">
                  Daftar Item Catatan ({items.length})
                </h2>
                {/* Tombol pembuka modal tambah item baru */}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                  onPress={openAddItemModal}
                >
                  <Plus size={14} />
                  <span>Tambah Item</span>
                </Button>
              </div>

              {/* Tampilkan kotak kosong jika belum ada item, atau daftar baris item */}
              {items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface-secondary/40 px-4 py-8 text-center text-xs text-muted">
                  Belum ada item di catatan ini. Klik Tambah Item untuk memasukkan pos pemasukan
                  atau pengeluaran.
                </div>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border">
                  {items.map((item) => (
                    <div
                      key={item.key}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      {/* Informasi nama item, lencana jenis, tanggal, kategori, dan catatan */}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {item.name}
                          </p>
                          {/* Lencana berwarna hijau untuk Pemasukan dan merah untuk Pengeluaran */}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              item.type === 'income'
                                ? 'bg-income-soft text-income-soft-text'
                                : 'bg-expense-soft text-expense-soft-text'
                            }`}
                          >
                            {item.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                          </span>
                        </div>
                        <p className="text-xs text-muted">
                          {formatDate(item.item_date, dateFormat)}
                          {item.categoryName ? ` · ${item.categoryName}` : ''}
                          {item.notes ? ` · ${item.notes}` : ''}
                        </p>
                      </div>

                      {/* Nominal item beserta tombol edit dan hapus item */}
                      <div className="flex items-center gap-2">
                        <p
                          className={`tabular-nums text-sm font-bold ${
                            item.type === 'income' ? 'text-income' : 'text-expense'
                          }`}
                        >
                          {item.type === 'income' ? '+' : '-'}
                          {formatCurrency(item.amount)}
                        </p>
                        {/* Tombol ubah item */}
                        <button
                          type="button"
                          onClick={() => openEditItemModal(item)}
                          aria-label={`Ubah item ${item.name}`}
                          className="rounded-lg p-1.5 text-muted hover:bg-surface-secondary hover:text-foreground"
                        >
                {/* Ikon pensil */}
                          <Pencil size={14} />
                        </button>
                        {/* Tombol hapus item */}
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.key)}
                          aria-label={`Hapus item ${item.name}`}
                          className="rounded-lg p-1.5 text-muted hover:bg-expense-soft hover:text-expense-soft-text"
                        >
                {/* Ikon tempat sampah */}
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Baris tombol Batal dan Simpan Catatan di bagian bawah formulir */}
              <div className="flex justify-end gap-2.5 border-t border-border pt-6">
                <Button
                  type="button"
                  variant="secondary"
                  className="rounded-full px-5 font-medium"
                  onPress={() => navigate(isEditMode ? `/notes/${noteId}` : '/notes')}
                  isDisabled={submitting}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className="h-11 rounded-full px-6 font-semibold"
                  isDisabled={submitting}
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Catatan'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* Modal untuk menambah atau mengubah satu item catatan */}
      <Modal.Backdrop
        isOpen={itemModalOpen}
        onOpenChange={(open) => {
          // Tutup modal item jika pengguna klik di luar area atau tekan Escape.
          if (!open) setItemModalOpen(false);
        }}
      >
        {/* Wadah modal item yang mendukung scroll vertikal */}
        <Modal.Container scroll="inside">
          <Modal.Dialog className="sm:max-w-md">
            <Modal.CloseTrigger />
            {/* Judul modal berubah sesuai mode tambah atau ubah item */}
            <Modal.Header>
              <Modal.Heading>{editingItemKey ? 'Ubah Item Catatan' : 'Tambah Item Catatan'}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <div className="space-y-3.5">
                {/* Tombol pilihan jenis item: Pemasukan atau Pengeluaran */}
                <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-secondary p-1">
                  <button
                    type="button"
                    onClick={() =>
                      // Ubah ke pemasukan dan reset pilihan kategori karena daftarnya berbeda.
                      setItemForm((prev) => ({ ...prev, type: 'income', category_id: '' }))
                    }
                    className={`rounded-full py-1.5 text-xs font-semibold ${
                      itemForm.type === 'income' ? 'bg-income text-white' : 'text-muted'
                    }`}
                  >
                    Pemasukan
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      // Ubah ke pengeluaran dan reset pilihan kategori agar selalu sesuai jenis.
                      setItemForm((prev) => ({ ...prev, type: 'expense', category_id: '' }))
                    }
                    className={`rounded-full py-1.5 text-xs font-semibold ${
                      itemForm.type === 'expense' ? 'bg-expense text-white' : 'text-muted'
                    }`}
                  >
                    Pengeluaran
                  </button>
                </div>

                {/* Input nama item */}
                <div className="space-y-1">
                {/* Label input nama item */}
                  <label htmlFor="item-name" className="text-xs font-semibold text-foreground">
                    Nama Item
                  </label>
                  {/* Input teks nama item */}
                  <input
                    id="item-name"
                    type="text"
                    value={itemForm.name}
                    onChange={(e) => {
                      // Perbarui nama item di state modal.
                      setItemForm((prev) => ({ ...prev, name: e.target.value }));
                      // Hapus error validasi nama item saat mulai diperbaiki.
                      setItemErrors((prev) => ({ ...prev, name: '' }));
                    }}
                    placeholder="Contoh: Tiket Kereta, THR Keluarga"
                    className={`${TX_INPUT_CLASS} ${itemErrors.name ? TX_INPUT_ERROR_CLASS : ''}`}
                  />
                  {/* Pesan kesalahan validasi nama item */}
                  {itemErrors.name && (
                    <p className="text-xs text-expense-soft-text">{itemErrors.name}</p>
                  )}
                </div>

                {/* Baris responsif: 1 kolom di HP (< sm), 2 kolom sejajar di tablet/desktop (min-w-0 cegah overflow iOS). */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* Input nominal item berformat titik ribuan */}
                  <div className="min-w-0 space-y-1">
                    {/* Label input nominal item */}
                    <label htmlFor="item-amount" className="text-xs font-semibold text-foreground">
                      Nominal (Rp)
                    </label>
                    {/* Input teks angka dengan mode keyboard numerik */}
                    <input
                      id="item-amount"
                      type="text"
                      inputMode="decimal"
                      value={itemForm.amountInput}
                      onChange={(e) => {
                        // Format angka ribuan + maks 2 digit desimal.
                        setItemForm((prev) => ({
                          ...prev,
                          amountInput: formatThousandInput(e.target.value, prev.amountInput),
                        }));
                        // Hapus error validasi nominal item.
                        setItemErrors((prev) => ({ ...prev, amount: '' }));
                      }}
                      placeholder="0"
                      className={`${TX_INPUT_CLASS} tabular-nums font-semibold ${
                        itemErrors.amount ? TX_INPUT_ERROR_CLASS : ''
                      }`}
                    />
                    {/* Pesan kesalahan validasi nominal item */}
                    {itemErrors.amount && (
                      <p className="text-xs text-expense-soft-text">{itemErrors.amount}</p>
                    )}
                  </div>

                  {/* Input tanggal kejadian item */}
                  <div className="min-w-0 space-y-1">
                    {/* Label tanggal kejadian item */}
                    <label htmlFor="item-date" className="text-xs font-semibold text-foreground">
                      Tanggal
                    </label>
                    {/* Input pemilih tanggal */}
                    <input
                      id="item-date"
                      type="date"
                      value={itemForm.item_date}
                      onChange={(e) =>
                        setItemForm((prev) => ({ ...prev, item_date: e.target.value }))
                      }
                      className={TX_INPUT_CLASS}
                    />
                  </div>
                </div>

                {/* Dropdown kategori opsional yang sudah disaring sesuai jenis item */}
                <div className="space-y-1">
                  {/* Label pilihan kategori opsional */}
                  <label htmlFor="item-cat" className="text-xs font-semibold text-foreground">
                    Kategori <span className="font-normal text-muted">(Opsional)</span>
                  </label>
                  {/* Dropdown kategori opsional dengan panel popover membulat. */}
                  <FinSelect
                    id="item-cat"
                    value={itemForm.category_id}
                    // Simpan ID kategori opsional baru ke state modal item.
                    onChange={(val) =>
                      // Perbarui field category_id tanpa mengubah field lain.
                      setItemForm((prev) => ({ ...prev, category_id: val }))
                    }
                    // Opsi kosong nyata "Tanpa kategori" diikuti kategori sesuai jenis item.
                    options={[
                      // Opsi untuk item tanpa label kategori.
                      { value: '', label: 'Tanpa kategori' },
                      // Menampilkan pilihan kategori yang cocok dengan jenis item beserta titik warnanya.
                      ...filteredModalCategories.map((c) => ({
                        // ID kategori.
                        value: c.id,
                        // Nama kategori.
                        label: c.name,
                        // Titik warna kategori.
                        colorDot: c.color || '#64748B',
                      })),
                    ]}
                  />
                </div>

                {/* Kolom catatan tambahan khusus item (opsional) */}
                <div className="space-y-1">
                  {/* Label catatan tambahan item */}
                  <label htmlFor="item-notes" className="text-xs font-semibold text-foreground">
                    Catatan Tambahan <span className="font-normal text-muted">(Opsional)</span>
                  </label>
                  {/* Kotak teks multi-baris */}
                  <textarea
                    id="item-notes"
                    rows={2}
                    value={itemForm.notes}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, notes: e.target.value }))}
                    className={TX_INPUT_CLASS}
                  />
                </div>
              </div>
            </Modal.Body>
            {/* Footer modal item berisi tombol Batal dan Simpan Item */}
            <Modal.Footer>
              <div className="flex w-full gap-2.5">
                {/* Tombol batal menutup modal item */}
                <Button
                  variant="secondary"
                  className="flex-1 rounded-xl"
                  onPress={() => setItemModalOpen(false)}
                >
                  Batal
                </Button>
                {/* Tombol untuk menyimpan item ke state lokal */}
                <Button
                  variant="primary"
                  className="flex-1 rounded-xl font-semibold"
                  onPress={handleSaveItem}
                >
                  Simpan Item
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </div>
  );
}
