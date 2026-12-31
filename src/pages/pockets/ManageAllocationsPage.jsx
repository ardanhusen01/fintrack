// Mengimpor hook React untuk state, memoization nilai/callback, dan efek samping.
import { useCallback, useEffect, useMemo, useState } from 'react';
// Mengimpor navigasi dan parameter ID kantong dari URL.
import { Link, useNavigate, useParams } from 'react-router-dom';
// Mengimpor komponen tombol dan modal dari HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import {
  // Ikon tanda seru untuk pesan error.
  AlertCircle,
  // Ikon panah kembali.
  ArrowLeft,
  // Ikon centang lingkaran ketika sisa dana tepat Rp 0.
  CheckCircle2,
  // Ikon gembok untuk pos yang terikat target aktif.
  Lock,
  // Ikon tambah baris pos alokasi.
  Plus,
  // Ikon tempat sampah untuk menghapus baris pos alokasi.
  Trash2,
} from 'lucide-react';
// Mengimpor dialog konfirmasi HeroUI (pengganti window.alert/window.confirm).
import ConfirmModal from '../../components/ui/ConfirmModal';
// Mengimpor komponen dropdown membulat seragam FinTrack berbasis HeroUI v3.
import FinSelect from '../../components/ui/FinSelect';
// Mengimpor helper ikon kantong, pemformat ribuan, dan penerjemah error.
import {
  // Memformat teks angka dengan titik ribuan.
  formatThousandInput,
  // Mengambil ikon Lucide sesuai nama ikon kantong.
  getPocketIcon,
  // Menerjemahkan error Supabase ke Bahasa Indonesia.
  translatePocketError,
} from '../../constants/pocketOptions';
// Mengimpor hook autentikasi untuk mengambil data user login.
import { useAuth } from '../../context/AuthContext';
// Mengimpor hook notifikasi toast global untuk umpan balik saat alokasi dihapus/diperbarui.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor fungsi muat detail kantong dan simpan alokasi atomik.
import {
  // Mengambil data kantong beserta pos alokasi yang sudah tersimpan.
  fetchPocketDetail,
  // Menyimpan seluruh daftar pos alokasi melalui RPC atomik Supabase.
  savePocketAllocations,
} from '../../services/pocketService';
// Mengimpor formatter mata uang dan parser input angka.
import { formatCurrency, parseCurrencyInput, roundCurrency, sumCurrencies } from '../../utils/formatters';

// Kelas CSS standar kolom input agar tampilan seragam (min-h 44px & text-base di mobile cegah auto-zoom iOS).
const INPUT_CLASS =
  'min-h-[44px] w-full min-w-0 rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60';

// Kelas tambahan bingkai merah untuk kolom yang belum valid.
const INPUT_ERROR_CLASS = 'border-expense focus:border-expense focus:ring-expense/20';

// Nilai khusus di dropdown pemindahan saldo bila pengguna ingin mengatur sisa dana manual.
const UNALLOCATED_TARGET = '__UNALLOCATED__';

// Helper membuat satu baris pos alokasi kosong dengan key unik untuk React (default saldo Rp 0).
function createEmptyRow(defaultAmountInput = '0') {
  // Menggunakan crypto.randomUUID jika tersedia, atau kombinasi waktu + acak sebagai cadangan.
  const key =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  // Mengembalikan struktur satu baris form alokasi kosong.
  return {
    // Kunci unik React (berbeda dari id database untuk baris baru).
    key,
    // id null menandakan baris baru yang belum ada di database.
    id: null,
    // Nama pos alokasi.
    name: '',
    // Nominal dalam bentuk teks ribuan (default '0' agar pos baru Rp 0 bisa langsung disimpan).
    amountInput: defaultAmountInput,
    // Informasi target tabungan aktif yang mengunci baris ini (null jika bebas).
    lockedByGoal: null,
  };
}

// Halaman Kelola Pos Alokasi untuk 1 Kantong (/pockets/:id/allocations).
// Sesuai keputusan desain: tiap baris pos alokasi HANYA berisi Nama dan Nominal (tanpa ikon/warna).
export default function ManageAllocationsPage() {
  // Mengambil id kantong dari URL.
  const { id: pocketId } = useParams();
  // Hook navigasi antarhalaman.
  const navigate = useNavigate();
  // Mengambil data pengguna yang sedang login.
  const { user } = useAuth();
  // Mengambil helper notifikasi toast global.
  const { showFeedback } = useFeedback();

  // State data kantong induk.
  const [pocket, setPocket] = useState(null);
  // State daftar baris pos alokasi yang sedang diedit.
  const [rows, setRows] = useState([createEmptyRow()]);
  // State error per baris input ({ [key]: { name?, amount? } }).
  const [rowErrors, setRowErrors] = useState({});
  // State loading awal saat mengambil data kantong.
  const [loading, setLoading] = useState(true);
  // State loading saat mengirim perubahan ke database.
  const [submitting, setSubmitting] = useState(false);
  // State pesan error umum di bagian atas formulir.
  const [errorMessage, setErrorMessage] = useState('');
  // State modal peringatan ketika user mencoba menghapus pos yang terikat Target Tabungan aktif.
  const [lockedAlertInfo, setLockedAlertInfo] = useState(null);
  // State modal konfirmasi hapus sebagian 1 pos alokasi (beserta pilihan pemindahan saldo).
  const [deleteRowTarget, setDeleteRowTarget] = useState(null);
  // State pilihan pos alokasi tujuan untuk memindahkan saldo pos yang sedang dihapus.
  const [redistributeTargetKey, setRedistributeTargetKey] = useState(UNALLOCATED_TARGET);
  // State modal konfirmasi hapus semua pos alokasi (mengembalikan kantong ke mode simpel).
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);

  // Memuat kantong dan pos alokasi saat ini dari database.
  const loadData = useCallback(async () => {
    // Jangan mengambil data jika user atau pocketId belum siap.
    if (!user?.id || !pocketId) return;
    // Mengaktifkan loading dan membersihkan pesan error lama.
    setLoading(true);
    setErrorMessage('');
    try {
      // Mengambil rincian kantong lengkap beserta pos alokasinya.
      const detail = await fetchPocketDetail(user.id, pocketId);
      // Jika kantong tidak ditemukan, kembali ke halaman daftar kantong.
      if (!detail) {
        navigate('/pockets', { replace: true });
        return;
      }
      // Menyimpan data kantong induk.
      setPocket(detail.pocket);
      // Jika kantong sudah punya pos alokasi, petakan ke baris form.
      if (detail.allocations.length > 0) {
        setRows(
          detail.allocations.map((alloc) => ({
            // Gunakan id database sebagai key stabil.
            key: alloc.id,
            // Simpan id database agar server tahu ini update baris lama.
            id: alloc.id,
            // Nama pos alokasi lama.
            name: alloc.name || '',
            // Format saldo lama menjadi teks ribuan + desimal koma (tanpa memotong koma).
            amountInput:
              alloc.balance !== null && alloc.balance !== undefined
                ? formatThousandInput(Number(alloc.balance))
                : '',
            // Tandai bila pos ini sedang dikunci oleh Target Tabungan aktif.
            lockedByGoal: alloc.activeGoal || null,
          }))
        );
      } else {
        // Jika belum ada pos alokasi, sediakan 2 baris kosong awal untuk memudahkan pengguna.
        setRows([createEmptyRow(), createEmptyRow()]);
      }
    } catch (err) {
      // Menampilkan pesan error Bahasa Indonesia jika query gagal.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Mematikan indikator loading.
      setLoading(false);
    }
  }, [user?.id, pocketId, navigate]);

  // Menjalankan pemuatan saat halaman dibuka atau parameter berubah.
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Saldo kantong aktual dari database (dibulatkan aman ke 2 desimal).
  const pocketBalance = roundCurrency(pocket?.current_balance || 0);
  // Menjumlahkan seluruh baris pos alokasi dalam satuan sen (bebas bug floating-point).
  const totalAllocated = useMemo(
    () => sumCurrencies(rows.map((row) => parseCurrencyInput(row.amountInput))),
    [rows]
  );
  // Menghitung selisih antara saldo kantong dan total alokasi (wajib 0 agar seimbang).
  const remaining = roundCurrency(pocketBalance - totalAllocated);

  // Memperbarui teks nama atau nominal pada satu baris dan menghapus error kolom terkait.
  const updateRow = (key, field, value) => {
    // Mengganti hanya field pada baris yang memiliki key cocok.
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
    // Menentukan kunci error yang harus dibersihkan ('amount' atau 'name').
    const errorKey = field === 'amountInput' ? 'amount' : 'name';
    setRowErrors((prev) => {
      // Jika baris ini memang tidak punya error di kolom tersebut, tidak perlu ubah state.
      if (!prev[key]?.[errorKey]) return prev;
      // Menyalin objek error baris lalu menghapus error kolom yang baru saja diubah.
      const nextEntry = { ...prev[key] };
      delete nextEntry[errorKey];
      // Menyalin peta error keseluruhan.
      const next = { ...prev };
      // Hapus entry baris bila tidak ada lagi error tersisa pada baris itu.
      if (Object.keys(nextEntry).length === 0) {
        delete next[key];
      } else {
        next[key] = nextEntry;
      }
      return next;
    });
  };

  // Menambahkan satu baris pos alokasi kosong baru di bagian bawah.
  const addRow = () => {
    setRows((prev) => [...prev, createEmptyRow()]);
  };

  // Membuka modal peringatan atau konfirmasi saat tombol hapus pada satu baris diklik.
  const requestRemoveRow = (key) => {
    // Mencari baris pos alokasi yang hendak dihapus.
    const target = rows.find((r) => r.key === key);
    // Hentikan bila baris tidak ditemukan.
    if (!target) return;

    // Kasus 1: Pos sedang dikunci oleh Target Tabungan aktif -> tampilkan modal peringatan ramah.
    if (target.lockedByGoal) {
      // Menyimpan rincian pos dan nama target yang mengunci untuk ditampilkan di modal.
      setLockedAlertInfo({
        // Nama pos alokasi (atau label sementara jika masih kosong).
        allocationName: target.name.trim() || 'Pos alokasi ini',
        // Nama target tabungan aktif yang menguncinya.
        goalName: target.lockedByGoal.name,
      });
      // Hentikan aksi hapus.
      return;
    }

    // Kasus 2: Ini adalah pos alokasi terakhir -> tawarkan hapus semua agar kantong kembali tanpa alokasi.
    if (rows.length <= 1) {
      // Membuka dialog konfirmasi penghapusan seluruh alokasi.
      setConfirmClearAllOpen(true);
      // Hentikan di sini karena alur ditangani handleConfirmClearAll.
      return;
    }

    // Kasus 3: Masih ada baris lain -> siapkan opsi tujuan pemindahan saldo otomatis.
    const otherUnlocked = rows.filter((r) => r.key !== key && !r.lockedByGoal);
    // Default pilih pos alokasi bebas pertama agar Sisa Dana tetap Rp 0 otomatis.
    setRedistributeTargetKey(otherUnlocked[0]?.key || UNALLOCATED_TARGET);
    // Simpan objek baris target yang akan dikonfirmasi di modal hapus sebagian.
    setDeleteRowTarget(target);
  };

  // Menghapus satu baris setelah dikonfirmasi di modal (sekaligus memindahkan saldo jika dipilih).
  const handleConfirmRemoveRow = () => {
    // Pastikan target baris masih tersedia.
    if (!deleteRowTarget) return;
    // Ambil nominal angka dari baris yang akan dihapus.
    const removedAmount = parseCurrencyInput(deleteRowTarget.amountInput);
    // Tentukan apakah saldo perlu dipindahkan ke pos lain yang dipilih pengguna.
    const shouldMove =
      removedAmount > 0 &&
      redistributeTargetKey &&
      redistributeTargetKey !== UNALLOCATED_TARGET;

    // Perbarui daftar baris dengan menghapus target dan menambahkan saldonya ke pos tujuan bila dipilih.
    setRows((prev) =>
      prev
        // Hapus baris yang dipilih.
        .filter((row) => row.key !== deleteRowTarget.key)
        // Tambahkan nominal pos yang dihapus ke pos tujuan yang dipilih.
        .map((row) => {
          // Lewati baris lain yang bukan tujuan pemindahan.
          if (!shouldMove || row.key !== redistributeTargetKey) return row;
          // Hitung saldo baru dalam satuan sen (bebas bug floating-point).
          const nextBalance = sumCurrencies([parseCurrencyInput(row.amountInput), removedAmount]);
          // Kembalikan baris tujuan dengan teks ribuan + desimal terbaru.
          return {
            ...row,
            amountInput: formatThousandInput(nextBalance),
          };
        })
    );

    // Bersihkan error validasi milik baris yang dihapus.
    setRowErrors((prev) => {
      // Jika baris tidak punya error tersimpan, tidak perlu membuat salinan baru.
      if (!prev[deleteRowTarget.key]) return prev;
      // Salin peta error lalu hapus kunci milik baris yang telah dihapus.
      const next = { ...prev };
      delete next[deleteRowTarget.key];
      return next;
    });

    // Tutup modal konfirmasi hapus sebagian.
    setDeleteRowTarget(null);
  };

  // Membuka dialog peringatan atau konfirmasi saat pengguna menekan tombol "Hapus Semua Alokasi".
  const requestClearAll = () => {
    // Periksa apakah masih ada pos yang terikat pada Target Tabungan aktif.
    const lockedRow = rows.find((r) => r.lockedByGoal);
    // Bila masih ada yang terikat Target aktif, tampilkan pesan ramah penolakan.
    if (lockedRow) {
      // Simpan informasi target pengunci agar tampil di modal peringatan.
      setLockedAlertInfo({
        // Nama pos yang masih mengunci target aktif.
        allocationName: lockedRow.name.trim() || 'Pos alokasi',
        // Nama target tabungan aktif terkait.
        goalName: lockedRow.lockedByGoal.name,
      });
      // Batalkan dialog hapus semua.
      return;
    }
    // Buka modal konfirmasi penghapusan seluruh pos alokasi.
    setConfirmClearAllOpen(true);
  };

  // Menghapus seluruh pos alokasi kantong dan mengembalikan has_allocation menjadi false di Supabase.
  const handleConfirmClearAll = async () => {
    // Pengaman bila data kantong belum termuat.
    if (!pocket) return;
    // Aktifkan status loading tombol konfirmasi.
    setSubmitting(true);
    // Bersihkan pesan error sebelumnya.
    setErrorMessage('');
    try {
      // Kirim array kosong ke RPC save_pocket_allocations agar seluruh alokasi dihapus & has_allocation = false.
      await savePocketAllocations(pocket.id, []);
      // Tutup dialog konfirmasi hapus semua.
      setConfirmClearAllOpen(false);
      // Tampilkan pop-up toast sukses.
      showFeedback({
        // Judul toast Bahasa Indonesia.
        title: 'Berhasil menghapus semua alokasi',
        // Keterangan singkat bahwa saldo kantong tetap utuh.
        description: `Kantong "${pocket.name}" kembali ke mode tanpa alokasi dengan saldo utuh.`,
        // Gunakan aksen biru/sukses FinTrack.
        variant: 'info',
      });
      // Kembali ke halaman rincian kantong setelah alokasi dihapus penuh.
      navigate(`/pockets/${pocket.id}`, { replace: true });
    } catch (err) {
      // Tampilkan pesan error Bahasa Indonesia jika penghapusan gagal.
      setErrorMessage(translatePocketError(err));
      // Tutup dialog konfirmasi agar banner error terlihat jelas.
      setConfirmClearAllOpen(false);
    } finally {
      // Matikan indikator loading.
      setSubmitting(false);
    }
  };

  // Memvalidasi lalu menyimpan seluruh perubahan pos alokasi secara atomik.
  const handleSubmit = async (event) => {
    // Mencegah reload penuh halaman browser.
    event.preventDefault();
    // Bersihkan pesan error umum sebelumnya.
    setErrorMessage('');

    // Pengaman bila data kantong belum termuat.
    if (!pocket) return;

    // Set untuk mendeteksi nama pos alokasi yang kembar (case-insensitive).
    const seenNames = new Set();
    // Penampung error validasi per baris.
    const nextErrors = {};
    // Payload bersih yang akan dikirim ke RPC save_pocket_allocations.
    const payload = [];

    // Memeriksa validitas setiap baris satu per satu.
    for (const row of rows) {
      // Merapikan nama dan teks nominal.
      const trimmedName = row.name.trim();
      const trimmedAmount = row.amountInput.trim();
      // Mengubah teks nominal menjadi angka.
      const amount = parseCurrencyInput(row.amountInput);
      // Error khusus untuk baris ini.
      const entryErrors = {};

      // Validasi nama pos alokasi wajib diisi dan tidak boleh duplikat.
      if (!trimmedName) {
        entryErrors.name = 'Nama pos alokasi wajib diisi.';
      } else {
        // Ubah ke huruf kecil agar "Makan" dan "makan" dianggap kembar.
        const lower = trimmedName.toLowerCase();
        if (seenNames.has(lower)) {
          entryErrors.name = 'Nama pos tidak boleh kembar.';
        } else {
          // Tandai nama sudah dipakai.
          seenNames.add(lower);
        }
      }

      // Validasi nominal wajib diisi dan tidak negatif.
      if (trimmedAmount === '') {
        entryErrors.amount = 'Nominal wajib diisi (ketik 0 jika kosong).';
      } else if (amount < 0) {
        entryErrors.amount = 'Nominal tidak boleh negatif.';
      }

      // Simpan error jika ada, atau tambahkan baris bersih ke payload.
      if (Object.keys(entryErrors).length > 0) {
        nextErrors[row.key] = entryErrors;
      } else {
        payload.push({
          // Sertakan id hanya untuk pos lama agar relasi histori transaksi tetap terjaga.
          ...(row.id ? { id: row.id } : {}),
          // Nama bersih pos alokasi.
          name: trimmedName,
          // Nominal bersih pos alokasi.
          balance: amount,
        });
      }
    }

    // Jika ditemukan error pada baris mana pun, tampilkan dan batalkan submit.
    if (Object.keys(nextErrors).length > 0) {
      setRowErrors(nextErrors);
      setErrorMessage('Mohon periksa kolom pos alokasi yang ditandai merah.');
      return;
    }

    // Pastikan seluruh error per baris bersih bila semua valid.
    setRowErrors({});

    // Aturan inti FinTrack: total seluruh alokasi wajib persis sama dengan saldo kantong.
    if (remaining !== 0) {
      setErrorMessage(
        remaining > 0
          ? `Masih ada sisa dana ${formatCurrency(remaining)} yang belum dialokasikan. Total alokasi wajib sama dengan saldo kantong.`
          : `Total alokasi melebihi saldo kantong sebesar ${formatCurrency(Math.abs(remaining))}.`
      );
      return;
    }

    // Menyalakan status loading saat menyimpan ke Supabase.
    setSubmitting(true);
    try {
      // Menyimpan seluruh pos alokasi secara atomik dalam satu transaksi database.
      await savePocketAllocations(pocket.id, payload);
      // Munculkan toast sukses saat pembagian pos alokasi tersimpan.
      showFeedback({
        // Judul toast Bahasa Indonesia.
        title: 'Pos alokasi berhasil disimpan',
        // Keterangan jumlah pos yang disimpan pada kantong.
        description: `${payload.length} pos alokasi pada "${pocket.name}" telah diperbarui.`,
        // Varian sukses berwarna hijau lembut.
        variant: 'success',
      });
      // Kembali ke halaman rincian kantong setelah berhasil.
      navigate(`/pockets/${pocket.id}`, { replace: true });
    } catch (err) {
      // Menampilkan pesan error Bahasa Indonesia jika server menolak perubahan.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Mematikan status loading.
      setSubmitting(false);
    }
  };

  // Mengambil komponen ikon kantong.
  const PocketIcon = getPocketIcon(pocket?.icon);

  // Menentukan warna lencana sisa dana: hijau (pas), kuning (sisa), merah (melebihi).
  const badgeClass =
    remaining === 0
      ? 'bg-[#16A36A]/25 text-[#86EFAC]'
      : remaining > 0
        ? 'bg-[#F59E0B]/25 text-[#FDE68A]'
        : 'bg-[#DC5252]/30 text-[#FECACA]';

  // Menentukan teks lencana sisa dana secara dinamis.
  const badgeText =
    remaining === 0
      ? 'Sisa Dana: Rp 0'
      : remaining > 0
        ? `Sisa Dana: ${formatCurrency(remaining)}`
        : `Melebihi Saldo: ${formatCurrency(Math.abs(remaining))}`;

  // Merender antarmuka halaman Kelola Pos Alokasi.
  return (
    <div className="mx-auto max-w-[720px] space-y-5">
      {/* Tautan kembali ke rincian kantong. */}
      <Link
        to={`/pockets/${pocketId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} />
        <span>Kembali ke Rincian Kantong</span>
      </Link>

      {/* Kartu utama berisi header ringkasan navy dan formulir baris alokasi. */}
      <section className="ft-ledger-sheet overflow-hidden">
        {/* Menampilkan pesan loading sampai data kantong dan alokasi siap. */}
        {loading ? (
          <div className="py-16 text-center text-sm text-muted">Memuat pos alokasi...</div>
        ) : (
          <>
            {/* Header Ringkasan Langsung (Signature Navy) */}
            <div className="ft-navy-vault p-6">
              {/* Baris atas: identitas kantong dan lencana sisa dana real-time. */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Sisi kiri: ikon dan nama kantong yang sedang dikelola. */}
                <div className="flex items-center gap-3">
                  {/* Kotak ikon kantong induk. */}
                  <span
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 text-white"
                    style={{ backgroundColor: pocket?.color || 'rgba(255,255,255,0.12)' }}
                  >
                    {/* Ikon kantong ukuran 18px. */}
                    <PocketIcon size={18} />
                  </span>
                  {/* Label halaman dan nama kantong. */}
                  <div>
                    {/* Label penanda subhalaman. */}
                    <p className="text-xs text-white/70">Kelola Pos Alokasi</p>
                    {/* Nama kantong induk. */}
                    <h1 className="text-base font-bold text-white">{pocket?.name}</h1>
                  </div>
                </div>

                {/* Lencana status keseimbangan sisa dana secara langsung. */}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${badgeClass}`}
                >
                  {/* Ikon centang hanya muncul saat sisa dana tepat Rp 0. */}
                  {remaining === 0 && <CheckCircle2 size={13} />}
                  {/* Teks nominal sisa atau kelebihan alokasi. */}
                  <span>{badgeText}</span>
                </span>
              </div>

              {/* Perbandingan dua angka: total saldo kantong vs jumlah alokasi sementara. */}
              <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/15 pt-4 sm:grid-cols-2">
                {/* Angka target wajib: total saldo kantong aktual. */}
                <div>
                  <p className="text-xs text-white/65">Total Saldo Kantong</p>
                  <p className="mt-0.5 tabular-nums text-xl font-bold text-white">
                    {formatCurrency(pocketBalance)}
                  </p>
                </div>
                {/* Angka akumulasi seluruh baris alokasi yang sedang diisi. */}
                <div>
                  <p className="text-xs text-white/65">Total Alokasi</p>
                  <p className="mt-0.5 tabular-nums text-xl font-bold text-white">
                    {formatCurrency(totalAllocated)}
                  </p>
                </div>
              </div>
            </div>

            {/* Form Pembagian Pos Alokasi */}
            <form onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-8" noValidate>
              {/* Instruksi singkat aturan keseimbangan alokasi dan kunci target aktif. */}
              <p className="text-sm leading-relaxed text-muted">
                Bagi seluruh saldo kantong ke pos alokasi hingga sisa dana menjadi Rp 0. Anda juga
                dapat membuat pos alokasi baru dengan saldo Rp 0 selama total seluruh alokasi tetap
                sama dengan saldo kantong. Pos yang terikat pada Target Tabungan aktif tidak dapat
                dihapus atau diubah nominalnya dari halaman ini.
              </p>

              {/* Kotak peringatan merah jika validasi gagal atau server menolak penyimpanan. */}
              {errorMessage && (
                <div
                  className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text"
                  role="alert"
                >
                  {/* Ikon tanda seru error. */}
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  {/* Teks pesan error. */}
                  <p className="leading-snug">{errorMessage}</p>
                </div>
              )}

              {/* Daftar baris input pos alokasi yang dipisah garis tipis. */}
              <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                {/* Merender setiap baris pos alokasi secara berurutan. */}
                {rows.map((row, index) => {
                  // Mengambil pesan error milik baris ini (kosong jika valid).
                  const errors = rowErrors[row.key] || {};
                  // Menandai apakah baris ini terkunci oleh Target Tabungan aktif.
                  const isLocked = Boolean(row.lockedByGoal);

                  // Merender satu baris pos alokasi (Nama, Nominal, Tombol Hapus).
                  return (
                    <div key={row.key} className="space-y-2 p-3.5">
                      {/* Grid 3 kolom di layar sedang+: nama lentur, nominal 200px, hapus 40px. */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_200px_40px] sm:items-start">
                        {/* Kolom nama pos alokasi. */}
                        <div className="space-y-1">
                          {/* Input teks nama pos; perubahan otomatis menghapus error kolom ini. */}
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) => updateRow(row.key, 'name', e.target.value)}
                            placeholder={`Nama pos alokasi ${index + 1}`}
                            aria-label={`Nama pos alokasi ${index + 1}`}
                            aria-invalid={Boolean(errors.name)}
                            disabled={submitting}
                            className={`${INPUT_CLASS} ${errors.name ? INPUT_ERROR_CLASS : ''}`}
                          />
                          {/* Pesan error merah jika nama kosong atau duplikat. */}
                          {errors.name && (
                            <p className="text-xs font-medium text-expense-soft-text">
                              {errors.name}
                            </p>
                          )}
                        </div>

                        {/* Kolom nominal pos alokasi (dikunci bila terikat target aktif). */}
                        <div className="space-y-1">
                          {/* Pembungkus relatif untuk menempatkan label Rp di dalam input. */}
                          <div className="relative">
                            {/* Awalan mata uang Rp statis. */}
                            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                              Rp
                            </span>
                            {/* Input angka berformat ribuan otomatis. */}
                            <input
                              type="text"
                              inputMode="decimal"
                              value={row.amountInput}
                              onChange={(e) =>
                                updateRow(
                                  row.key,
                                  'amountInput',
                                  formatThousandInput(e.target.value, row.amountInput)
                                )
                              }
                              placeholder="0"
                              aria-label={`Nominal pos alokasi ${index + 1}`}
                              aria-invalid={Boolean(errors.amount)}
                              disabled={submitting || isLocked}
                              className={`${INPUT_CLASS} tabular-nums pl-11 font-semibold ${
                                errors.amount ? INPUT_ERROR_CLASS : ''
                              }`}
                            />
                          </div>
                          {/* Pesan error merah jika nominal kosong atau negatif. */}
                          {errors.amount && (
                            <p className="text-xs font-medium text-expense-soft-text">
                              {errors.amount}
                            </p>
                          )}
                        </div>

                        {/* Tombol hapus baris selalu bisa diklik agar menampilkan modal peringatan/konfirmasi ramah. */}
                        <button
                          type="button"
                          onClick={() => requestRemoveRow(row.key)}
                          disabled={submitting}
                          aria-label={`Hapus pos alokasi ${index + 1}`}
                          title={
                            isLocked
                              ? 'Terikat Target Tabungan aktif (klik untuk info)'
                              : rows.length <= 1
                                ? 'Hapus pos alokasi terakhir'
                                : 'Hapus pos alokasi'
                          }
                          className="inline-flex h-10 w-10 items-center justify-center justify-self-end rounded-xl text-muted transition-colors hover:bg-expense-soft hover:text-expense-soft-text disabled:cursor-not-allowed disabled:opacity-35 sm:justify-self-center"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      {/* Lencana informasi penguncian apabila pos dipakai oleh target tabungan aktif. */}
                      {isLocked && (
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-info-soft px-2.5 py-0.5 text-[11px] font-semibold text-info-soft-text">
                          {/* Ikon gembok kecil. */}
                          <Lock size={11} />
                          {/* Teks nama target yang mengunci nominal baris ini. */}
                          <span>
                            Terikat Target Aktif: {row.lockedByGoal.name} (nominal terkunci)
                          </span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Baris tombol tambah pos alokasi baru dan tombol hapus seluruh alokasi. */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* Tombol menambah baris pos alokasi kosong baru. */}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onPress={addRow}
                  isDisabled={submitting}
                  className="rounded-full"
                >
                  {/* Ikon tambah. */}
                  <Plus size={15} />
                  {/* Label tombol tambah baris. */}
                  <span>Tambah Pos Alokasi</span>
                </Button>

                {/* Tombol hapus semua alokasi tampil bila kantong sudah memiliki pos tersimpan. */}
                {(pocket?.has_allocation || rows.some((r) => r.id)) && (
                  <Button
                    type="button"
                    variant="danger-soft"
                    size="sm"
                    onPress={requestClearAll}
                    isDisabled={submitting}
                    className="rounded-full"
                  >
                    {/* Ikon tempat sampah. */}
                    <Trash2 size={14} />
                    {/* Label tombol hapus semua. */}
                    <span>Hapus Semua Alokasi</span>
                  </Button>
                )}
              </div>

              {/* Baris tombol aksi bawah: Batal dan Simpan. */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
                {/* Tombol batal kembali ke halaman rincian kantong. */}
                <Button
                  type="button"
                  variant="ghost"
                  onPress={() => navigate(`/pockets/${pocket.id}`)}
                  isDisabled={submitting}
                  className="rounded-full"
                >
                  {/* Ikon panah kembali. */}
                  <ArrowLeft size={15} />
                  {/* Label tombol batal. */}
                  <span>Batal</span>
                </Button>
                {/* Tombol simpan seluruh baris pos alokasi secara atomik. */}
                <Button
                  type="submit"
                  variant="primary"
                  className="h-11 rounded-full px-6 font-semibold"
                  isDisabled={submitting}
                >
                  {/* Label berubah saat proses penyimpanan sedang berlangsung. */}
                  {submitting ? 'Menyimpan...' : 'Simpan Pos Alokasi'}
                </Button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* Modal peringatan ramah saat pos yang ingin dihapus masih terikat Target Tabungan aktif. */}
      <ConfirmModal
        isOpen={Boolean(lockedAlertInfo)}
        onClose={() => setLockedAlertInfo(null)}
        variant="warning"
        hideCancel
        title="Pos Alokasi Terikat Target Aktif"
        description={
          lockedAlertInfo
            ? `Pos "${lockedAlertInfo.allocationName}" sedang menjadi wadah Target Tabungan aktif "${lockedAlertInfo.goalName}". Selesaikan atau batalkan Target tersebut terlebih dahulu sebelum menghapus pos alokasi ini.`
            : ''
        }
        confirmLabel="Mengerti"
      />

      {/* Modal konfirmasi hapus sebagian 1 pos alokasi disertai pilihan pemindahan saldo. */}
      <Modal.Backdrop
        isOpen={Boolean(deleteRowTarget)}
        onOpenChange={(open) => {
          // Tutup modal jika pengguna mengklik area luar atau menekan Escape.
          if (!open) setDeleteRowTarget(null);
        }}
      >
        {/* Wadah modal konfirmasi hapus sebagian. */}
        <Modal.Container>
          {/* Kotak dialog ukuran sedang. */}
          <Modal.Dialog className="sm:max-w-md">
            {/* Tombol silang penutup modal. */}
            <Modal.CloseTrigger />
            {/* Kepala modal berisi judul dan nama pos. */}
            <Modal.Header>
              <div className="space-y-1">
                <Modal.Heading>Hapus Pos Alokasi?</Modal.Heading>
                <p className="text-xs text-muted">
                  Pos &ldquo;{deleteRowTarget?.name?.trim() || 'Pos alokasi ini'}&rdquo; memiliki
                  saldo{' '}
                  <strong className="text-foreground">
                    {formatCurrency(parseCurrencyInput(deleteRowTarget?.amountInput))}
                  </strong>
                  .
                </p>
              </div>
            </Modal.Header>

            {/* Isi modal: dropdown pemindahan saldo bila nominal pos > 0 dan ada pos bebas lain. */}
            <Modal.Body>
              {deleteRowTarget &&
              parseCurrencyInput(deleteRowTarget.amountInput) > 0 &&
              rows.some((r) => r.key !== deleteRowTarget.key && !r.lockedByGoal) ? (
                <div className="space-y-2">
                  {/* Label pemilih pos tujuan pemindahan saldo. */}
                  <label
                    htmlFor="redistribute-alloc-select"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Pindahkan saldo pos ini (
                    {formatCurrency(parseCurrencyInput(deleteRowTarget.amountInput))}) ke:
                  </label>
                  {/* Dropdown membulat FinSelect memilih pos penerima agar sisa dana tetap Rp 0. */}
                  <FinSelect
                    id="redistribute-alloc-select"
                    value={redistributeTargetKey}
                    onChange={setRedistributeTargetKey}
                    options={[
                      // Daftar pos alokasi lain yang tidak dikunci Target aktif.
                      ...rows
                        .filter((r) => r.key !== deleteRowTarget.key && !r.lockedByGoal)
                        .map((r, i) => ({
                          value: r.key,
                          label: r.name.trim() || `Pos alokasi ${i + 1}`,
                          description: `Saldo saat ini: ${formatCurrency(
                            parseCurrencyInput(r.amountInput)
                          )}`,
                        })),
                      // Pilihan manual jika pengguna ingin membagi sisa dana sendiri.
                      {
                        value: UNALLOCATED_TARGET,
                        label: 'Jangan pindahkan (atur manual sisa dana)',
                      },
                    ]}
                  />
                  {/* Catatan kecil mengingatkan pengguna untuk menekan Simpan Pos Alokasi setelahnya. */}
                  <p className="text-[11px] leading-relaxed text-muted">
                    Setelah dihapus, klik <strong>Simpan Pos Alokasi</strong> agar perubahan
                    tersimpan ke database.
                  </p>
                </div>
              ) : (
                // Keterangan ringkas bila saldo pos Rp 0 atau tidak ada pos bebas lain.
                <p className="text-sm leading-relaxed text-muted">
                  Pos ini akan dihapus dari daftar. Pastikan total alokasi tetap seimbang lalu klik{' '}
                  <strong>Simpan Pos Alokasi</strong>.
                </p>
              )}
            </Modal.Body>

            {/* Footer modal berisi tombol Batal dan Hapus Pos Ini. */}
            <Modal.Footer>
              <div className="flex w-full gap-2.5">
                {/* Tombol batal menutup dialog. */}
                <Button
                  variant="secondary"
                  className="flex-1 rounded-xl font-medium"
                  onPress={() => setDeleteRowTarget(null)}
                >
                  Batal
                </Button>
                {/* Tombol merah untuk menghapus baris dari formulir. */}
                <Button
                  variant="danger"
                  className="flex-1 rounded-xl font-semibold"
                  onPress={handleConfirmRemoveRow}
                >
                  Hapus Pos Ini
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      {/* Modal konfirmasi hapus seluruh pos alokasi (mengembalikan kantong ke mode tanpa alokasi). */}
      <ConfirmModal
        isOpen={confirmClearAllOpen}
        onClose={() => setConfirmClearAllOpen(false)}
        onConfirm={handleConfirmClearAll}
        isLoading={submitting}
        variant="danger"
        title="Hapus Semua Pos Alokasi?"
        description={`Seluruh pos alokasi pada kantong "${pocket?.name || ''}" akan dihapus dan kantong kembali ke mode simpel tanpa alokasi. Saldo kantong sebesar ${formatCurrency(pocketBalance)} tetap utuh.`}
        confirmLabel="Ya, Hapus Semua"
      />
    </div>
  );
}
