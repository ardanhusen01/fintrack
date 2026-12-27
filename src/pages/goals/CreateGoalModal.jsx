// Mengimpor hook React untuk state, memoization (penyimpanan hasil hitung), dan efek samping.
import { useEffect, useMemo, useState } from 'react';
// Mengimpor komponen tombol dan modal dari HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon peringatan untuk pesan kesalahan.
import { AlertCircle } from 'lucide-react';
// Mengimpor kelas CSS standar untuk kolom input dan gaya saat input tidak valid.
import {
  // Kelas dasar input agar seragam dengan formulir transaksi.
  TX_INPUT_CLASS,
  // Kelas tambahan berwarna merah ketika terjadi kesalahan validasi input.
  TX_INPUT_ERROR_CLASS,
} from '../../components/transactions/TransactionFormModal';
// Mengimpor komponen dropdown membulat seragam FinTrack berbasis HeroUI v3.
import FinSelect from '../../components/ui/FinSelect';
// Mengimpor opsi ikon target, pilihan warna, pemformat angka ribuan, dan penerjemah pesan error.
import {
  // Daftar pilihan ikon yang tersedia untuk target tabungan.
  GOAL_ICON_OPTIONS,
  // Daftar pilihan warna identitas (berbagi palet dengan kantong).
  POCKET_COLOR_OPTIONS,
  // Fungsi untuk memformat ketikan angka dengan pemisah titik ribuan (mis. 1.000.000).
  formatThousandInput,
  // Fungsi untuk mengubah pesan error teknis database menjadi Bahasa Indonesia yang mudah dipahami.
  translatePocketError,
} from '../../constants/pocketOptions';
// Mengimpor fungsi database untuk membuat target baru dan memperbarui target yang sudah ada.
import { createGoal, updateGoal } from '../../services/goalService';
// Mengimpor hook notifikasi toast global.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor fungsi pengambil daftar kantong aktif beserta pos alokasinya.
import { fetchTransactionFormContext } from '../../services/transactionService';
// Mengimpor helper format mata uang Rupiah dan pengubah teks angka menjadi bilangan.
import { formatCurrency, parseCurrencyInput } from '../../utils/formatters';

// Modal untuk membuat Target Tabungan baru atau mengubah yang sudah ada (terhubung 1-to-1 ke pos alokasi).
export default function CreateGoalModal({
  // Status apakah modal sedang terbuka atau tertutup.
  isOpen,
  // Fungsi callback untuk menutup modal.
  onClose,
  // ID pengguna yang sedang login.
  userId,
  // Data target yang sedang diubah (bernilai null jika membuat target baru).
  editingGoal = null,
  // Fungsi callback yang dipanggil setelah target berhasil disimpan ke database.
  onSaved,
}) {
  // Menentukan apakah modal sedang berjalan dalam mode ubah data (true) atau buat baru (false).
  const isEditMode = Boolean(editingGoal);
  // Mengambil helper toast global untuk notifikasi sukses.
  const { showFeedback } = useFeedback();

  // State untuk menyimpan daftar kantong aktif beserta daftar pos alokasi di dalamnya.
  const [pockets, setPockets] = useState([]);
  // State penanda apakah daftar kantong sedang dimuat dari server.
  const [loadingContext, setLoadingContext] = useState(false);

  // State nama target tabungan.
  const [name, setName] = useState('');
  // State nama ikon target yang dipilih (default: bendera).
  const [icon, setIcon] = useState('flag');
  // State kode warna identitas target yang dipilih (default: biru).
  const [color, setColor] = useState('#2563EB');
  // State teks input nominal target yang sudah berformat titik ribuan.
  const [targetAmountInput, setTargetAmountInput] = useState('');
  // State tanggal tenggat pencapaian target (format YYYY-MM-DD).
  const [targetDate, setTargetDate] = useState('');
  // State ID kantong tujuan tempat wadah tabungan berada.
  const [pocketId, setPocketId] = useState('');
  // State ID pos alokasi khusus (kosong berarti dibuatkan pos baru otomatis).
  const [allocationId, setAllocationId] = useState('');
  // State catatan atau motivasi tambahan target (opsional).
  const [description, setDescription] = useState('');

  // State objek untuk menyimpan pesan kesalahan validasi pada masing-masing kolom input.
  const [fieldErrors, setFieldErrors] = useState({});
  // State pesan kesalahan umum yang ditampilkan di banner atas formulir.
  const [errorMessage, setErrorMessage] = useState('');
  // State penanda apakah formulir sedang dalam proses penyimpanan ke database.
  const [submitting, setSubmitting] = useState(false);

  // Efek untuk memuat data kantong dan mengisi ulang formulir setiap kali modal dibuka.
  useEffect(() => {
    // Jika modal tertutup atau user belum tersedia, hentikan proses.
    if (!isOpen || !userId) return;

    // Penanda pembatalan untuk mencegah pembaruan state jika komponen sudah ditutup.
    let cancelled = false;
    // Membersihkan pesan error validasi lama.
    setFieldErrors({});
    // Membersihkan pesan error umum lama.
    setErrorMessage('');

    // Jika berada di mode ubah, isi seluruh kolom dengan data target yang ada.
    if (editingGoal) {
      // Mengisi nama target lama.
      setName(editingGoal.name || '');
      // Mengisi ikon lama (atau default 'flag' jika kosong).
      setIcon(editingGoal.icon || 'flag');
      // Mengisi warna lama (atau default biru jika kosong).
      setColor(editingGoal.color || '#2563EB');
      // Mengisi nominal target lama (preservasi desimal 2 digit).
      setTargetAmountInput(formatThousandInput(Number(editingGoal.target_amount)));
      // Mengisi tenggat tanggal lama.
      setTargetDate(editingGoal.target_date || '');
      // Menyimpan ID kantong pemilik target.
      setPocketId(editingGoal.pocket_id || '');
      // Menyimpan ID pos alokasi yang terikat dengan target.
      setAllocationId(editingGoal.allocation_id || '');
      // Mengisi deskripsi lama jika ada.
      setDescription(editingGoal.description || '');
      // Mengembalikan fungsi pembersih efek.
      return () => {
        // Tandai request sudah dibatalkan saat efek dibersihkan.
        cancelled = true;
      };
    }

    // Jika berada di mode buat baru, kosongkan seluruh isian formulir ke nilai awal.
    setName('');
    // Mengembalikan pilihan ikon ke bendera.
    setIcon('flag');
    // Mengembalikan pilihan warna ke biru default.
    setColor('#2563EB');
    // Mengosongkan input nominal target.
    setTargetAmountInput('');
    // Mengosongkan tanggal tenggat target.
    setTargetDate('');
    // Mengosongkan pilihan pos alokasi (default buat pos baru otomatis).
    setAllocationId('');
    // Mengosongkan kolom deskripsi.
    setDescription('');
    // Menyalakan indikator memuat data kantong.
    setLoadingContext(true);

    // Mengambil daftar kantong aktif dan pos alokasinya dari Supabase.
    fetchTransactionFormContext(userId)
      .then((res) => {
        // Abaikan hasil jika modal sudah ditutup sebelum request selesai.
        if (cancelled) return;
        // Menyimpan daftar kantong ke state (aman meski daftar alokasi kosong).
        const loadedPockets = res?.pockets || [];
        // Menyimpan array kantong ke state lokal.
        setPockets(loadedPockets);
        // Otomatis memilih kantong pertama jika tersedia.
        const firstPocket = loadedPockets[0] || null;
        // Set kantong default.
        setPocketId(firstPocket?.id || '');
        // Bila kantong pertama ber-alokasi, pilih otomatis pos bebas pertamanya; selain itu null (kosong).
        if (firstPocket?.has_allocation) {
          // Cari pos alokasi bebas yang belum dikunci Target aktif lain.
          const firstFreeAlloc = (firstPocket.allocations || []).find((a) => !a.lockedByGoalName);
          // Tetapkan pos alokasi default atau kosong bila semua sedang dipakai.
          setAllocationId(firstFreeAlloc?.id || '');
        } else {
          // Kantong tanpa alokasi langsung memakai allocation_id null.
          setAllocationId('');
        }
      })
      .catch((err) => {
        // Menampilkan pesan error berbahasa Indonesia jika gagal memuat kantong.
        if (!cancelled) setErrorMessage(translatePocketError(err));
      })
      .finally(() => {
        // Mematikan indikator memuat setelah request selesai.
        if (!cancelled) setLoadingContext(false);
      });

    // Fungsi pembersih efek saat modal ditutup atau dependensi berubah.
    return () => {
      // Mencegah setState dijalankan pada komponen yang sudah tidak aktif.
      cancelled = true;
    };
  }, [isOpen, userId, editingGoal]);

  // Mencari objek kantong lengkap berdasarkan pocketId yang sedang dipilih.
  const selectedPocket = useMemo(
    // Kembalikan kantong yang ID-nya cocok atau null jika tidak ditemukan.
    () => pockets.find((p) => p.id === pocketId) || null,
    // Hitung ulang hanya jika daftar kantong atau kantong pilihan berubah.
    [pockets, pocketId]
  );

  // Menyaring pos alokasi yang bebas (belum dikunci oleh target tabungan aktif lain).
  const availableAllocations = useMemo(
    // Ambil pos alokasi milik kantong terpilih yang properti lockedByGoalName-nya kosong.
    () => (selectedPocket?.allocations || []).filter((a) => !a.lockedByGoalName),
    // Hitung ulang hanya jika kantong yang dipilih berubah.
    [selectedPocket]
  );

  // Fungsi untuk memvalidasi input dan menyimpan target baru atau hasil perubahan.
  const handleSubmit = async (event) => {
    // Mencegah halaman dimuat ulang saat formulir disubmit.
    event.preventDefault();
    // Menghapus pesan error sebelumnya sebelum validasi baru.
    setErrorMessage('');

    // Mengubah teks input nominal (dengan titik) menjadi angka murni.
    const targetAmount = parseCurrencyInput(targetAmountInput);
    // Menyiapkan objek penampung error per kolom.
    const nextErrors = {};

    // Validasi: nama target tidak boleh kosong atau hanya spasi.
    if (!name.trim()) nextErrors.name = 'Nama target tabungan wajib diisi.';
    // Validasi: nominal target harus bernilai positif lebih dari Rp 0.
    if (targetAmount <= 0) nextErrors.targetAmount = 'Target nominal harus lebih besar dari Rp 0.';
    // Validasi: tanggal tenggat target harus dipilih.
    if (!targetDate) nextErrors.targetDate = 'Target tanggal wajib diisi.';
    // Validasi: saat membuat target baru, kantong tujuan wajib dipilih.
    if (!isEditMode && !pocketId) nextErrors.pocketId = 'Pilih kantong tujuan.';
    // Validasi: jika kantong yang dipilih memakai fitur alokasi, pengguna wajib memilih pos alokasi yang sudah ada.
    if (!isEditMode && selectedPocket?.has_allocation && !allocationId) {
      // Catat error pada kolom pemilihan pos alokasi.
      nextErrors.allocationId = 'Pilih pos alokasi wadah target untuk kantong ini.';
    }

    // Jika ada minimal satu error validasi, tampilkan pesan dan hentikan penyimpanan.
    if (Object.keys(nextErrors).length > 0) {
      // Menyimpan rincian error per kolom ke state.
      setFieldErrors(nextErrors);
      // Menampilkan pesan error ringkas di bagian atas formulir.
      setErrorMessage('Mohon periksa kolom yang ditandai merah.');
      // Batalkan proses kirim data ke server.
      return;
    }

    // Bersihkan error kolom karena semua isian sudah valid.
    setFieldErrors({});
    // Aktifkan status loading tombol simpan agar tidak ditekan dua kali.
    setSubmitting(true);
    try {
      // Jika mode ubah, panggil service updateGoal.
      if (isEditMode) {
        // Mengirim perubahan atribut target ke Supabase.
        const updated = await updateGoal(userId, editingGoal.id, {
          // Nama target yang baru.
          name,
          // Ikon target yang baru.
          icon,
          // Warna identitas yang baru.
          color,
          // Nominal target yang baru.
          targetAmount,
          // Tenggat tanggal yang baru.
          targetDate,
          // Deskripsi tambahan target.
          description,
          // Nominal terkumpul saat ini untuk pengecekan ulang status tercapai.
          currentAmount: editingGoal.current_amount,
          // Saldo wadah nyata terkait untuk validasi aman status tercapai.
          linkedBalance: editingGoal.linkedBalance,
          // Status target saat ini sebelum diubah.
          currentStatus: editingGoal.status,
        });
        // Tampilkan toast sukses setelah perubahan target tersimpan.
        showFeedback({
          title: `Berhasil memperbarui target "${name.trim()}"`,
          description: 'Perubahan data target tabungan telah disimpan.',
          variant: 'info',
        });
        // Memberitahu halaman induk agar memuat ulang data terbaru.
        await onSaved?.(updated);
      } else {
        // Jika mode buat baru, panggil service createGoal.
        const created = await createGoal({
          // Nama target tabungan baru.
          name,
          // Nominal target yang ingin dicapai.
          targetAmount,
          // Tanggal tenggat target.
          targetDate,
          // ID kantong wadah tujuan.
          pocketId,
          // ID pos alokasi jika kantong ber-alokasi, atau null bila kantong tanpa alokasi.
          allocationId: selectedPocket?.has_allocation ? allocationId || null : null,
          // Ikon pilihan pengguna.
          icon,
          // Warna identitas pilihan pengguna.
          color,
          // Deskripsi opsional.
          description,
        });
        // Tampilkan toast sukses setelah target baru berhasil dibuat.
        showFeedback({
          title: `Berhasil membuat target "${name.trim()}"`,
          description: 'Target tabungan baru siap dijalankan.',
          variant: 'success',
        });
        // Memberitahu halaman induk bahwa target baru berhasil dibuat.
        await onSaved?.(created);
      }
      // Menutup modal setelah penyimpanan berhasil.
      onClose();
    } catch (err) {
      // Menampilkan pesan error Bahasa Indonesia jika proses database gagal.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan status loading baik saat berhasil maupun gagal.
      setSubmitting(false);
    }
  };

  // Merender antarmuka modal Buat/Ubah Target Tabungan.
  return (
    <Modal.Backdrop
      // Modal terbuka berdasarkan nilai boolean isOpen.
      isOpen={Boolean(isOpen)}
      // Mencegah modal ditutup saat sedang menyimpan data ke server.
      onOpenChange={(open) => {
        // Hanya panggil onClose jika modal diminta tutup dan tidak sedang submit.
        if (!open && !submitting) onClose();
      }}
    >
      {/* Wadah modal dengan dukungan scroll di bagian dalam jika konten tinggi */}
      <Modal.Container scroll="inside">
        {/* Kotak dialog modal dengan lebar maksimal sedang (lg) */}
        <Modal.Dialog className="sm:max-w-lg">
          {/* Tampilkan tombol silang penutup hanya saat tidak sedang menyimpan */}
          {!submitting && <Modal.CloseTrigger />}

          {/* Bagian kepala modal berisi judul dan penjelasan singkat */}
          <Modal.Header>
            <div className="space-y-1">
              {/* Judul menyesuaikan mode buat baru atau ubah */}
              <Modal.Heading>
                {isEditMode ? 'Ubah Target Tabungan' : 'Buat Target Tabungan Baru'}
              </Modal.Heading>
              {/* Subjudul panduan singkat sesuai mode modal */}
              <p className="text-xs text-muted">
                {isEditMode
                  ? 'Sesuaikan nama, ikon, warna, nominal target, atau tenggat waktu.'
                  : 'Hubungkan target tabungan ke kantong pilihan Anda (beserta pos alokasi jika kantong menggunakan alokasi).'}
              </p>
            </div>
          </Modal.Header>

          {/* Bagian isi utama formulir modal */}
          <Modal.Body>
            {loadingContext ? (
              // Tampilan sementara ketika daftar kantong masih dimuat
              <div className="py-10 text-center text-sm text-muted">Memuat daftar kantong...</div>
            ) : (
              // Formulir terhubung ke tombol submit di footer melalui atribut id
              <form id="goal-modal-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
                {/* Banner pesan error umum jika ada */}
                {errorMessage && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text">
                    <AlertCircle size={17} className="mt-0.5 shrink-0" />
                    <p>{errorMessage}</p>
                  </div>
                )}

                {/* Kolom input nama target tabungan */}
                <div className="space-y-1.5">
                  {/* Label input nama target tabungan */}
                  <label htmlFor="goal-name" className="block text-sm font-medium text-foreground">
                    Nama Target Tabungan
                  </label>
                  {/* Input teks nama target */}
                  <input
                    id="goal-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      // Perbarui nilai nama saat pengguna mengetik.
                      setName(e.target.value);
                      // Hapus pesan error pada kolom nama segera setelah diubah.
                      setFieldErrors((prev) => ({ ...prev, name: '' }));
                    }}
                    placeholder="Contoh: Dana Darurat 6 Bulan, Beli HP Baru"
                    className={`${TX_INPUT_CLASS} ${fieldErrors.name ? TX_INPUT_ERROR_CLASS : ''}`}
                  />
                  {/* Menampilkan teks pesan error validasi nama jika ada */}
                  {fieldErrors.name && (
                    <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.name}</p>
                  )}
                </div>

                {/* Bagian pemilih ikon target dalam grid 5 kolom */}
                <div className="space-y-2">
                  {/* Label bagian pemilihan ikon target */}
                  <p className="text-sm font-medium text-foreground">Ikon Target</p>
                  {/* Tata letak grid 5 kolom untuk tombol-tombol ikon */}
                  <div className="grid grid-cols-5 gap-2">
                    {GOAL_ICON_OPTIONS.map((opt) => {
                      // Mengambil komponen ikon Lucide dari objek opsi.
                      const OptIcon = opt.Icon;
                      // Mengecek apakah ikon ini sedang aktif dipilih.
                      const selected = icon === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setIcon(opt.value)}
                          title={opt.label}
                          aria-label={`Pilih ikon ${opt.label}`}
                          className={`flex h-10 items-center justify-center rounded-xl border transition-all ${
                            selected
                              ? 'border-transparent text-white shadow-xs'
                              : 'border-border bg-surface-secondary text-muted hover:text-foreground'
                          }`}
                          // Beri latar belakang sesuai warna identitas jika ikon sedang terpilih.
                          style={selected ? { backgroundColor: color } : undefined}
                        >
                          <OptIcon size={17} />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bagian pemilih warna identitas target */}
                <div className="space-y-2">
                  {/* Label bagian pemilihan warna */}
                  <p className="text-sm font-medium text-foreground">Warna Identitas</p>
                  {/* Daftar tombol lingkaran warna diberi padding agar ring aktif tidak terpotong tepi modal */}
                  <div className="flex flex-wrap gap-3 p-1.5">
                    {POCKET_COLOR_OPTIONS.map((opt) => {
                      // Mengecek apakah warna ini yang sedang aktif dipilih.
                      const selected = color === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setColor(opt.value)}
                          title={opt.label}
                          aria-label={`Pilih warna ${opt.label}`}
                          className={`h-8 w-8 rounded-full transition-transform ${
                            selected
                              ? 'scale-110 ring-2 ring-accent ring-offset-2 ring-offset-surface'
                              : 'hover:scale-105'
                          }`}
                          // Mengisi warna lingkaran sesuai nilai hex opsi warna.
                          style={{ backgroundColor: opt.value }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Baris dua kolom: Target Nominal dan Target Tanggal */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Kolom input nominal target dengan awalan Rp */}
                  <div className="space-y-1.5">
                    {/* Label input nominal target */}
                    <label htmlFor="goal-amount" className="block text-sm font-medium text-foreground">
                      Target Nominal
                    </label>
                    {/* Pembungkus relatif untuk menempatkan simbol Rp di dalam kolom */}
                    <div className="relative">
                      {/* Label prefix mata uang Rupiah di sisi kiri dalam input */}
                      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                        Rp
                      </span>
                      <input
                        id="goal-amount"
                        type="text"
                        inputMode="decimal"
                        value={targetAmountInput}
                        onChange={(e) => {
                          // Memformat ketikan angka dengan titik pemisah ribuan + maks 2 digit desimal.
                          setTargetAmountInput(formatThousandInput(e.target.value, targetAmountInput));
                          // Menghapus pesan error validasi nominal saat diperbaiki.
                          setFieldErrors((prev) => ({ ...prev, targetAmount: '' }));
                        }}
                        placeholder="0"
                        className={`${TX_INPUT_CLASS} tabular-nums pl-11 font-bold ${
                          fieldErrors.targetAmount ? TX_INPUT_ERROR_CLASS : ''
                        }`}
                      />
                    </div>
                    {/* Menampilkan teks error validasi nominal jika ada */}
                    {fieldErrors.targetAmount && (
                      <p className="text-xs font-medium text-expense-soft-text">
                        {fieldErrors.targetAmount}
                      </p>
                    )}
                  </div>

                  {/* Kolom input tanggal tenggat target */}
                  <div className="space-y-1.5">
                    {/* Label input tanggal tenggat */}
                    <label htmlFor="goal-date" className="block text-sm font-medium text-foreground">
                      Target Tanggal
                    </label>
                    {/* Input pemilih tanggal standar browser */}
                    <input
                      id="goal-date"
                      type="date"
                      value={targetDate}
                      onChange={(e) => {
                        // Menyimpan tanggal tenggat yang dipilih pengguna.
                        setTargetDate(e.target.value);
                        // Menghapus pesan error validasi tanggal saat diubah.
                        setFieldErrors((prev) => ({ ...prev, targetDate: '' }));
                      }}
                      className={`${TX_INPUT_CLASS} ${
                        fieldErrors.targetDate ? TX_INPUT_ERROR_CLASS : ''
                      }`}
                    />
                    {/* Menampilkan teks error validasi tanggal jika ada */}
                    {fieldErrors.targetDate && (
                      <p className="text-xs font-medium text-expense-soft-text">
                        {fieldErrors.targetDate}
                      </p>
                    )}
                  </div>
                </div>

                {/* Pilihan Kantong dan Wadah Pos Alokasi (hanya muncul saat membuat target baru) */}
                {!isEditMode && (
                  <>
                    {/* Dropdown pilihan kantong tujuan dengan panel membulat. */}
                    <div className="space-y-1.5">
                      {/* Label pilihan kantong tujuan */}
                      <label htmlFor="goal-pocket" className="block text-sm font-medium text-foreground">
                        Kantong Wadah Tujuan
                      </label>
                      {/* Komponen FinSelect daftar kantong aktif */}
                      <FinSelect
                        id="goal-pocket"
                        value={pocketId}
                        hasError={Boolean(fieldErrors.pocketId)}
                        placeholder="Pilih kantong tujuan..."
                        // Saat kantong berubah, sesuaikan otomatis pilihan pos alokasi.
                        onChange={(nextId) => {
                          // Memperbarui kantong tujuan yang dipilih.
                          setPocketId(nextId);
                          // Mencari objek kantong baru untuk memeriksa apakah memakai alokasi.
                          const nextPocket = pockets.find((p) => p.id === nextId);
                          // Jika kantong ber-alokasi, otomatis pilih pos bebas pertamanya; selain itu kosongkan.
                          if (nextPocket?.has_allocation) {
                            // Cari pos alokasi yang belum terikat target aktif.
                            const freeAlloc = (nextPocket.allocations || []).find(
                              (a) => !a.lockedByGoalName
                            );
                            // Isi otomatis dengan ID pos bebas pertama atau kosong bila semua terpakai.
                            setAllocationId(freeAlloc?.id || '');
                          } else {
                            // Pastikan allocation_id kosong (null saat disimpan) untuk kantong tanpa alokasi.
                            setAllocationId('');
                          }
                          // Bersihkan error validasi kantong dan alokasi.
                          setFieldErrors((prev) => ({ ...prev, pocketId: '', allocationId: '' }));
                        }}
                        // Menampilkan setiap kantong aktif beserta saldo dan titik warnanya.
                        options={pockets.map((p) => ({
                          // ID kantong.
                          value: p.id,
                          // Nama kantong.
                          label: p.name,
                          // Keterangan saldo dan status mode alokasi.
                          description: `Saldo: ${formatCurrency(p.current_balance)} · ${
                            p.has_allocation ? 'Menggunakan alokasi' : 'Tanpa alokasi'
                          }`,
                          // Titik warna identitas kantong.
                          colorDot: p.color || '#142B4A',
                        }))}
                      />
                      {/* Pesan error validasi kantong bila belum dipilih. */}
                      {fieldErrors.pocketId && (
                        <p className="text-xs font-medium text-expense-soft-text">
                          {fieldErrors.pocketId}
                        </p>
                      )}
                    </div>

                    {/* Bagian pos alokasi: tampilkan dropdown HANYA jika kantong memakai fitur alokasi. */}
                    {selectedPocket?.has_allocation ? (
                      <div className="space-y-1.5">
                        {/* Label pilihan wadah pos alokasi */}
                        <label htmlFor="goal-alloc" className="block text-sm font-medium text-foreground">
                          Wadah Pos Alokasi Target
                        </label>
                        {/* Komponen FinSelect pos alokasi bebas (tanpa opsi buat otomatis). */}
                        <FinSelect
                          id="goal-alloc"
                          value={allocationId}
                          hasError={Boolean(fieldErrors.allocationId)}
                          placeholder="Pilih pos alokasi yang tersedia..."
                          disabled={availableAllocations.length === 0}
                          // Perbarui pos alokasi terpilih dan bersihkan pesan errornya.
                          onChange={(val) => {
                            // Simpan ID pos alokasi pilihan pengguna.
                            setAllocationId(val);
                            // Hapus error kolom alokasi.
                            setFieldErrors((prev) => ({ ...prev, allocationId: '' }));
                          }}
                          // Menampilkan hanya pos alokasi bebas yang belum dipakai target aktif lain.
                          options={availableAllocations.map((alloc) => ({
                            // ID pos alokasi.
                            value: alloc.id,
                            // Nama pos alokasi.
                            label: alloc.name,
                            // Saldo terkini pos alokasi.
                            description: `Saldo tersedia: ${formatCurrency(alloc.balance)}`,
                          }))}
                        />
                        {/* Menampilkan error bila pengguna belum memilih pos alokasi. */}
                        {fieldErrors.allocationId && (
                          <p className="text-xs font-medium text-expense-soft-text">
                            {fieldErrors.allocationId}
                          </p>
                        )}
                        {/* Pesan ramah jika semua pos alokasi di kantong ini sedang terpakai target aktif lain. */}
                        {availableAllocations.length === 0 && (
                          <p className="text-[11px] leading-relaxed text-warning-soft-text">
                            Semua pos alokasi pada kantong ini sedang terhubung dengan Target aktif
                            lain. Pilih kantong lain atau tambahkan pos baru di halaman Kantong
                            &amp; Alokasi.
                          </p>
                        )}
                      </div>
                    ) : selectedPocket ? (
                      // Kotak info lembut saat kantong tidak menggunakan pos alokasi.
                      <div className="rounded-xl border border-border bg-surface-secondary/50 px-3.5 py-2.5 text-xs leading-relaxed text-muted">
                        Kantong <strong className="text-foreground">{selectedPocket.name}</strong>{' '}
                        tidak menggunakan pos alokasi. Target tabungan akan terhubung langsung ke
                        kantong ini.
                      </div>
                    ) : null}
                  </>
                )}

                {/* Kolom teks deskripsi atau motivasi target (bersifat opsional) */}
                <div className="space-y-1.5">
                  {/* Label input deskripsi opsional */}
                  <label htmlFor="goal-desc" className="block text-sm font-medium text-foreground">
                    Deskripsi <span className="font-normal text-muted">(Opsional)</span>
                  </label>
                  {/* Kotak teks multi-baris untuk motivasi atau catatan target */}
                  <textarea
                    id="goal-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Motivasi atau catatan tambahan target tabungan ini..."
                    className={TX_INPUT_CLASS}
                  />
                </div>
              </form>
            )}
          </Modal.Body>

          {/* Bagian bawah modal berisi tombol aksi Batal dan Simpan */}
          <Modal.Footer>
            <div className="flex w-full gap-2.5">
              {/* Tombol batal untuk menutup modal tanpa menyimpan */}
              <Button
                variant="secondary"
                className="flex-1 rounded-xl font-medium"
                isDisabled={submitting}
                onPress={onClose}
              >
                Batal
              </Button>
              {/* Tombol utama untuk mengirim formulir goal-modal-form */}
              <Button
                type="submit"
                form="goal-modal-form"
                variant="primary"
                className="flex-1 rounded-xl font-semibold"
                isDisabled={submitting || loadingContext}
              >
                {/* Label tombol berubah sesuai proses loading dan mode modal */}
                {submitting
                  ? 'Menyimpan...'
                  : isEditMode
                    ? 'Simpan Perubahan'
                    : 'Buat Target Tabungan'}
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
