// Mengimpor hook React untuk state, memoization (optimasi hitung ulang), dan efek samping.
import { useEffect, useMemo, useState } from 'react';
// Mengimpor komponen tombol dan modal dari HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon tanda seru untuk menampilkan pesan kesalahan.
import { AlertCircle } from 'lucide-react';
// Mengimpor kelas CSS standar input dan fungsi pembuat tanggal hari ini (YYYY-MM-DD).
import {
  // Kelas dasar untuk input formulir.
  TX_INPUT_CLASS,
  // Kelas tambahan berwarna merah jika input tidak valid.
  TX_INPUT_ERROR_CLASS,
  // Helper untuk memperoleh tanggal lokal hari ini sebagai nilai default.
  getTodayIsoDate,
} from '../../components/transactions/TransactionFormModal';
// Mengimpor komponen dropdown membulat seragam FinTrack berbasis HeroUI v3.
import FinSelect from '../../components/ui/FinSelect';
// Mengimpor pemformat angka ribuan dan penerjemah pesan error database.
import { formatThousandInput, translatePocketError } from '../../constants/pocketOptions';
// Mengimpor fungsi RPC Supabase untuk menambahkan dana ke target tabungan.
import { addGoalContribution } from '../../services/goalService';
// Mengimpor hook notifikasi toast global.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor fungsi pengambil daftar kantong aktif dan pos alokasinya.
import { fetchTransactionFormContext } from '../../services/transactionService';
// Mengimpor helper format mata uang Rupiah dan pengubah teks angka menjadi bilangan.
import { formatCurrency, parseCurrencyInput } from '../../utils/formatters';

// Modal Tambah Dana Target Tabungan (memindahkan saldo nyata dari sumber ke pos alokasi milik target).
export default function AddGoalContributionModal({
  // Status terbuka/tertutupnya modal.
  isOpen,
  // Callback untuk menutup modal.
  onClose,
  // ID pengguna yang sedang login.
  userId,
  // Objek target tabungan yang akan menerima tambahan dana.
  goal,
  // Callback yang dipanggil setelah setoran dana berhasil diproses.
  onContributed,
}) {
  // Mengambil helper toast global untuk notifikasi sukses.
  const { showFeedback } = useFeedback();
  // State daftar kantong aktif beserta pos alokasi masing-masing.
  const [pockets, setPockets] = useState([]);
  // State penanda apakah data kantong sumber sedang dimuat.
  const [loading, setLoading] = useState(false);

  // State teks nominal setoran yang diformat dengan titik ribuan.
  const [amountInput, setAmountInput] = useState('');
  // State ID kantong asal tempat dana diambil.
  const [sourcePocketId, setSourcePocketId] = useState('');
  // State ID pos alokasi asal (wajib jika kantong sumber memiliki fitur alokasi).
  const [sourceAllocationId, setSourceAllocationId] = useState('');
  // State tanggal dilakukannya setoran tabungan.
  const [contributionDate, setContributionDate] = useState(getTodayIsoDate());
  // State catatan tambahan untuk riwayat setoran (opsional).
  const [notes, setNotes] = useState('');
  // State objek pesan error validasi untuk masing-masing kolom.
  const [fieldErrors, setFieldErrors] = useState({});
  // State pesan error umum di banner atas formulir.
  const [errorMessage, setErrorMessage] = useState('');
  // State penanda apakah setoran sedang dikirim ke server.
  const [submitting, setSubmitting] = useState(false);

  // Efek untuk mereset formulir dan memuat daftar kantong aktif setiap modal dibuka.
  useEffect(() => {
    // Jangan lakukan apapun jika modal tertutup, userId kosong, atau target belum ada.
    if (!isOpen || !userId || !goal) return;

    // Penanda pembatalan request bila modal ditutup sebelum selesai memuat.
    let cancelled = false;
    // Mengosongkan nominal setoran sebelumnya.
    setAmountInput('');
    // Mengosongkan pilihan pos alokasi sumber.
    setSourceAllocationId('');
    // Mengatur ulang tanggal setoran ke hari ini.
    setContributionDate(getTodayIsoDate());
    // Mengosongkan kolom catatan.
    setNotes('');
    // Membersihkan pesan error validasi per kolom.
    setFieldErrors({});
    // Membersihkan pesan error umum.
    setErrorMessage('');
    // Menyalakan indikator loading.
    setLoading(true);

    // Mengambil daftar kantong aktif dan pos alokasi milik pengguna dari database.
    fetchTransactionFormContext(userId)
      .then((res) => {
        // Hentikan pembaruan state jika modal sudah ditutup.
        if (cancelled) return;
        // Menyimpan daftar kantong aktif ke state.
        const loadedPockets = res?.pockets || [];
        setPockets(loadedPockets);
        // Pilih kantong default sesuai kantong target (atau kantong pertama).
        const defaultPocketId = goal.pocket_id || loadedPockets[0]?.id || '';
        setSourcePocketId(defaultPocketId);
        // Jika target punya alokasi awal di kantong default, pilihkan sebagai nilai awal.
        const defaultPocket = loadedPockets.find((p) => p.id === defaultPocketId);
        if (defaultPocket?.has_allocation && goal.allocation_id) {
          const exists = (defaultPocket.allocations || []).some((a) => a.id === goal.allocation_id);
          setSourceAllocationId(exists ? goal.allocation_id : '');
        }
      })
      .catch((err) => {
        // Menampilkan pesan error ramah pengguna jika gagal memuat kantong.
        if (!cancelled) setErrorMessage(translatePocketError(err));
      })
      .finally(() => {
        // Mematikan indikator loading setelah request selesai.
        if (!cancelled) setLoading(false);
      });

    // Fungsi pembersih efek untuk menandai request tidak lagi relevan.
    return () => {
      // Cegah setState setelah komponen tidak aktif.
      cancelled = true;
    };
  }, [isOpen, userId, goal]);

  // Mencari objek lengkap kantong sumber berdasarkan ID yang sedang dipilih.
  const sourcePocket = useMemo(
    // Mengembalikan kantong yang ID-nya cocok atau null.
    () => pockets.find((p) => p.id === sourcePocketId) || null,
    // Hitung ulang bila daftar kantong atau pilihan sumber berubah.
    [pockets, sourcePocketId]
  );

  // Menampilkan SELURUH pos alokasi milik kantong terpilih (tidak menyembunyikan Gaji / pos terikat Goal).
  const eligibleAllocations = useMemo(() => {
    // Jika kantong terpilih tidak memakai fitur alokasi, kembalikan array kosong.
    if (!sourcePocket?.has_allocation) return [];
    // Tampilkan semua pos alokasi milik kantong tersebut agar daftar selalu lengkap.
    return sourcePocket.allocations || [];
  }, [sourcePocket]);

  // Mengubah teks input nominal berformat titik menjadi angka murni.
  const amount = parseCurrencyInput(amountInput);

  // Fungsi validasi dan eksekusi pemindahan dana via RPC add_goal_contribution.
  const handleSubmit = async (event) => {
    // Mencegah browser melakukan refresh halaman saat form disubmit.
    event.preventDefault();
    // Menghapus pesan error sebelumnya.
    setErrorMessage('');

    // Menampung seluruh kesalahan validasi per kolom.
    const nextErrors = {};
    // Validasi: nominal setoran wajib lebih besar dari Rp 0.
    if (amount <= 0) nextErrors.amount = 'Nominal setoran harus lebih besar dari Rp 0.';
    // Validasi: kantong sumber dana wajib dipilih.
    if (!sourcePocketId) nextErrors.pocket = 'Pilih kantong sumber dana.';
    // Validasi: jika kantong sumber ber-alokasi, pengguna harus memilih pos alokasi sumbernya.
    if (sourcePocket?.has_allocation && !sourceAllocationId) {
      nextErrors.allocation = 'Pilih pos alokasi sumber dana.';
    }
    // Validasi: tanggal setoran wajib diisi.
    if (!contributionDate) nextErrors.date = 'Tanggal setoran wajib diisi.';

    // Jika ditemukan error validasi, tampilkan dan batalkan proses simpan.
    if (Object.keys(nextErrors).length > 0) {
      // Menyimpan error per kolom ke state.
      setFieldErrors(nextErrors);
      // Menampilkan ringkasan error di atas formulir.
      setErrorMessage('Mohon periksa kolom yang ditandai merah.');
      // Menghentikan eksekusi fungsi.
      return;
    }

    // Menghapus semua pesan error sebelum mengirim data.
    setFieldErrors({});
    // Menyalakan status loading saat transaksi setoran diproses.
    setSubmitting(true);
    try {
      // Memanggil RPC database atomik (menambah Target + Kantong + Alokasi + catat Transaksi Pemasukan).
      const result = await addGoalContribution({
        // ID target tabungan tujuan.
        goalId: goal.id,
        // ID kantong tujuan pemasukan dana target.
        pocketId: sourcePocketId,
        // ID pos alokasi tujuan jika kantong ber-alokasi (null jika kantong tanpa alokasi).
        allocationId: sourcePocket?.has_allocation ? sourceAllocationId : null,
        // Nominal dana yang disetor.
        amount,
        // Tanggal transaksi setoran.
        contributionDate,
        // Catatan tambahan setoran.
        notes,
      });
      // Cek preferensi privasi sembunyikan saldo sebelum merangkai deskripsi toast.
      let hideBalance = false;
      try {
        hideBalance = window.localStorage.getItem('fintrack-hide-balance') === 'true';
      } catch {
        hideBalance = false;
      }
      // Ambil nama pos alokasi yang dipilih untuk informasi toast.
      const chosenAllocName = sourcePocket?.has_allocation
        ? eligibleAllocations.find((a) => a.id === sourceAllocationId)?.name || ''
        : '';
      // Tampilkan toast sukses global hanya setelah RPC Supabase berhasil.
      showFeedback({
        title: hideBalance
          ? 'Berhasil menambah dana target'
          : `Berhasil menambah dana target ${formatCurrency(amount)}`,
        description: sourcePocket
          ? `Masuk ke ${sourcePocket.name}${chosenAllocName ? ` · ${chosenAllocName}` : ''} sebagai pemasukan.`
          : 'Saldo target telah diperbarui.',
        variant: 'income',
      });
      // Memanggil callback induk agar rincian target diperbarui (dan modal selebrasi jika 100%).
      await onContributed?.(result);
      // Menutup modal setelah berhasil.
      onClose();
    } catch (err) {
      // Menampilkan pesan error jika RPC gagal dijalankan.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Mematikan status loading tombol submit.
      setSubmitting(false);
    }
  };

  // Merender tampilan modal Tambah Dana Target Tabungan.
  return (
    <Modal.Backdrop
      // Menampilkan modal ketika prop isOpen bernilai true.
      isOpen={Boolean(isOpen)}
      // Mencegah penutupan modal selama transaksi setoran sedang berlangsung.
      onOpenChange={(open) => {
        // Panggil onClose hanya jika diminta tutup dan tidak sedang submit.
        if (!open && !submitting) onClose();
      }}
    >
      {/* Wadah modal yang bisa discroll jika layar sempit */}
      <Modal.Container scroll="inside">
        {/* Kotak dialog berukuran medium */}
        <Modal.Dialog className="sm:max-w-md">
          {/* Tombol silang penutup disembunyikan sementara ketika submitting */}
          {!submitting && <Modal.CloseTrigger />}

          {/* Kepala modal berisi judul dan keterangan tujuan setoran */}
          <Modal.Header>
            {/* Judul dan keterangan singkat tujuan setoran */}
            <div className="space-y-1">
              {/* Judul utama modal */}
              <Modal.Heading>Tambah Dana Target</Modal.Heading>
              {/* Subjudul yang menjelaskan setoran dicatat sebagai pemasukan ke kantong & alokasi */}
              <p className="text-xs text-muted">
                Dana untuk &ldquo;{goal?.name}&rdquo; akan dicatat sebagai pemasukan yang menambah
                saldo kantong dan pos alokasi pilihan Anda.
              </p>
            </div>
          </Modal.Header>

          {/* Isi utama modal */}
          <Modal.Body>
            {loading ? (
              // Indikator loading ketika daftar kantong sumber sedang diambil
              <div className="py-10 text-center text-sm text-muted">Memuat kantong sumber...</div>
            ) : (
              // Formulir setoran dana yang dihubungkan ke tombol di footer melalui id
              <form id="goal-contrib-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
                {/* Banner error umum jika terjadi kegagalan validasi atau request */}
                {errorMessage && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text">
            {/* Ikon tanda seru berwarna merah di kiri pesan */}
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            {/* Teks isi pesan kesalahan */}
            <p>{errorMessage}</p>
                  </div>
                )}

                {/* Label input nominal setoran */}
                <div className="space-y-1.5">
                  <label htmlFor="contrib-amount" className="block text-sm font-medium text-foreground">
                    Nominal Setoran
                  </label>
                  {/* Pembungkus posisi relatif agar simbol Rp menempel di kiri input */}
                  <div className="relative">
                    {/* Label prefix mata uang Rp di sebelah kiri input */}
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                      Rp
                    </span>
                    <input
                      id="contrib-amount"
                      type="text"
                      inputMode="decimal"
                      value={amountInput}
                      onChange={(e) => {
                        // Memformat ketikan ribuan + maks 2 digit desimal.
                        setAmountInput(formatThousandInput(e.target.value, amountInput));
                        // Menghapus error kolom nominal saat nilai diubah.
                        setFieldErrors((prev) => ({ ...prev, amount: '' }));
                      }}
                      placeholder="0"
                      className={`${TX_INPUT_CLASS} tabular-nums pl-11 font-bold ${
                        fieldErrors.amount ? TX_INPUT_ERROR_CLASS : ''
                      }`}
                    />
                  </div>
                  {/* Pesan kesalahan validasi nominal */}
                  {fieldErrors.amount && (
                    <p className="text-xs font-medium text-expense-soft-text">
                      {fieldErrors.amount}
                    </p>
                  )}
                </div>

                {/* Dropdown pilihan kantong sumber dana dengan panel membulat. */}
                <div className="space-y-1.5">
                  {/* Label dropdown kantong tujuan pemasukan target */}
                  <label htmlFor="contrib-pocket" className="block text-sm font-medium text-foreground">
                    Kantong Tujuan
                  </label>
                  {/* Komponen FinSelect daftar kantong sumber */}
                  <FinSelect
                    id="contrib-pocket"
                    value={sourcePocketId}
                    hasError={Boolean(fieldErrors.pocket)}
                    placeholder="Pilih kantong tujuan..."
                    onChange={(val) => {
                      // Memperbarui kantong sumber terpilih.
                      setSourcePocketId(val);
                      // Mereset pilihan pos alokasi sumber agar sesuai kantong yang baru.
                      setSourceAllocationId('');
                      // Bersihkan error kolom kantong dan alokasi.
                      setFieldErrors((prev) => ({ ...prev, pocket: '', allocation: '' }));
                    }}
                    // Menampilkan daftar seluruh kantong aktif beserta saldo saat ini.
                    options={pockets.map((p) => ({
                      // ID kantong sumber.
                      value: p.id,
                      // Nama kantong sumber.
                      label: p.name,
                      // Saldo dan penanda jika sama dengan kantong target.
                      description: `Saldo: ${formatCurrency(p.current_balance)}${
                        p.id === goal?.pocket_id ? ' · Kantong yang sama' : ''
                      }`,
                      // Titik warna identitas kantong.
                      colorDot: p.color || '#142B4A',
                    }))}
                  />
                  {/* Pesan error validasi kantong bila belum dipilih. */}
                  {fieldErrors.pocket && (
                    <p className="text-xs font-medium text-expense-soft-text">
                      {fieldErrors.pocket}
                    </p>
                  )}
                </div>

                {/* Dropdown pos alokasi sumber hanya muncul jika kantong sumber memakai alokasi */}
                {sourcePocket?.has_allocation && (
                  <div className="space-y-1.5">
                    {/* Label dropdown pos alokasi tujuan */}
                    <label htmlFor="contrib-alloc" className="block text-sm font-medium text-foreground">
                      Pos Alokasi Tujuan
                    </label>
                    {/* Komponen FinSelect untuk memilih pos alokasi tujuan */}
                    <FinSelect
                      id="contrib-alloc"
                      value={sourceAllocationId}
                      hasError={Boolean(fieldErrors.allocation)}
                      disabled={eligibleAllocations.length === 0}
                      placeholder="Pilih pos alokasi tujuan..."
                      onChange={(val) => {
                        // Menyimpan ID pos alokasi sumber yang dipilih.
                        setSourceAllocationId(val);
                        // Menghapus error kolom alokasi saat pilihan diubah.
                        setFieldErrors((prev) => ({ ...prev, allocation: '' }));
                      }}
                      // Menampilkan pos alokasi bebas beserta saldonya.
                      options={eligibleAllocations.map((alloc) => ({
                        // ID pos alokasi sumber.
                        value: alloc.id,
                        // Nama pos alokasi sumber.
                        label: alloc.name,
                        // Informasi saldo tersedia pada pos tersebut.
                        description: `Saldo: ${formatCurrency(alloc.balance)}`,
                      }))}
                    />
                    {/* Menampilkan error jika pengguna belum memilih pos alokasi */}
                    {fieldErrors.allocation && (
                      <p className="text-xs font-medium text-expense-soft-text">
                        {fieldErrors.allocation}
                      </p>
                    )}
                    {/* Pesan ramah jika kantong ber-alokasi belum memiliki pos */}
                    {eligibleAllocations.length === 0 && (
                      <p className="text-xs text-warning-soft-text">
                        Belum ada pos alokasi di kantong ini. Tambahkan pos alokasi terlebih dahulu
                        di halaman Kantong &amp; Alokasi.
                      </p>
                    )}
                  </div>
                )}

                {/* Kolom input tanggal setoran dana */}
                <div className="space-y-1.5">
                  {/* Label tanggal setoran */}
                  <label htmlFor="contrib-date" className="block text-sm font-medium text-foreground">
                    Tanggal Setoran
                  </label>
                  {/* Input tanggal standar browser */}
                  <input
                    id="contrib-date"
                    type="date"
                    value={contributionDate}
                    onChange={(e) => setContributionDate(e.target.value)}
                    className={TX_INPUT_CLASS}
                  />
                </div>

                {/* Kolom catatan tambahan setoran (opsional) */}
                <div className="space-y-1.5">
                  {/* Label catatan opsional */}
                  <label htmlFor="contrib-notes" className="block text-sm font-medium text-foreground">
                    Catatan <span className="font-normal text-muted">(Opsional)</span>
                  </label>
                  {/* Kotak teks multi-baris untuk keterangan tambahan setoran */}
                  <textarea
                    id="contrib-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Sisihan gaji bulan ini"
                    className={TX_INPUT_CLASS}
                  />
                </div>
              </form>
            )}
          </Modal.Body>

          {/* Footer modal berisi tombol Batal dan Konfirmasi Setoran */}
          <Modal.Footer>
            <div className="flex w-full gap-2.5">
              {/* Tombol batal menutup modal */}
              <Button
                variant="secondary"
                className="flex-1 rounded-xl font-medium"
                isDisabled={submitting}
                onPress={onClose}
              >
                Batal
              </Button>
              {/* Tombol submit untuk memproses pemindahan saldo */}
              <Button
                type="submit"
                form="goal-contrib-form"
                variant="primary"
                className="flex-1 rounded-xl font-semibold"
                isDisabled={submitting || loading}
              >
                {submitting ? 'Memproses...' : 'Konfirmasi Setoran'}
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
