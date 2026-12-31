// Mengimpor hook React untuk efek samping (useEffect), nilai di-cache (useMemo), dan state (useState).
import { useEffect, useMemo, useState } from 'react';
// Mengimpor tautan, navigasi terprogram, dan pembaca parameter :id dari URL.
import { Link, useNavigate, useParams } from 'react-router-dom';
// Mengimpor komponen tombol dari pustaka HeroUI v3.
import { Button } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka yang dipakai di formulir ubah transaksi.
import { AlertCircle, ArrowLeft, ArrowLeftRight, TrendingDown, TrendingUp } from 'lucide-react';
// Mengimpor komponen editor alokasi dan helper validasi bersama dari TransactionFormModal.
import {
  // Komponen editor pembagian pos alokasi yang bisa dipakai ulang.
  SplitAllocationEditor,
  // Kelas CSS standar untuk kolom input dan select.
  TX_INPUT_CLASS,
  // Kelas CSS bingkai merah saat input tidak valid.
  TX_INPUT_ERROR_CLASS,
  // Fungsi pembuat satu baris split alokasi kosong dengan key unik.
  createEmptySplitRow,
  // Fungsi validasi baris pembagian alokasi sebelum dikirim ke database.
  validateSplitsForRpc,
} from '../../components/transactions/TransactionFormModal';
// Mengimpor helper pemformat ribuan dan penerjemah pesan error database.
import { formatThousandInput, translatePocketError } from '../../constants/pocketOptions';
// Mengimpor komponen dropdown membulat seragam FinTrack berbasis HeroUI v3.
import FinSelect from '../../components/ui/FinSelect';
// Mengimpor hook autentikasi untuk memperoleh data pengguna yang sedang masuk.
import { useAuth } from '../../context/AuthContext';
// Mengimpor hook notifikasi toast global untuk umpan balik setelah perubahan tersimpan.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor fungsi database untuk memuat transaksi, konteks formulir, dan menyimpan perubahan.
import {
  // Mengambil detail satu transaksi berdasarkan id.
  fetchTransactionById,
  // Mengambil daftar kantong aktif, pos alokasi, dan kategori.
  fetchTransactionFormContext,
  // Memperbarui transaksi secara atomik lewat RPC update_transaction.
  updateTransaction,
} from '../../services/transactionService';
// Mengimpor helper untuk mengubah teks nominal berformat ribuan menjadi angka murni.
import { parseCurrencyInput } from '../../utils/formatters';

// Konfigurasi tab 3 jenis transaksi beserta label, ikon, dan warna aktif kontras tinggi (Light & Dark Mode).
const TYPE_TABS = [
  // Tab pemasukan uang masuk.
  {
    value: 'income',
    label: 'Pemasukan',
    Icon: TrendingUp,
    activeClass: 'bg-[#16A36A] text-white shadow-sm',
  },
  // Tab pengeluaran uang keluar.
  {
    value: 'expense',
    label: 'Pengeluaran',
    Icon: TrendingDown,
    activeClass: 'bg-rose-600 text-white shadow-sm',
  },
  // Tab pindah saldo antar kantong.
  {
    value: 'transfer',
    label: 'Pindah Saldo',
    Icon: ArrowLeftRight,
    activeClass: 'bg-[#2563EB] text-white shadow-sm',
  },
];

// Halaman Ubah Transaksi (/transactions/:id/edit).
export default function EditTransactionPage() {
  // Mengambil id transaksi dari URL dan menamainya transactionId agar lebih jelas.
  const { id: transactionId } = useParams();
  // Hook navigasi untuk pindah halaman secara terprogram.
  const navigate = useNavigate();
  // Mengambil data user yang sedang masuk dari AuthContext.
  const { user } = useAuth();
  // Mengambil helper notifikasi toast global.
  const { notifyTransaction } = useFeedback();

  // State untuk menyimpan daftar kantong aktif dan kategori sebagai opsi dropdown.
  const [context, setContext] = useState({ pockets: [], categories: [] });
  // State penanda data transaksi lama masih dimuat.
  const [loading, setLoading] = useState(true);
  // State penanda proses penyimpanan perubahan ke server sedang berlangsung.
  const [submitting, setSubmitting] = useState(false);
  // State pesan error umum di bagian atas formulir.
  const [errorMessage, setErrorMessage] = useState('');
  // State objek pesan error per kolom (amount, title, date, pocket, category, dll.).
  const [fieldErrors, setFieldErrors] = useState({});

  // State jenis transaksi yang sedang dipilih ('income', 'expense', atau 'transfer').
  const [type, setType] = useState('expense');
  // State nominal transaksi dalam bentuk teks berformat titik ribuan.
  const [amountInput, setAmountInput] = useState('');
  // State nama atau deskripsi transaksi.
  const [title, setTitle] = useState('');
  // State tanggal transaksi berformat YYYY-MM-DD.
  const [transactionDate, setTransactionDate] = useState('');
  // State id kategori terpilih (tidak dipakai saat jenis transaksi 'transfer').
  const [categoryId, setCategoryId] = useState('');
  // State id kantong utama (kantong sumber atau tujuan tergantung jenis transaksi).
  const [pocketId, setPocketId] = useState('');
  // State id kantong tujuan khusus transaksi pindah saldo.
  const [toPocketId, setToPocketId] = useState('');
  // State catatan tambahan opsional milik transaksi.
  const [notes, setNotes] = useState('');
  // State daftar baris pembagian pos alokasi sumber (pengeluaran & transfer).
  const [sourceSplits, setSourceSplits] = useState([createEmptySplitRow()]);
  // State daftar baris pembagian pos alokasi tujuan (pemasukan & transfer).
  const [destinationSplits, setDestinationSplits] = useState([createEmptySplitRow()]);

  // Memuat transaksi lama dan opsi dropdown secara paralel saat halaman dibuka.
  useEffect(() => {
    // Hentikan bila user belum siap atau id transaksi tidak ada di URL.
    if (!user?.id || !transactionId) return;
    // Penanda pembatalan agar tidak memanggil setState setelah komponen ditutup.
    let cancelled = false;
    // Tampilkan indikator loading selama data diambil.
    setLoading(true);

    // Jalankan kedua query database secara bersamaan agar lebih cepat.
    Promise.all([
      // Query detail transaksi lama berdasarkan id.
      fetchTransactionById(user.id, transactionId),
      // Query daftar kantong aktif, pos alokasi, dan kategori.
      fetchTransactionFormContext(user.id),
    ])
      // Saat kedua permintaan selesai, terima pasangan hasil [tx, ctx].
      .then(([tx, ctx]) => {
        // Abaikan hasil bila pengguna sudah meninggalkan halaman.
        if (cancelled) return;
        // Bila transaksi tidak ditemukan, arahkan kembali ke daftar transaksi.
        if (!tx) {
          // replace: true agar tombol kembali browser tidak balik ke halaman kosong.
          navigate('/transactions', { replace: true });
          // Keluar lebih awal supaya state tidak diisi dengan data kosong.
          return;
        }
        // Simpan pilihan kantong dan kategori.
        setContext(ctx);
        // Isi ulang jenis transaksi dari data lama.
        setType(tx.type);
        // Format angka nominal ke tampilan ribuan + desimal koma (tanpa memotong koma).
        setAmountInput(formatThousandInput(Number(tx.amount)));
        // Isi ulang judul transaksi atau string kosong bila null.
        setTitle(tx.title || '');
        // Isi ulang tanggal transaksi lama.
        setTransactionDate(tx.transaction_date || '');
        // Isi ulang id kategori lama atau kosong bila pindah saldo.
        setCategoryId(tx.category_id || '');
        // Isi ulang id kantong utama lama.
        setPocketId(tx.pocket_id || '');
        // Isi ulang id kantong tujuan lama (khusus pindah saldo).
        setToPocketId(tx.to_pocket_id || '');
        // Isi ulang catatan lama atau string kosong bila tidak ada.
        setNotes(tx.notes || '');
        // Ubah pembagian alokasi sumber lama ke format baris editor (atau 1 baris kosong jika tidak ada).
        setSourceSplits(
          // Cek apakah transaksi lama mempunyai alokasi sumber.
          tx.sourceSplits.length > 0
            // Petakan tiap split sumber ke objek baris editor.
            ? tx.sourceSplits.map((s) =>
                // Format nominal split lama (preservasi desimal 2 digit).
                createEmptySplitRow(s.allocation_id, formatThousandInput(Number(s.amount)))
              )
            // Jika tidak ada split sumber, siapkan 1 baris kosong.
            : [createEmptySplitRow()]
        );
        // Ubah pembagian alokasi tujuan lama ke format baris editor (atau 1 baris kosong jika tidak ada).
        setDestinationSplits(
          // Cek apakah transaksi lama mempunyai alokasi tujuan.
          tx.destinationSplits.length > 0
            // Petakan tiap split tujuan ke objek baris editor.
            ? tx.destinationSplits.map((s) =>
                // Format nominal split lama (preservasi desimal 2 digit).
                createEmptySplitRow(s.allocation_id, formatThousandInput(Number(s.amount)))
              )
            // Jika tidak ada split tujuan, siapkan 1 baris kosong.
            : [createEmptySplitRow()]
        );
      })
      // Tangkap error jika salah satu query database gagal.
      .catch((err) => {
        // Tampilkan pesan error ramah pemula jika pemuatan gagal.
        if (!cancelled) setErrorMessage(translatePocketError(err));
      })
      // Blok ini selalu berjalan baik sukses maupun gagal.
      .finally(() => {
        // Matikan indikator loading setelah selesai.
        if (!cancelled) setLoading(false);
      });

    // Fungsi pembersih efek saat komponen dilepas atau dependensi berubah.
    return () => {
      // Tandai bahwa komponen sudah tidak aktif.
      cancelled = true;
    };
  }, [user?.id, transactionId, navigate]);

  // Mencari objek lengkap kantong utama yang sedang dipilih.
  const sourcePocket = useMemo(
    // Kembalikan kantong yang id-nya cocok atau null bila belum ada.
    () => context.pockets.find((p) => p.id === pocketId) || null,
    // Hitung ulang hanya jika daftar kantong atau pocketId berubah.
    [context.pockets, pocketId]
  );
  // Mencari objek lengkap kantong tujuan (untuk transaksi pindah saldo).
  const destPocket = useMemo(
    // Kembalikan kantong tujuan yang id-nya cocok atau null.
    () => context.pockets.find((p) => p.id === toPocketId) || null,
    // Hitung ulang hanya jika daftar kantong atau toPocketId berubah.
    [context.pockets, toPocketId]
  );
  // Menyaring kategori dropdown agar hanya menampilkan kategori sesuai jenis transaksi.
  const filteredCategories = useMemo(
    // Ambil kategori dengan type sama dengan tab aktif.
    () => context.categories.filter((c) => c.type === type),
    // Hitung ulang hanya jika daftar kategori atau tab jenis berubah.
    [context.categories, type]
  );

  // Mengubah teks nominal input menjadi angka murni untuk validasi dan penyimpanan.
  const numericAmount = parseCurrencyInput(amountInput);

  // Validasi dan simpan perubahan secara atomik lewat RPC update_transaction.
  const handleSubmit = async (event) => {
    // Mencegah halaman dimuat ulang secara bawaan oleh form HTML.
    event.preventDefault();
    // Bersihkan pesan error lama sebelum memvalidasi ulang.
    setErrorMessage('');

    // Penampung daftar error validasi untuk tiap kolom.
    const nextErrors = {};
    // Pastikan nominal lebih besar dari nol.
    if (numericAmount <= 0) nextErrors.amount = 'Nominal harus lebih besar dari Rp 0.';
    // Pastikan nama atau deskripsi transaksi tidak kosong.
    if (!title.trim()) nextErrors.title = 'Nama transaksi wajib diisi.';
    // Pastikan tanggal transaksi sudah dipilih.
    if (!transactionDate) nextErrors.date = 'Tanggal transaksi wajib diisi.';
    // Pastikan kantong utama sudah dipilih.
    if (!pocketId) nextErrors.pocket = 'Pilih kantong terlebih dahulu.';
    // Selain transfer, kategori wajib dipilih.
    if (type !== 'transfer' && !categoryId) nextErrors.category = 'Pilih kategori transaksi.';
    // Penanda pindah saldo antar pos alokasi dalam kantong yang sama.
    const isSamePocketTransfer = type === 'transfer' && Boolean(toPocketId) && toPocketId === pocketId;
    // Untuk transfer, kantong tujuan wajib diisi; boleh sama dengan kantong asal bila ber-alokasi.
    if (type === 'transfer') {
      if (!toPocketId) {
        nextErrors.toPocket = 'Pilih kantong tujuan pindah saldo.';
      } else if (isSamePocketTransfer && !sourcePocket?.has_allocation) {
        nextErrors.toPocket =
          'Pindah saldo pada kantong yang sama hanya tersedia untuk kantong ber-alokasi.';
      }
    }

    // Menyiapkan payload pembagian alokasi sumber yang akan dikirim ke database.
    let rpcSourceSplits = null;
    // Menyiapkan payload pembagian alokasi tujuan yang akan dikirim ke database.
    let rpcDestSplits = null;

    // Jika pemasukan ke kantong beralokasi, validasi pembagian alokasi tujuan (izinkan pos Target).
    if (type === 'income' && sourcePocket?.has_allocation) {
      // checkBalance false karena pemasukan menambah saldo; izinkan alokasi milik Target aktif.
      const res = validateSplitsForRpc(destinationSplits, sourcePocket, numericAmount, 'alokasi tujuan', false, true);
      // Simpan pesan error bila pembagian tidak pas atau tidak valid.
      if (res.error) nextErrors.destSplits = res.error;
      // Simpan array split tervalidasi untuk payload RPC.
      rpcDestSplits = res.rpcSplits;
    }
    // Jika pengeluaran dari kantong beralokasi, validasi pembagian alokasi sumber (izinkan pos Target aktif).
    if (type === 'expense' && sourcePocket?.has_allocation) {
      // checkBalance false saat edit karena saldo lama akan dibatalkan otomatis oleh RPC.
      const res = validateSplitsForRpc(sourceSplits, sourcePocket, numericAmount, 'alokasi sumber', false, true);
      // Simpan pesan error bila pembagian sumber tidak valid.
      if (res.error) nextErrors.sourceSplits = res.error;
      // Simpan array split sumber tervalidasi.
      rpcSourceSplits = res.rpcSplits;
    }
    // Jika pindah saldo, cek pembagian alokasi pada kedua kantong apabila aktif.
    if (type === 'transfer') {
      // Validasi pos alokasi asal bila kantong asal memakai fitur alokasi.
      if (sourcePocket?.has_allocation) {
        // Panggil helper validasi untuk alokasi asal (izinkan pos Target aktif).
        const resSrc = validateSplitsForRpc(sourceSplits, sourcePocket, numericAmount, 'alokasi asal', false, true);
        // Catat error jika alokasi asal belum sesuai.
        if (resSrc.error) nextErrors.sourceSplits = resSrc.error;
        // Simpan array split asal.
        rpcSourceSplits = resSrc.rpcSplits;
      }
      // Validasi pos alokasi tujuan bila kantong tujuan memakai fitur alokasi (izinkan pos Target).
      if (destPocket?.has_allocation) {
        // Panggil helper validasi untuk alokasi tujuan.
        const resDst = validateSplitsForRpc(destinationSplits, destPocket, numericAmount, 'alokasi tujuan', false, true);
        // Catat error jika alokasi tujuan belum sesuai.
        if (resDst.error) nextErrors.destSplits = resDst.error;
        // Simpan array split tujuan.
        rpcDestSplits = resDst.rpcSplits;
      }
      // Pada transfer sesama kantong, pos alokasi tujuan tidak boleh tumpang tindih dengan pos alokasi asal.
      if (isSamePocketTransfer && rpcSourceSplits && rpcDestSplits) {
        const srcIds = new Set(rpcSourceSplits.map((s) => s.allocation_id));
        if (rpcDestSplits.some((d) => srcIds.has(d.allocation_id))) {
          nextErrors.destSplits = 'Pilih pos alokasi tujuan yang berbeda dari pos alokasi asal.';
        }
      }
    }

    // Jika masih ada minimal 1 error validasi, hentikan penyimpanan dan tampilkan tanda merah.
    if (Object.keys(nextErrors).length > 0) {
      // Simpan seluruh error per kolom agar bingkai input berubah merah.
      setFieldErrors(nextErrors);
      // Tampilkan pesan ringkas di bagian atas formulir.
      setErrorMessage('Mohon periksa kolom yang ditandai merah.');
      // Batalkan pengiriman ke server.
      return;
    }

    // Bersihkan error kolom setelah seluruh validasi lolos.
    setFieldErrors({});
    // Aktifkan indikator proses penyimpanan.
    setSubmitting(true);
    // Jalankan pembaruan transaksi di dalam try/catch.
    try {
      // Kirim seluruh perubahan transaksi ke database agar saldo lama dibatalkan dan saldo baru diterapkan.
      await updateTransaction(transactionId, {
        // Jenis transaksi terbaru.
        type,
        // Nominal berupa angka murni.
        amount: numericAmount,
        // Judul transaksi terbaru.
        title,
        // ID kantong utama.
        pocketId,
        // Tanggal transaksi (YYYY-MM-DD).
        transactionDate,
        // Kategori dikosongkan (null) bila jenis transaksi adalah pindah saldo.
        categoryId: type === 'transfer' ? null : categoryId,
        // Kantong tujuan hanya dikirim bila jenis transaksi adalah pindah saldo.
        toPocketId: type === 'transfer' ? toPocketId : null,
        // Catatan tambahan opsional.
        notes,
        // Pembagian pos alokasi sumber (atau null jika tidak beralokasi).
        sourceSplits: rpcSourceSplits,
        // Pembagian pos alokasi tujuan (atau null jika tidak beralokasi).
        destinationSplits: rpcDestSplits,
      });
      const allocMap = new Map((sourcePocket?.allocations || []).map((a) => [a.id, a.name]));
      const srcAllocLabel = isSamePocketTransfer
        ? (rpcSourceSplits || []).map((s) => allocMap.get(s.allocation_id) || 'Alokasi').join(', ')
        : '';
      const dstAllocLabel = isSamePocketTransfer
        ? (rpcDestSplits || []).map((d) => allocMap.get(d.allocation_id) || 'Alokasi').join(', ')
        : '';

      // Munculkan toast sukses hanya setelah RPC update_transaction berhasil.
      notifyTransaction({
        // Menandai ini aksi pembaruan transaksi lama.
        action: 'update',
        // Jenis transaksi terbaru.
        type,
        // Nominal transaksi terbaru.
        amount: numericAmount,
        // Nama transaksi terbaru.
        title: title.trim(),
        // Nama kantong utama (plus pos alokasi bila transfer sesama kantong).
        pocketName: isSamePocketTransfer
          ? `${sourcePocket?.name || ''} (${srcAllocLabel})`
          : sourcePocket?.name || '',
        // Nama kantong tujuan jika transfer (plus pos alokasi bila sesama kantong).
        toPocketName: isSamePocketTransfer
          ? `${destPocket?.name || ''} (${dstAllocLabel})`
          : destPocket?.name || '',
      });
      // Setelah berhasil tersimpan, kembali ke halaman rincian transaksi tersebut.
      navigate(`/transactions/${transactionId}`, { replace: true });
    } catch (err) {
      // Tampilkan pesan error yang sudah diterjemahkan bila server menolak perubahan.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan status submitting agar tombol kembali aktif.
      setSubmitting(false);
    }
  };

  // Merender tampilan halaman ubah transaksi.
  return (
    // Wadah tengah dengan lebar maksimal 720px agar formulir nyaman dibaca.
    <div className="mx-auto max-w-[720px] space-y-5">
      {/* Tautan kembali ke halaman rincian transaksi. */}
      <Link
        to={`/transactions/${transactionId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
      >
        {/* Ikon panah kiri. */}
        <ArrowLeft size={16} />
        {/* Teks tautan kembali. */}
        <span>Kembali ke Rincian Transaksi</span>
      </Link>

      {/* Kartu utama formulir bergaya buku besar. */}
      <section className="ft-ledger-sheet p-6 sm:p-8">
        {/* Judul halaman dan penjelasan singkat efek pengubahan saldo. */}
        <div className="border-b border-border pb-5">
          {/* Judul utama halaman ubah transaksi. */}
          <h1 className="text-2xl font-bold text-foreground">Ubah Transaksi</h1>
          {/* Penjelasan ramah pemula mengenai pembalikan saldo lama otomatis. */}
          <p className="mt-1 text-xs text-muted">
            Saldo lama akan dibatalkan otomatis lalu diganti dengan data transaksi terbaru.
          </p>
        </div>

        {/* Tampilkan teks loading selama data transaksi lama diambil, lalu tampilkan formulir. */}
        {loading ? (
          // Indikator teks loading sementara.
          <div className="py-12 text-center text-sm text-muted">Memuat data transaksi...</div>
        ) : (
          // Formulir ubah transaksi dengan validasi manual (noValidate mematikan tooltip bawaan browser).
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {/* Pemilih 3 jenis transaksi simetris 3 kolom (ikon atas di mobile sempit agar 1 baris rapi). */}
            <div
              role="tablist"
              aria-label="Jenis transaksi"
              className="grid grid-cols-3 gap-1 rounded-xl border border-slate-300/80 bg-slate-200/90 p-1 dark:border-white/10 dark:bg-slate-950/75"
            >
              {/* Merender ketiga tombol tab dari konstanta TYPE_TABS. */}
              {TYPE_TABS.map(({ value, label, Icon, activeClass }) => {
                const isActive = type === value;
                return (
                  // Tombol tab jenis transaksi individual.
                  <button
                    // Key unik React sesuai jenis transaksi.
                    key={value}
                    // Gunakan type="button" agar tidak memicu submit form.
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    // Ganti jenis transaksi lalu reset kategori dan error kolom.
                    onClick={() => {
                      // Simpan jenis transaksi yang baru diklik.
                      setType(value);
                      // Kosongkan kategori karena daftar kategori berbeda tiap jenis.
                      setCategoryId('');
                      // Bersihkan pesan error validasi lama.
                      setFieldErrors({});
                    }}
                    className={`flex min-w-0 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1 py-2 text-[11px] font-semibold tracking-[-0.01em] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs md:text-sm ${
                      isActive
                        ? activeClass
                        : 'text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
                    }`}
                  >
                    {/* Ikon jenis transaksi. */}
                    <Icon size={14} className="shrink-0" aria-hidden="true" />
                    {/* Nama jenis transaksi. */}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Kotak pesan error umum hanya muncul bila ada error. */}
            {errorMessage && (
              // Banner merah lembut dengan ikon peringatan.
              <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text">
                {/* Ikon tanda seru penanda kesalahan. */}
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                {/* Teks pesan error. */}
                <p>{errorMessage}</p>
              </div>
            )}

            {/* Baris input Nominal dan Tanggal (2 kolom di layar sm ke atas). */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Kolom input nominal rupiah. */}
              <div className="space-y-1.5">
                {/* Label kolom nominal. */}
                <label htmlFor="edit-tx-amount" className="block text-sm font-medium text-foreground">
                  Nominal
                </label>
                {/* Pembungkus relatif untuk menempatkan awalan 'Rp' di sisi kiri input. */}
                <div className="relative">
                  {/* Awalan mata uang Rp yang tidak menangkap klik. */}
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                    Rp
                  </span>
                  {/* Input teks numerik yang otomatis diformat titik ribuan saat diketik. */}
                  <input
                    id="edit-tx-amount"
                    type="text"
                    // Menampilkan papan ketik desimal di perangkat seluler (iOS/Android).
                    inputMode="decimal"
                    value={amountInput}
                    // Format ulang teks angka ribuan + maks 2 digit desimal setiap kali pengguna mengetik.
                    onChange={(e) => setAmountInput(formatThousandInput(e.target.value, amountInput))}
                    // Tambahkan bingkai merah bila kolom nominal tidak valid.
                    className={`${TX_INPUT_CLASS} tabular-nums pl-11 font-bold ${
                      fieldErrors.amount ? TX_INPUT_ERROR_CLASS : ''
                    }`}
                  />
                </div>
                {/* Pesan error khusus kolom nominal. */}
                {fieldErrors.amount && (
                  // Teks peringatan kecil berwarna merah.
                  <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.amount}</p>
                )}
              </div>

              {/* Kolom input tanggal transaksi. */}
              <div className="space-y-1.5">
                {/* Label kolom tanggal. */}
                <label htmlFor="edit-tx-date" className="block text-sm font-medium text-foreground">
                  Tanggal
                </label>
                {/* Pemilih tanggal standar browser. */}
                <input
                  id="edit-tx-date"
                  type="date"
                  value={transactionDate}
                  // Simpan nilai tanggal terbaru ke state.
                  onChange={(e) => setTransactionDate(e.target.value)}
                  className={TX_INPUT_CLASS}
                />
              </div>
            </div>

            {/* Kolom input Nama / Deskripsi Transaksi. */}
            <div className="space-y-1.5">
              {/* Label kolom nama transaksi. */}
              <label htmlFor="edit-tx-title" className="block text-sm font-medium text-foreground">
                Nama / Deskripsi Transaksi
              </label>
              {/* Input teks judul transaksi. */}
              <input
                id="edit-tx-title"
                type="text"
                value={title}
                // Simpan teks judul terbaru ke state.
                onChange={(e) => setTitle(e.target.value)}
                // Tambahkan bingkai merah bila kolom nama kosong.
                className={`${TX_INPUT_CLASS} ${fieldErrors.title ? TX_INPUT_ERROR_CLASS : ''}`}
              />
              {/* Pesan error khusus kolom nama transaksi. */}
              {fieldErrors.title && (
                // Teks peringatan kecil berwarna merah.
                <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.title}</p>
              )}
            </div>

            {/* Dropdown Kategori hanya muncul untuk pemasukan dan pengeluaran. */}
            {type !== 'transfer' && (
              // Wadah kolom pilihan kategori.
              <div className="space-y-1.5">
                {/* Label kolom kategori. */}
                <label htmlFor="edit-tx-category" className="block text-sm font-medium text-foreground">
                  Kategori
                </label>
                {/* Dropdown daftar kategori yang sudah disaring sesuai jenis transaksi dengan panel membulat. */}
                <FinSelect
                  id="edit-tx-category"
                  value={categoryId}
                  // Perbarui state categoryId saat pengguna memilih kategori.
                  onChange={(val) => {
                    // Simpan ID kategori pilihan baru.
                    setCategoryId(val);
                    // Hapus pesan error validasi kolom kategori.
                    setFieldErrors((prev) => ({ ...prev, category: '' }));
                  }}
                  hasError={Boolean(fieldErrors.category)}
                  disabled={submitting}
                  placeholder="Pilih kategori..."
                  // Daftar opsi kategori yang sesuai jenis transaksi beserta titik warnanya.
                  options={filteredCategories.map((c) => ({
                    // ID kategori sebagai nilai pilihan.
                    value: c.id,
                    // Nama kategori.
                    label: c.name,
                    // Warna identitas kategori.
                    colorDot: c.color || '#64748B',
                  }))}
                />
                {/* Pesan error khusus kolom kategori. */}
                {fieldErrors.category && (
                  // Teks peringatan kecil berwarna merah.
                  <p className="text-xs font-medium text-expense-soft-text">
                    {fieldErrors.category}
                  </p>
                )}
              </div>
            )}

            {/* Dropdown Kantong (menjadi 2 kolom bila jenis transaksi adalah pindah saldo). */}
            <div className={`grid grid-cols-1 gap-4 ${type === 'transfer' ? 'sm:grid-cols-2' : ''}`}>
              {/* Kolom pilihan kantong utama atau kantong asal. */}
              <div className="space-y-1.5">
                {/* Label menyesuaikan apakah ini pindah saldo atau bukan. */}
                <label htmlFor="edit-tx-pocket" className="block text-sm font-medium text-foreground">
                  {type === 'transfer' ? 'Kantong Asal' : 'Kantong'}
                </label>
                {/* Dropdown pemilihan kantong utama dengan panel membulat. */}
                <FinSelect
                  id="edit-tx-pocket"
                  value={pocketId}
                  // Saat kantong berganti, reset baris split agar tidak merujuk ke pos kantong lama.
                  onChange={(val) => {
                    // Simpan kantong utama yang baru.
                    setPocketId(val);
                    // Reset pembagian alokasi sumber.
                    setSourceSplits([createEmptySplitRow()]);
                    // Reset pembagian alokasi tujuan.
                    setDestinationSplits([createEmptySplitRow()]);
                    // Kosongkan error validasi kantong.
                    setFieldErrors((prev) => ({ ...prev, pocket: '' }));
                  }}
                  disabled={submitting}
                  placeholder="Pilih kantong..."
                  // Daftar seluruh kantong aktif milik pengguna beserta titik warnanya.
                  options={context.pockets.map((p) => ({
                    // ID kantong sebagai nilai pilihan.
                    value: p.id,
                    // Nama kantong.
                    label: p.name,
                    // Warna identitas kantong.
                    colorDot: p.color || '#142B4A',
                  }))}
                />
              </div>

              {/* Dropdown Kantong Tujuan tambahan khusus pindah saldo. */}
              {type === 'transfer' && (
                // Wadah kolom pilihan kantong tujuan.
                <div className="space-y-1.5">
                  {/* Label kantong tujuan. */}
                  <label htmlFor="edit-tx-to-pocket" className="block text-sm font-medium text-foreground">
                    Kantong Tujuan
                  </label>
                  {/* Pilihan kantong tujuan yang mengecualikan kantong asal dengan panel membulat. */}
                  <FinSelect
                    id="edit-tx-to-pocket"
                    value={toPocketId}
                    // Saat kantong tujuan berganti, reset pembagian alokasi tujuan.
                    onChange={(val) => {
                      // Simpan kantong tujuan yang baru.
                      setToPocketId(val);
                      // Reset pembagian alokasi tujuan agar cocok dengan kantong baru.
                      setDestinationSplits([createEmptySplitRow()]);
                      // Bersihkan pesan error validasi kantong tujuan.
                      setFieldErrors((prev) => ({ ...prev, toPocket: '' }));
                    }}
                    hasError={Boolean(fieldErrors.toPocket)}
                    disabled={submitting}
                    placeholder="Pilih kantong tujuan..."
                    // Izinkan memilih kantong yang sama bila kantong tersebut memakai fitur alokasi.
                    options={context.pockets
                      .filter((p) => p.id !== pocketId || p.has_allocation)
                      // Ubah tiap kantong menjadi objek opsi FinSelect.
                      .map((p) => ({
                        // ID kantong tujuan.
                        value: p.id,
                        // Nama kantong tujuan.
                        label: p.name,
                        // Penanda antar alokasi bila sama dengan kantong asal.
                        description:
                          p.id === pocketId ? 'Antar alokasi (kantong sama)' : undefined,
                        // Warna identitas kantong tujuan.
                        colorDot: p.color || '#142B4A',
                      }))}
                  />
                  {/* Pesan error khusus kolom kantong tujuan. */}
                  {fieldErrors.toPocket && (
                    // Teks peringatan kecil berwarna merah.
                    <p className="text-xs font-medium text-expense-soft-text">
                      {fieldErrors.toPocket}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Editor pembagian pos alokasi sumber untuk pengeluaran atau transfer dari kantong beralokasi. */}
            {(type === 'expense' || type === 'transfer') && sourcePocket?.has_allocation && (
              // Komponen editor alokasi yang bisa dipecah ke beberapa pos.
              <SplitAllocationEditor
                // Judul editor menyertakan nama kantong asal.
                title={`Pos Alokasi Sumber (${sourcePocket.name})`}
                // Objek kantong sumber beserta daftar posnya.
                pocket={sourcePocket}
                // Array baris alokasi sumber saat ini.
                splits={sourceSplits}
                // Fungsi pembaru baris alokasi sumber.
                onChangeSplits={setSourceSplits}
                // Total nominal yang harus terbagi habis.
                totalAmount={numericAmount}
                // Pesan error khusus alokasi sumber bila ada.
                errorText={fieldErrors.sourceSplits}
                // Nonaktifkan saat proses simpan berjalan.
                disabled={submitting}
                // Izinkan sumber pengeluaran/transfer memakai pos Target aktif (saldo Target ikut berubah).
                allowLockedAllocations
              />
            )}

            {/* Editor pembagian pos alokasi tujuan untuk pemasukan ke kantong beralokasi. */}
            {type === 'income' && sourcePocket?.has_allocation && (
              // Komponen editor alokasi untuk dana masuk.
              <SplitAllocationEditor
                // Judul editor menyertakan nama kantong penerima.
                title={`Pos Alokasi Tujuan (${sourcePocket.name})`}
                // Objek kantong penerima beserta daftar posnya.
                pocket={sourcePocket}
                // Array baris alokasi tujuan saat ini.
                splits={destinationSplits}
                // Fungsi pembaru baris alokasi tujuan.
                onChangeSplits={setDestinationSplits}
                // Total nominal yang harus terbagi habis.
                totalAmount={numericAmount}
                // Pesan error khusus alokasi tujuan bila ada.
                errorText={fieldErrors.destSplits}
                // Nonaktifkan saat proses simpan berjalan.
                disabled={submitting}
                // Izinkan pemasukan masuk ke alokasi milik Target aktif.
                allowLockedAllocations
              />
            )}

            {/* Editor pembagian pos alokasi tujuan untuk transfer menuju kantong beralokasi. */}
            {type === 'transfer' && destPocket?.has_allocation && (
              // Komponen editor alokasi pada kantong tujuan pindah saldo.
              <SplitAllocationEditor
                // Judul editor menyertakan nama kantong tujuan.
                title={`Pos Alokasi Tujuan (${destPocket.name})`}
                // Objek kantong tujuan beserta daftar posnya.
                pocket={destPocket}
                // Array baris alokasi tujuan saat ini.
                splits={destinationSplits}
                // Fungsi pembaru baris alokasi tujuan.
                onChangeSplits={setDestinationSplits}
                // Total nominal yang harus terbagi habis.
                totalAmount={numericAmount}
                // Pesan error khusus alokasi tujuan bila ada.
                errorText={fieldErrors.destSplits}
                // Nonaktifkan saat proses simpan berjalan.
                disabled={submitting}
                // Izinkan pindah saldo masuk ke alokasi milik Target aktif.
                allowLockedAllocations
                // Jika pindah saldo di kantong yang sama, larang memilih ulang pos alokasi asal.
                excludedAllocationIds={
                  toPocketId === pocketId
                    ? sourceSplits.map((s) => s.allocationId).filter(Boolean)
                    : []
                }
              />
            )}

            {/* Kolom input catatan tambahan opsional. */}
            <div className="space-y-1.5">
              {/* Label catatan dengan penanda opsional. */}
              <label htmlFor="edit-tx-notes" className="block text-sm font-medium text-foreground">
                Catatan <span className="font-normal text-muted">(Opsional)</span>
              </label>
              {/* Area teks dua baris untuk menulis keterangan tambahan. */}
              <textarea
                id="edit-tx-notes"
                rows={2}
                value={notes}
                // Simpan isi catatan terbaru ke state.
                onChange={(e) => setNotes(e.target.value)}
                className={TX_INPUT_CLASS}
              />
            </div>

            {/* Baris tombol Batal dan Simpan Perubahan di bagian bawah formulir. */}
            <div className="flex justify-end gap-2.5 border-t border-border pt-5">
              {/* Tombol sekunder untuk membatalkan ubahan dan kembali ke halaman rincian. */}
              <Button
                variant="secondary"
                className="rounded-full px-5 font-medium"
                // Arahkan kembali ke halaman rincian tanpa menyimpan perubahan.
                onPress={() => navigate(`/transactions/${transactionId}`)}
                // Nonaktifkan saat penyimpanan sedang berjalan.
                isDisabled={submitting}
              >
                Batal
              </Button>
              {/* Tombol utama untuk mengirim perubahan formulir. */}
              <Button
                type="submit"
                variant="primary"
                className="rounded-full px-6 font-semibold"
                // Nonaktifkan agar tidak terjadi klik ganda saat menyimpan.
                isDisabled={submitting}
              >
                {/* Ubah teks tombol selama proses penyimpanan berlangsung. */}
                {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
