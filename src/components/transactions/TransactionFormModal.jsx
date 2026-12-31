// Mengimpor hook React untuk efek samping (useEffect), nilai di-cache (useMemo), dan state (useState).
import { useEffect, useMemo, useState } from 'react';
// Mengimpor komponen tombol dan jendela dialog (modal) dari pustaka HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari pustaka lucide-react.
import { AlertCircle, ArrowLeftRight, Lock, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
// Mengimpor helper pemformat titik ribuan dan penerjemah pesan error database.
import { formatThousandInput, translatePocketError } from '../../constants/pocketOptions';
// Mengimpor komponen dropdown membulat seragam FinTrack berbasis HeroUI v3.
import FinSelect from '../ui/FinSelect';
// Mengimpor hook notifikasi toast global untuk umpan balik setelah transaksi tersimpan.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor hook panduan interaktif opsional.
import { useTourOptional } from '../../context/TourContext';
// Mengimpor fungsi database untuk memuat opsi form dan menyimpan transaksi baru.
import {
  // Memanggil RPC create_transaction untuk mencatat transaksi secara atomik.
  createTransaction,
  // Mengambil daftar kantong aktif, pos alokasi, dan kategori milik pengguna.
  fetchTransactionFormContext,
} from '../../services/transactionService';
// Mengimpor helper format nominal rupiah dan pengubah teks ribuan menjadi angka murni.
import { formatCurrency, parseCurrencyInput, roundCurrency, sumCurrencies, toCents } from '../../utils/formatters';

// Kelas CSS standar untuk kolom input, select, dan textarea (min-h 44px & text-base di mobile cegah auto-zoom iOS).
export const TX_INPUT_CLASS =
  'min-h-[44px] w-full min-w-0 rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60';

// Kelas bingkai merah tambahan ketika nilai suatu kolom tidak lolos validasi.
export const TX_INPUT_ERROR_CLASS = 'border-expense focus:border-expense focus:ring-expense/20';

// Helper untuk membuat tanggal hari ini dalam format lokal YYYY-MM-DD (tanpa pergeseran zona UTC).
export function getTodayIsoDate() {
  // Ambil tanggal dan waktu perangkat saat ini.
  const now = new Date();
  // Tahun 4 digit lokal.
  const y = now.getFullYear();
  // Bulan lokal (mulai dari 0 sehingga ditambah 1), diberi angka 0 di depan bila 1 digit.
  const m = String(now.getMonth() + 1).padStart(2, '0');
  // Tanggal lokal, diberi angka 0 di depan bila 1 digit.
  const d = String(now.getDate()).padStart(2, '0');
  // Gabungkan ke format standar input HTML type="date".
  return `${y}-${m}-${d}`;
}

// Nilai sentinel khusus di dropdown pos alokasi Pemasukan untuk membuat pos baru atomik.
export const CREATE_NEW_ALLOC_VALUE = '__FIN_CREATE_NEW_ALLOC__';

// Helper untuk membuat satu baris pembagian pos alokasi kosong dengan key unik React.
export function createEmptySplitRow(allocationId = '', amountInput = '', newAllocationName = '') {
  // Gunakan crypto.randomUUID bila didukung browser, jika tidak pakai gabungan waktu dan acak.
  const key =
    // Cek ketersediaan API crypto.randomUUID di lingkungan browser.
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      // Buat UUID unik standar.
      ? crypto.randomUUID()
      // Alternatif pembuatan key unik dari timestamp dan teks acak.
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  // Kembalikan objek baris split berisi kunci unik, id alokasi, teks nominal, dan nama pos baru opsional.
  return { key, allocationId, amountInput, newAllocationName };
}

// Komponen reusable editor pembagian pos alokasi (dipakai di modal tambah & halaman ubah transaksi).
export function SplitAllocationEditor({
  // Judul bagian editor (mis. "Pos Alokasi Sumber (Dompet)").
  title,
  // Objek kantong beserta daftar array allocations-nya.
  pocket,
  // Array baris pembagian pos alokasi yang sedang dikelola.
  splits,
  // Callback untuk memperbarui array baris split di komponen induk.
  onChangeSplits,
  // Total nominal transaksi yang harus terbagi habis ke seluruh baris.
  totalAmount,
  // Jika true, editor akan menampilkan peringatan bila saldo pos tidak mencukupi.
  checkBalance = false,
  // Teks pesan error validasi untuk bagian pembagian pos ini.
  errorText = '',
  // Menentukan apakah seluruh kontrol di dalam editor harus dinonaktifkan.
  disabled = false,
  // Jika true (mis. Pemasukan / tujuan transfer), alokasi milik Target aktif tetap boleh dipilih.
  allowLockedAllocations = false,
  // Jika true (KHUSUS Pemasukan), sediakan opsi "+ Buat Alokasi Baru" langsung dari dropdown.
  allowCreateNew = false,
  // Daftar ID pos alokasi yang sedang dipakai sebagai sumber (untuk transfer sesama kantong).
  excludedAllocationIds = [],
}) {
  // Daftar pos alokasi milik kantong yang dipilih (array kosong bila tidak ada).
  const allocations = pocket?.allocations || [];
  const excludedSet = new Set(excludedAllocationIds || []);
  const existingNameSet = new Set(allocations.map((a) => (a.name || '').trim().toLowerCase()));
  // Menjumlahkan seluruh nominal dalam satuan sen (bebas bug floating-point 0.1 + 0.2).
  const splitSum = sumCurrencies(splits.map((row) => parseCurrencyInput(row.amountInput)));
  // Menghitung sisa nominal transaksi yang belum teralokasi (0 berarti sudah pas).
  const remaining = roundCurrency(totalAmount - splitSum);

  // Memperbarui satu nilai field pada baris tertentu.
  const updateRow = (key, field, value) => {
    // Salin array sambil mengganti field hanya pada baris yang key-nya cocok.
    onChangeSplits(splits.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
  };

  // Memperbarui beberapa field sekaligus pada satu baris.
  const updateRowFields = (key, patch) => {
    onChangeSplits(splits.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };

  // Menambahkan baris pembagian pos baru (otomatis mengisi sisa nominal jika masih positif).
  const addRow = () => {
    // Jika masih ada sisa belum terbagi, langsung jadikan teks ribuan/desimal di baris baru.
    const remainingText = remaining > 0 ? formatThousandInput(roundCurrency(remaining)) : '';
    // Tambahkan baris baru ke akhir array splits.
    onChangeSplits([...splits, createEmptySplitRow('', remainingText)]);
  };

  // Menghapus satu baris split berdasarkan key (minimal selalu tersisa 1 baris).
  const removeRow = (key) => {
    // Cegah penghapusan jika hanya tinggal 1 baris.
    if (splits.length <= 1) return;
    // Saring keluar baris yang memiliki key target.
    onChangeSplits(splits.filter((row) => row.key !== key));
  };

  // Mengisi penuh nominal transaksi ke baris pertama secara otomatis saat fokus.
  const fillSingleFullAmount = (key) => {
    // Jalankan hanya jika nominal transaksi utama lebih besar dari nol.
    if (totalAmount > 0) {
      // Ubah nominal penuh ke format titik ribuan + desimal koma dan simpan ke baris ini.
      updateRow(key, 'amountInput', formatThousandInput(roundCurrency(totalAmount)));
    }
  };

  // Merender kotak editor pembagian pos alokasi.
  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-surface-secondary/45 p-3.5">
      {/* Baris judul dan lencana status sisa pembagian pos alokasi. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Judul editor pembagian alokasi. */}
        <p className="text-xs font-bold text-foreground">{title}</p>
        {/* Lencana hijau bila pembagian sudah pas, atau kuning bila kurang/lebih. */}
        <span
          className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            // Warna hijau saat total > 0 dan sisa tepat Rp 0.
            totalAmount > 0 && remaining === 0
              ? 'bg-income-soft text-income-soft-text'
              : 'bg-warning-soft text-warning-soft-text'
          }`}
        >
          {remaining === 0
            // Teks saat nominal pembagian sudah pas.
            ? 'Pas: Rp 0'
            : remaining > 0
              // Teks saat masih ada sisa yang belum dibagi.
              ? `Sisa: ${formatCurrency(remaining)}`
              // Teks saat total pembagian melebihi nominal transaksi.
              : `Lebih: ${formatCurrency(Math.abs(remaining))}`}
        </span>
      </div>

      {/* Daftar baris pemilihan pos alokasi, input nominal, dan tombol hapus baris. */}
      <div className="space-y-2">
        {splits.map((row, idx) => {
          const isCreateNew = allowCreateNew && row.allocationId === CREATE_NEW_ALLOC_VALUE;
          const isExcludedSelected = Boolean(row.allocationId) && excludedSet.has(row.allocationId);
          // Cari data lengkap pos alokasi yang sedang dipilih pada baris ini.
          const selectedAlloc = isCreateNew
            ? null
            : allocations.find((a) => a.id === row.allocationId);
          const trimmedNewName = (row.newAllocationName || '').trim();
          const isDuplicateExistingName =
            isCreateNew && Boolean(trimmedNewName) && existingNameSet.has(trimmedNewName.toLowerCase());

          const selectOptions = allocations.map((alloc) => {
            const isGoalLinked = Boolean(alloc.lockedByGoalName);
            const isExcluded = excludedSet.has(alloc.id);
            return {
              value: alloc.id,
              label: isGoalLinked
                ? `${alloc.name} (Target: ${alloc.lockedByGoalName})`
                : alloc.name,
              description: isExcluded
                ? `Saldo: ${formatCurrency(alloc.balance)} · Dipakai sebagai pos asal`
                : isGoalLinked
                  ? `Saldo: ${formatCurrency(alloc.balance)} · Saldo Target ikut berubah`
                  : `Saldo: ${formatCurrency(alloc.balance)}`,
              disabled: isExcluded,
            };
          });

          if (allowCreateNew) {
            selectOptions.push({
              value: CREATE_NEW_ALLOC_VALUE,
              label: '+ Buat Alokasi Baru',
              description: 'Buat pos baru dan langsung isi nominal pemasukan ini',
              disabled: false,
            });
          }

          return (
            // Grid responsif: menumpuk di layar kecil, 3 kolom sejajar di layar sm ke atas.
            <div key={row.key} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_150px_36px] sm:items-center">
              {/* Dropdown pemilih pos alokasi di dalam kantong dengan gaya popover membulat. */}
              <FinSelect
                value={row.allocationId}
                // Simpan id pos alokasi terpilih pada baris ini (bersihkan nama baru jika pilih pos lama).
                onChange={(val) =>
                  updateRowFields(row.key, {
                    allocationId: val,
                    newAllocationName:
                      val === CREATE_NEW_ALLOC_VALUE ? row.newAllocationName || '' : '',
                  })
                }
                // Nonaktifkan dropdown saat formulir sedang disimpan.
                disabled={disabled}
                // Label aksesibilitas untuk pembaca layar.
                ariaLabel={`${title} pos ${idx + 1}`}
                placeholder="Pilih pos alokasi..."
                options={selectOptions}
              />

              {/* Input nominal untuk pos alokasi ini dengan awalan 'Rp'. */}
              <div className="relative">
                {/* Awalan mata uang Rp dekoratif di sisi kiri input. */}
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-semibold text-muted">
                  Rp
                </span>
                {/* Kolom input nominal pembagian pos. */}
                <input
                  type="text"
                  // Munculkan keyboard desimal di perangkat mobile (iOS/Android).
                  inputMode="decimal"
                  value={row.amountInput}
                  // Format ulang angka ribuan + maks 2 digit desimal saat diketik.
                  onChange={(e) =>
                    updateRow(row.key, 'amountInput', formatThousandInput(e.target.value, row.amountInput))
                  }
                  // Jika masih kosong dan hanya ada 1 baris, isi otomatis nominal penuh transaksi.
                  onFocus={() => {
                    if (!row.amountInput && splits.length === 1 && totalAmount > 0) {
                      // Isi nominal transaksi penuh ke baris pertama.
                      fillSingleFullAmount(row.key);
                    }
                  }}
                  placeholder="0"
                  disabled={disabled}
                  className={`${TX_INPUT_CLASS} tabular-nums pl-9 font-semibold`}
                />
              </div>

              {/* Tombol ikon tempat sampah untuk menghapus baris ini (mati bila tinggal 1 baris). */}
              <button
                type="button"
                // Hapus baris split ini dari daftar.
                onClick={() => removeRow(row.key)}
                // Nonaktifkan saat disabled atau hanya tinggal 1 baris tersisa.
                disabled={disabled || splits.length <= 1}
                aria-label="Hapus pembagian pos"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-expense-soft hover:text-expense-soft-text disabled:cursor-not-allowed disabled:opacity-35"
              >
                {/* Ikon tempat sampah kecil. */}
                <Trash2 size={15} />
              </button>

              {/* Input nama pos alokasi baru (KHUSUS mode Pemasukan saat pilih "+ Buat Alokasi Baru"). */}
              {isCreateNew && (
                <div className="space-y-1 sm:col-span-3">
                  <input
                    type="text"
                    value={row.newAllocationName || ''}
                    onChange={(e) => updateRow(row.key, 'newAllocationName', e.target.value)}
                    placeholder="Nama pos alokasi baru (mis. Tabungan Liburan)"
                    maxLength={60}
                    disabled={disabled}
                    aria-label={`Nama pos alokasi baru ${idx + 1}`}
                    className={`${TX_INPUT_CLASS} ${isDuplicateExistingName ? TX_INPUT_ERROR_CLASS : ''}`}
                  />
                  {isDuplicateExistingName ? (
                    <p className="text-[11px] font-medium text-expense-soft-text">
                      Pos &ldquo;{trimmedNewName}&rdquo; sudah ada di kantong ini. Pilih langsung dari daftar di atas.
                    </p>
                  ) : (
                    <p className="text-[11px] text-muted">
                      Pos alokasi baru akan dibuat otomatis dan langsung terisi saat pemasukan disimpan.
                    </p>
                  )}
                </div>
              )}

              {/* Peringatan jika pos tujuan sama dengan pos asal pada pindah saldo sesama kantong. */}
              {isExcludedSelected && (
                <p className="text-[11px] font-medium text-expense-soft-text sm:col-span-3">
                  Pos alokasi tujuan harus berbeda dari pos alokasi asal.
                </p>
              )}

              {/* Info non-blocking saat pos yang dipilih terhubung ke Target Tabungan aktif. */}
              {selectedAlloc?.lockedByGoalName && (
                <p className="text-[11px] font-medium text-info-soft-text sm:col-span-3">
                  Terhubung ke Target {selectedAlloc.lockedByGoalName} — saldo Target ikut berubah.
                </p>
              )}

              {/* Keterangan tambahan bila saldo pos yang dipilih tidak mencukupi. */}
              {checkBalance &&
                selectedAlloc &&
                toCents(parseCurrencyInput(row.amountInput)) > toCents(Number(selectedAlloc.balance)) && (
                  // Teks peringatan saldo pos tidak cukup membentang 3 kolom di layar sm ke atas.
                  <p className="text-[11px] font-medium text-expense-soft-text sm:col-span-3">
                    Saldo pos &ldquo;{selectedAlloc.name}&rdquo; hanya{' '}
                    {formatCurrency(selectedAlloc.balance)}.
                  </p>
                )}
            </div>
          );
        })}
      </div>

      {/* Tombol tambah baris split untuk memecah 1 transaksi ke beberapa pos alokasi. */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {/* Tautan tombol untuk menambah satu baris alokasi baru. */}
        <button
          type="button"
          // Jalankan penambahan baris split baru.
          onClick={addRow}
          disabled={disabled}
          className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
        >
          {/* Ikon tambah di samping label. */}
          <Plus size={13} />
          {/* Teks tombol tambah pembagian pos. */}
          <span>Tambah Pembagian Pos</span>
        </button>

        {/* Info singkat non-blocking jika ada pos alokasi yang terhubung ke target tabungan. */}
        {allocations.some((a) => Boolean(a.lockedByGoalName)) && (
          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
            Pos Target aktif tetap bisa dipakai — saldo Target ikut berubah.
          </span>
        )}
      </div>

      {/* Tampilkan pesan error validasi khusus blok pembagian pos ini jika ada. */}
      {errorText && (
        // Teks peringatan berwarna merah.
        <p className="text-xs font-medium text-expense-soft-text">{errorText}</p>
      )}
    </div>
  );
}

// Helper validasi array split alokasi sebelum dikirim ke RPC database.
export function validateSplitsForRpc(
  splits,
  pocket,
  expectedAmount,
  label,
  checkBalance,
  allowLockedAllocations = false,
  allowCreateNew = false
) {
  // Jika kantong tidak mengaktifkan fitur alokasi, tidak perlu mengirim splits.
  if (!pocket?.has_allocation) {
    // Kembalikan null tanpa error.
    return { rpcSplits: null, error: '' };
  }

  // Pastikan daftar pembagian minimal memiliki 1 baris.
  if (!Array.isArray(splits) || splits.length === 0) {
    // Kembalikan pesan error agar pengguna memilih setidaknya satu pos.
    return { rpcSplits: null, error: `Pilih minimal 1 pos alokasi untuk ${label}.` };
  }

  // Set untuk mendeteksi agar tidak ada pos alokasi yang dipilih dua kali.
  const seen = new Set();
  const seenNewNames = new Set();
  const existingLowerMap = new Map(
    (pocket.allocations || []).map((a) => [(a.name || '').trim().toLowerCase(), a.name])
  );
  // Penampung format payload RPC: [{ allocation_id, amount }] atau [{ new_allocation_name, amount }].
  const rpcSplits = [];
  const amounts = [];

  // Periksa setiap baris pembagian satu per satu.
  for (const row of splits) {
    // Pastikan pos alokasi sudah dipilih.
    if (!row.allocationId) {
      // Hentikan validasi jika ada baris belum memilih pos.
      return { rpcSplits: null, error: `Semua baris pos alokasi ${label} wajib dipilih.` };
    }

    // Ubah teks nominal ribuan menjadi angka murni dan pastikan lebih dari nol.
    const amount = parseCurrencyInput(row.amountInput);
    // Nominal pembagian harus positif.
    if (amount <= 0) {
      // Kembalikan error jika nominal nol atau kosong.
      return { rpcSplits: null, error: `Nominal pembagian ${label} harus lebih dari Rp 0.` };
    }

    if (row.allocationId === CREATE_NEW_ALLOC_VALUE) {
      if (!allowCreateNew) {
        return {
          rpcSplits: null,
          error: 'Pembuatan pos alokasi baru hanya tersedia pada transaksi Pemasukan.',
        };
      }
      const newName = (row.newAllocationName || '').trim();
      if (!newName) {
        return { rpcSplits: null, error: 'Masukkan nama pos alokasi baru terlebih dahulu.' };
      }
      const lowerName = newName.toLowerCase();
      if (existingLowerMap.has(lowerName)) {
        return {
          rpcSplits: null,
          error: `Pos alokasi "${existingLowerMap.get(lowerName)}" sudah ada di kantong ini. Silakan pilih dari daftar.`,
        };
      }
      if (seenNewNames.has(lowerName)) {
        return {
          rpcSplits: null,
          error: 'Nama pos alokasi baru tidak boleh kembar di lebih dari satu baris.',
        };
      }
      seenNewNames.add(lowerName);
      amounts.push(amount);
      rpcSplits.push({ new_allocation_name: newName, amount });
      continue;
    }

    // Tolak jika pos alokasi yang sama dipilih ganda.
    if (seen.has(row.allocationId)) {
      // Hentikan validasi jika id pos duplikat.
      return { rpcSplits: null, error: `Pos alokasi ${label} tidak boleh dipilih ganda.` };
    }
    // Tandai id pos ini sudah digunakan.
    seen.add(row.allocationId);

    // Pastikan id pos alokasi memang milik kantong yang sedang dipilih.
    const alloc = (pocket.allocations || []).find((a) => a.id === row.allocationId);
    // Tolak bila pos alokasi tidak ada di daftar kantong ini.
    if (!alloc) {
      return { rpcSplits: null, error: `Pos alokasi ${label} tidak ditemukan pada kantong ini.` };
    }
    // Bila checkBalance aktif (pengeluaran/transfer baru), pastikan saldo pos mencukupi (presisi sen).
    if (checkBalance && toCents(amount) > toCents(Number(alloc.balance))) {
      return {
        // Payload dikosongkan karena saldo tidak mencukupi.
        rpcSplits: null,
        // Pesan menyebut nominal saldo tersedia pada pos tersebut.
        error: `Saldo pos "${alloc.name}" tidak mencukupi (tersedia ${formatCurrency(alloc.balance)}).`,
      };
    }

    // Tambahkan nominal baris ke daftar akumulasi presisi 2 desimal.
    amounts.push(amount);
    // Masukkan item valid ke payload yang siap dikirim ke database.
    rpcSplits.push({ allocation_id: row.allocationId, amount });
  }

  const sum = sumCurrencies(amounts);
  // Total pembagian harus sama persis dengan nominal transaksi utama (dalam satuan sen).
  if (toCents(sum) !== toCents(expectedAmount)) {
    return {
      // Payload dikosongkan karena jumlah split tidak cocok.
      rpcSplits: null,
      // Pesan membandingkan total split dengan nominal transaksi.
      error: `Total pembagian ${label} (${formatCurrency(sum)}) harus sama dengan nominal transaksi (${formatCurrency(expectedAmount)}).`,
    };
  }

  // Semua pemeriksaan lolos sehingga siap dikirim ke database.
  return { rpcSplits, error: '' };
}

// Konfigurasi tab 3 jenis transaksi pada modal beserta warna aktif kontras tinggi (Light & Dark Mode).
const TYPE_TABS = [
  // Pilihan pemasukan dana masuk.
  {
    value: 'income',
    label: 'Pemasukan',
    Icon: TrendingUp,
    activeClass: 'bg-[#16A36A] text-white shadow-sm',
  },
  // Pilihan pengeluaran dana keluar.
  {
    value: 'expense',
    label: 'Pengeluaran',
    Icon: TrendingDown,
    activeClass: 'bg-rose-600 text-white shadow-sm',
  },
  // Pilihan pindah saldo antar kantong.
  {
    value: 'transfer',
    label: 'Pindah Saldo',
    Icon: ArrowLeftRight,
    activeClass: 'bg-[#2563EB] text-white shadow-sm',
  },
];

// Modal tambah transaksi cepat (Pemasukan, Pengeluaran, maupun Pindah Saldo antar kantong).
export default function TransactionFormModal({
  // Status terbuka/tertutupnya modal.
  isOpen,
  // Callback untuk menutup modal.
  onClose,
  // ID pengguna yang sedang login.
  userId,
  // Jenis transaksi awal saat modal dibuka (default 'expense').
  initialType = 'expense',
  // Callback opsional setelah transaksi berhasil disimpan (untuk memuat ulang data induk).
  onSaved,
}) {
  // Mengambil helper notifikasi toast global untuk umpan balik sukses transaksi.
  const { notifyTransaction } = useFeedback();
  const tour = useTourOptional();
  const isTourSaveStep = tour?.stepId === 'practice_save';
  // State konteks data berisi daftar kantong aktif, pos alokasi, dan kategori.
  const [context, setContext] = useState({ pockets: [], categories: [] });
  // State penanda data kantong & kategori sedang dimuat.
  const [loadingContext, setLoadingContext] = useState(false);

  // State jenis transaksi terpilih.
  const [type, setType] = useState(initialType);
  // State nominal transaksi berformat titik ribuan.
  const [amountInput, setAmountInput] = useState('');
  // State nama atau deskripsi transaksi.
  const [title, setTitle] = useState('');
  // State tanggal transaksi (default hari ini).
  const [transactionDate, setTransactionDate] = useState(getTodayIsoDate());
  // State id kategori terpilih.
  const [categoryId, setCategoryId] = useState('');
  // State id kantong utama (sumber atau tujuan tergantung jenis transaksi).
  const [pocketId, setPocketId] = useState('');
  // State id kantong tujuan khusus pindah saldo.
  const [toPocketId, setToPocketId] = useState('');
  // State catatan tambahan opsional.
  const [notes, setNotes] = useState('');
  // State baris pembagian pos alokasi sumber.
  const [sourceSplits, setSourceSplits] = useState([createEmptySplitRow()]);
  // State baris pembagian pos alokasi tujuan.
  const [destinationSplits, setDestinationSplits] = useState([createEmptySplitRow()]);

  // State pesan error per kolom formulir.
  const [fieldErrors, setFieldErrors] = useState({});
  // State pesan error umum di bagian atas formulir.
  const [errorMessage, setErrorMessage] = useState('');
  // State penanda proses penyimpanan ke database sedang berjalan.
  const [submitting, setSubmitting] = useState(false);

  // Reset seluruh isian formulir dan muat ulang daftar kantong/kategori setiap modal dibuka.
  useEffect(() => {
    // Jangan mengambil data bila modal tertutup atau user belum ada.
    if (!isOpen || !userId) return;

    // Penanda pembatalan untuk mencegah setState saat modal keburu ditutup.
    let cancelled = false;
    // Aktifkan indikator loading konteks.
    setLoadingContext(true);
    // Atur tab jenis sesuai initialType dari tombol pemanggil.
    setType(initialType || 'expense');
    // Kosongkan nominal transaksi lama.
    setAmountInput('');
    // Kosongkan nama transaksi lama.
    setTitle('');
    // Set tanggal default ke hari ini.
    setTransactionDate(getTodayIsoDate());
    // Reset pilihan kategori.
    setCategoryId('');
    // Kosongkan catatan lama.
    setNotes('');
    // Bersihkan seluruh pesan error kolom.
    setFieldErrors({});
    // Bersihkan pesan error umum.
    setErrorMessage('');
    // Reset pembagian pos alokasi sumber ke 1 baris kosong.
    setSourceSplits([createEmptySplitRow()]);
    // Reset pembagian pos alokasi tujuan ke 1 baris kosong.
    setDestinationSplits([createEmptySplitRow()]);

    // Ambil data kantong aktif dan kategori terbaru dari Supabase.
    fetchTransactionFormContext(userId)
      .then((res) => {
        // Abaikan hasil jika modal sudah ditutup.
        if (cancelled) return;
        // Simpan daftar kantong dan kategori terbaru.
        setContext(res);
        // Ambil id kantong pertama sebagai default kantong utama.
        const firstPocket = res.pockets[0]?.id || '';
        // Ambil id kantong kedua sebagai default kantong tujuan transfer.
        const secondPocket = res.pockets[1]?.id || '';
        // Terapkan pilihan default kantong utama.
        setPocketId(firstPocket);
        // Terapkan pilihan default kantong tujuan.
        setToPocketId(secondPocket);
      })
      .catch((err) => {
        // Tampilkan pesan error ramah pemula jika pengambilan data gagal.
        if (!cancelled) setErrorMessage(translatePocketError(err));
      })
      .finally(() => {
        // Matikan indikator loading baik berhasil maupun gagal.
        if (!cancelled) setLoadingContext(false);
      });

    // Bersihkan flag pembatalan saat efek dilepas.
    return () => {
      // Tandai request sudah tidak relevan.
      cancelled = true;
    };
  }, [isOpen, userId, initialType]);

  // Mencari objek lengkap kantong asal yang sedang dipilih.
  const sourcePocket = useMemo(
    // Kembalikan kantong dengan id cocok atau null.
    () => context.pockets.find((p) => p.id === pocketId) || null,
    [context.pockets, pocketId]
  );
  // Mencari objek lengkap kantong tujuan yang sedang dipilih.
  const destPocket = useMemo(
    // Kembalikan kantong tujuan dengan id cocok atau null.
    () => context.pockets.find((p) => p.id === toPocketId) || null,
    [context.pockets, toPocketId]
  );

  // Menyaring kategori sesuai jenis transaksi (pemasukan atau pengeluaran).
  const filteredCategories = useMemo(
    // Ambil hanya kategori yang tipe-nya cocok dengan tab aktif.
    () => context.categories.filter((c) => c.type === type),
    [context.categories, type]
  );

  // Reset pilihan kategori dan error ketika pengguna mengganti tab jenis transaksi.
  const handleChangeType = (nextType) => {
    // Simpan tab jenis baru.
    setType(nextType);
    // Kosongkan kategori karena pilihan berubah antara pemasukan & pengeluaran.
    setCategoryId('');
    // Bersihkan error tiap kolom.
    setFieldErrors({});
    // Bersihkan error umum.
    setErrorMessage('');
  };

  // Mengubah kantong sumber dan mereset baris pembagian pos alokasi terkait.
  const handleChangePocket = (nextId) => {
    const nextPocket = context.pockets.find((p) => p.id === nextId) || null;
    // Simpan id kantong utama yang baru.
    setPocketId(nextId);
    // Reset baris split sumber agar tidak merujuk pos dari kantong lama.
    setSourceSplits([createEmptySplitRow()]);
    // Reset baris split tujuan.
    setDestinationSplits([createEmptySplitRow()]);
    // Kosongkan kantong tujuan hanya jika sama dengan kantong asal DAN tidak ber-alokasi.
    if (toPocketId === nextId && !nextPocket?.has_allocation) {
      setToPocketId('');
    }
  };

  // Mengubah teks nominal input menjadi angka murni untuk validasi dan penyimpanan.
  const numericAmount = parseCurrencyInput(amountInput);

  // Menangani validasi dan pengiriman transaksi baru ke fungsi RPC create_transaction.
  const handleSubmit = async (event) => {
    // Mencegah form HTML me-reload halaman.
    event.preventDefault();
    // Bersihkan error umum lama sebelum validasi ulang.
    setErrorMessage('');

    // Penampung pesan error untuk tiap kolom.
    const nextErrors = {};
    // Pastikan nominal transaksi lebih besar dari Rp 0.
    if (numericAmount <= 0) {
      // Catat error pada kolom nominal.
      nextErrors.amount = 'Nominal harus lebih besar dari Rp 0.';
    }
    // Pastikan nama atau deskripsi tidak kosong.
    if (!title.trim()) {
      // Catat error pada kolom nama transaksi.
      nextErrors.title = 'Nama atau deskripsi transaksi wajib diisi.';
    }
    // Pastikan tanggal sudah diisi.
    if (!transactionDate) {
      // Catat error pada kolom tanggal.
      nextErrors.date = 'Tanggal transaksi wajib diisi.';
    }
    // Pastikan kantong utama sudah dipilih.
    if (!pocketId) {
      // Catat error pada kolom kantong.
      nextErrors.pocket = 'Pilih kantong terlebih dahulu.';
    }

    // Penanda pindah saldo antar pos alokasi dalam kantong yang sama.
    const isSamePocketTransfer = type === 'transfer' && Boolean(toPocketId) && toPocketId === pocketId;

    // Validasi spesifik sesuai jenis transaksi.
    if (type === 'income' || type === 'expense') {
      // Kategori wajib dipilih untuk pemasukan dan pengeluaran.
      if (!categoryId) {
        // Catat error pada kolom kategori.
        nextErrors.category = 'Pilih kategori transaksi.';
      }
      // Untuk pengeluaran, saldo kantong tidak boleh kurang dari nominal transaksi.
      if (type === 'expense' && sourcePocket && numericAmount > Number(sourcePocket.current_balance)) {
        // Tampilkan pesan saldo kantong tidak mencukupi beserta nominal tersedia.
        nextErrors.amount = `Saldo kantong "${sourcePocket.name}" tidak mencukupi (tersedia ${formatCurrency(
          sourcePocket.current_balance
        )}).`;
      }
    } else {
      // Untuk pindah saldo, kantong tujuan wajib diisi; boleh sama dengan kantong asal bila ber-alokasi.
      if (!toPocketId) {
        nextErrors.toPocket = 'Pilih kantong tujuan pindah saldo.';
      } else if (isSamePocketTransfer && !sourcePocket?.has_allocation) {
        nextErrors.toPocket =
          'Pindah saldo pada kantong yang sama hanya tersedia untuk kantong ber-alokasi.';
      }
      // Pastikan saldo kantong asal mencukupi untuk transfer antar kantong berbeda.
      if (!isSamePocketTransfer && sourcePocket && numericAmount > Number(sourcePocket.current_balance)) {
        // Tampilkan pesan saldo kantong asal tidak cukup.
        nextErrors.amount = `Saldo kantong asal tidak mencukupi (tersedia ${formatCurrency(
          sourcePocket.current_balance
        )}).`;
      }
    }

    // Variabel penampung payload pembagian pos alokasi sumber.
    let rpcSourceSplits = null;
    // Variabel penampung payload pembagian pos alokasi tujuan.
    let rpcDestSplits = null;

    // Validasi pembagian alokasi tujuan bila pemasukan masuk ke kantong beralokasi (mendukung "+ Buat Alokasi Baru").
    if (type === 'income' && sourcePocket?.has_allocation) {
      // Periksa kecocokan pembagian tanpa cek saldo, izinkan pos Target aktif & pembuatan pos baru.
      const check = validateSplitsForRpc(
        destinationSplits,
        sourcePocket,
        numericAmount,
        'alokasi tujuan',
        false,
        true,
        true
      );
      // Simpan pesan error bila ada masalah pembagian.
      if (check.error) nextErrors.destSplits = check.error;
      // Simpan hasil array split yang valid.
      rpcDestSplits = check.rpcSplits;
    }

    // Validasi pembagian alokasi sumber (termasuk cek saldo) bila pengeluaran dari kantong beralokasi.
    if (type === 'expense' && sourcePocket?.has_allocation) {
      // checkBalance bernilai true agar pengeluaran tidak melebihi saldo pos; pos Target aktif diizinkan.
      const check = validateSplitsForRpc(
        sourceSplits,
        sourcePocket,
        numericAmount,
        'alokasi sumber',
        true,
        true
      );
      // Simpan pesan error bila pembagian sumber belum valid.
      if (check.error) nextErrors.sourceSplits = check.error;
      // Simpan array split sumber yang valid.
      rpcSourceSplits = check.rpcSplits;
    }

    // Validasi pembagian alokasi asal dan tujuan untuk transaksi pindah saldo.
    if (type === 'transfer') {
      // Cek saldo pos asal bila kantong asal memiliki fitur alokasi.
      if (sourcePocket?.has_allocation) {
        // checkBalance bernilai true untuk pos asal yang dananya dikurangi; pos Target aktif diizinkan.
        const checkSrc = validateSplitsForRpc(
          sourceSplits,
          sourcePocket,
          numericAmount,
          'alokasi asal',
          true,
          true
        );
        // Catat error alokasi asal bila ada.
        if (checkSrc.error) nextErrors.sourceSplits = checkSrc.error;
        // Simpan array split asal yang valid.
        rpcSourceSplits = checkSrc.rpcSplits;
      }
      // Validasi pos tujuan bila kantong tujuan memiliki fitur alokasi (tanpa cek saldo karena menerima dana).
      if (destPocket?.has_allocation) {
        // checkBalance bernilai false & izinkan masuk ke alokasi Target aktif.
        const checkDst = validateSplitsForRpc(
          destinationSplits,
          destPocket,
          numericAmount,
          'alokasi tujuan',
          false,
          true
        );
        // Catat error alokasi tujuan bila ada.
        if (checkDst.error) nextErrors.destSplits = checkDst.error;
        // Simpan array split tujuan yang valid.
        rpcDestSplits = checkDst.rpcSplits;
      }
      // Pada transfer sesama kantong, pos alokasi tujuan tidak boleh tumpang tindih dengan pos alokasi asal.
      if (isSamePocketTransfer && rpcSourceSplits && rpcDestSplits) {
        const srcIds = new Set(rpcSourceSplits.map((s) => s.allocation_id));
        const hasOverlap = rpcDestSplits.some((d) => srcIds.has(d.allocation_id));
        if (hasOverlap) {
          nextErrors.destSplits = 'Pilih pos alokasi tujuan yang berbeda dari pos alokasi asal.';
        }
      }
    }

    // Jika ada error validasi, hentikan pengiriman dan tampilkan peringatan.
    if (Object.keys(nextErrors).length > 0) {
      // Tandai seluruh kolom bermasalah.
      setFieldErrors(nextErrors);
      // Tampilkan pesan ringkas di atas formulir.
      setErrorMessage('Mohon periksa kembali kolom yang ditandai merah.');
      // Batalkan proses kirim ke database.
      return;
    }

    // Bersihkan error kolom setelah semua validasi lolos.
    setFieldErrors({});
    // Aktifkan status loading tombol submit.
    setSubmitting(true);
    try {
      // Tangkap nilai return { id, type, amount } agar panduan interaktif dapat melacak transaksi latihan.
      const created = await createTransaction({
        // Jenis transaksi ('income', 'expense', atau 'transfer').
        type,
        // Nominal transaksi sebagai angka murni.
        amount: numericAmount,
        // Nama atau deskripsi transaksi.
        title,
        // ID kantong utama.
        pocketId,
        // Tanggal transaksi (YYYY-MM-DD).
        transactionDate,
        // Kategori tidak berlaku untuk transaksi pindah saldo.
        categoryId: type === 'transfer' ? null : categoryId,
        // Kantong tujuan hanya dikirim untuk transaksi pindah saldo.
        toPocketId: type === 'transfer' ? toPocketId : null,
        // Catatan tambahan opsional.
        notes,
        // Rincian pembagian alokasi sumber.
        sourceSplits: rpcSourceSplits,
        // Rincian pembagian alokasi tujuan.
        destinationSplits: rpcDestSplits,
      });
      // Susun nama kantong/alokasi yang jelas untuk toast (hindari "BCA → BCA" saat sesama kantong).
      const allocMap = new Map((sourcePocket?.allocations || []).map((a) => [a.id, a.name]));
      const srcAllocLabel = isSamePocketTransfer
        ? (rpcSourceSplits || []).map((s) => allocMap.get(s.allocation_id) || 'Alokasi').join(', ')
        : '';
      const dstAllocLabel = isSamePocketTransfer
        ? (rpcDestSplits || []).map((d) => allocMap.get(d.allocation_id) || 'Alokasi').join(', ')
        : '';

      // Tampilkan pop-up toast sukses hanya setelah database benar-benar berhasil menyimpan.
      notifyTransaction({
        // Menandai ini transaksi baru.
        action: 'create',
        // Jenis transaksi ('income', 'expense', atau 'transfer').
        type,
        // Nominal transaksi untuk ringkasan toast (disensor otomatis bila mode privasi aktif).
        amount: numericAmount,
        // Nama transaksi untuk keterangan tambahan.
        title: title.trim(),
        // Nama kantong utama (sumber/tujuan) beserta nama pos alokasi bila sesama kantong.
        pocketName: isSamePocketTransfer
          ? `${sourcePocket?.name || ''} (${srcAllocLabel})`
          : sourcePocket?.name || '',
        // Nama kantong tujuan khusus pindah saldo beserta nama pos alokasi bila sesama kantong.
        toPocketName: isSamePocketTransfer
          ? `${destPocket?.name || ''} (${dstAllocLabel})`
          : destPocket?.name || '',
      });
      // Panggil callback induk (jika diberikan) agar daftar transaksi/saldo langsung diperbarui.
      await onSaved?.(created);
      // Tutup modal setelah simpan berhasil.
      onClose();
    } catch (err) {
      // Tampilkan pesan error ramah pemula jika penyimpanan gagal.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Matikan status submitting agar tombol aktif kembali.
      setSubmitting(false);
    }
  };

  // Judul header modal menyesuaikan tab jenis transaksi yang sedang aktif.
  const headingLabel =
    type === 'income'
      // Judul saat tab pemasukan dipilih.
      ? 'Tambah Pemasukan'
      : type === 'expense'
        // Judul saat tab pengeluaran dipilih.
        ? 'Tambah Pengeluaran'
        // Judul saat tab pindah saldo dipilih.
        : 'Pindah Saldo Antar Kantong';

  // Pengaman #4: Isi Contoh Otomatis aman pada saldo Rp 0 (kantong simpel maupun beralokasi).
  const autoFillSig = tour?.autoFillSignal || 0;
  useEffect(() => {
    if (!isOpen || !isTourSaveStep || !autoFillSig) return;
    if (!context.pockets.length) return;
    const firstPocket = context.pockets[0];
    const incomeCat = context.categories.find((c) => c.type === 'income');
    setType('income');
    setTitle('Latihan FinTrack');
    setAmountInput(formatThousandInput(10000));
    setTransactionDate(getTodayIsoDate());
    setPocketId(firstPocket.id);
    if (incomeCat) setCategoryId(incomeCat.id);
    if (firstPocket.has_allocation && firstPocket.allocations?.length > 0) {
      setDestinationSplits([
        createEmptySplitRow(firstPocket.allocations[0].id, formatThousandInput(10000)),
      ]);
    } else {
      setDestinationSplits([createEmptySplitRow()]);
    }
    setFieldErrors({});
    setErrorMessage('');
  }, [autoFillSig, isOpen, isTourSaveStep, context.pockets, context.categories]);

  // Merender jendela modal formulir tambah transaksi.
  return (
    <Modal.Backdrop
      // Buka/tutup modal mengikuti prop isOpen.
      isOpen={Boolean(isOpen)}
      // Pengaman #1: selama Langkah 6 aktif, klik pada Floating Pill tidak menutup modal.
      isDismissable={!isTourSaveStep}
      // Jangan menutup modal di tengah proses penyimpanan; jika ditutup manual saat Langkah 6, rollback ke Langkah 5.
      onOpenChange={(open) => {
        if (!open && !submitting) {
          onClose();
          if (isTourSaveStep) {
            tour?.notifyTxModalClosed();
          }
        }
      }}
    >
      {/* Wadah modal dengan scroll internal bila tinggi konten melebihi layar. */}
      <Modal.Container scroll="inside">
        {/* Kotak dialog utama selebar xl pada layar sm ke atas. */}
        <Modal.Dialog className="sm:max-w-xl">
          {/* Sembunyikan tombol silang saat transaksi sedang disimpan agar tidak ditutup paksa. */}
          {!submitting && <Modal.CloseTrigger />}

          {/* Kepala modal berisi judul dinamis dan keterangan singkat. */}
          <Modal.Header>
            {/* Susunan vertikal judul dan subjudul modal. */}
            <div className="space-y-1">
              {/* Judul utama modal yang berubah sesuai tab aktif. */}
              <Modal.Heading>{headingLabel}</Modal.Heading>
              {/* Penjelasan efek transaksi terhadap saldo. */}
              <p className="text-xs text-muted">
                {type === 'transfer'
                  // Penjelasan khusus pindah saldo tidak mengubah total kekayaan.
                  ? 'Memindahkan dana antar kantong atau antar pos alokasi tanpa mengubah total kekayaan atau arus kas.'
                  // Penjelasan umum untuk pemasukan dan pengeluaran.
                  : 'Saldo kantong dan pos alokasi akan diperbarui otomatis.'}
              </p>
            </div>
          </Modal.Header>

          {/* Isi modal berisi loading teks atau seluruh elemen formulir transaksi. */}
          <Modal.Body>
            {loadingContext ? (
              // Tampilan loading sementara daftar kantong & kategori diambil.
              <div className="py-10 text-center text-sm text-muted">Memuat kantong &amp; kategori...</div>
            ) : (
              // Formulir utama diberi id agar dapat di-submit dari tombol di Modal.Footer.
              <form id="tx-modal-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
                {/* Pilihan 3 Jenis Transaksi simetris 3 kolom (ikon atas di mobile sempit agar 1 baris rapi). */}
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
                        key={value}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        // Ganti jenis transaksi saat diklik.
                        onClick={() => handleChangeType(value)}
                        disabled={submitting}
                        className={`flex min-w-0 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1 py-2 text-[11px] font-semibold tracking-[-0.01em] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs md:text-sm ${
                          isActive
                            ? activeClass
                            : 'text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
                        }`}
                      >
                        {/* Ikon tab jenis transaksi. */}
                        <Icon size={14} className="shrink-0" aria-hidden="true" />
                        {/* Nama tab jenis transaksi. */}
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Kotak pesan error umum bila validasi atau penyimpanan gagal. */}
                {errorMessage && (
                  // Banner peringatan dengan role="alert" untuk aksesibilitas pembaca layar.
                  <div
                    className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text"
                    role="alert"
                  >
                    {/* Ikon tanda seru penanda error. */}
                    <AlertCircle size={17} className="mt-0.5 shrink-0" />
                    {/* Teks pesan error. */}
                    <p>{errorMessage}</p>
                  </div>
                )}

                {/* Input Nominal & Tanggal (2 kolom sejajar di layar sm ke atas). */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Kolom input nominal rupiah. */}
                  <div className="space-y-1.5">
                    {/* Label kolom nominal. */}
                    <label htmlFor="tx-amount" className="block text-sm font-medium text-foreground">
                      Nominal
                    </label>
                    {/* Pembungkus relatif untuk menempatkan awalan 'Rp'. */}
                    <div className="relative">
                      {/* Awalan mata uang Rp yang tidak menangkap klik. */}
                      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                        Rp
                      </span>
                      {/* Input teks angka dengan format titik ribuan otomatis. */}
                      <input
                        id="tx-amount"
                        type="text"
                        // Keyboard desimal di perangkat mobile (iOS/Android).
                        inputMode="decimal"
                        value={amountInput}
                        // Format angka ribuan + maks 2 digit desimal dan hapus error saat diketik.
                        onChange={(e) => {
                          setAmountInput(formatThousandInput(e.target.value, amountInput));
                          setFieldErrors((prev) => ({ ...prev, amount: '' }));
                        }}
                        placeholder="0"
                        disabled={submitting}
                        className={`${TX_INPUT_CLASS} tabular-nums pl-11 font-bold ${
                          fieldErrors.amount ? TX_INPUT_ERROR_CLASS : ''
                        }`}
                      />
                    </div>
                    {/* Teks error validasi khusus nominal. */}
                    {fieldErrors.amount && (
                      <p className="text-xs font-medium text-expense-soft-text">
                        {fieldErrors.amount}
                      </p>
                    )}
                  </div>

                  {/* Kolom input tanggal transaksi. */}
                  <div className="space-y-1.5">
                    {/* Label kolom tanggal. */}
                    <label htmlFor="tx-date" className="block text-sm font-medium text-foreground">
                      Tanggal Transaksi
                    </label>
                    {/* Input pemilih tanggal standar browser. */}
                    <input
                      id="tx-date"
                      type="date"
                      value={transactionDate}
                      // Simpan tanggal baru dan bersihkan pesan error tanggal.
                      onChange={(e) => {
                        setTransactionDate(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, date: '' }));
                      }}
                      disabled={submitting}
                      className={`${TX_INPUT_CLASS} ${fieldErrors.date ? TX_INPUT_ERROR_CLASS : ''}`}
                    />
                    {/* Teks error validasi khusus tanggal. */}
                    {fieldErrors.date && (
                      <p className="text-xs font-medium text-expense-soft-text">
                        {fieldErrors.date}
                      </p>
                    )}
                  </div>
                </div>

                {/* Input Nama/Deskripsi Transaksi dengan placeholder contoh sesuai jenis. */}
                <div className="space-y-1.5">
                  {/* Label kolom nama transaksi. */}
                  <label htmlFor="tx-title" className="block text-sm font-medium text-foreground">
                    Nama / Deskripsi Transaksi
                  </label>
                  {/* Input teks deskripsi transaksi. */}
                  <input
                    id="tx-title"
                    type="text"
                    value={title}
                    // Simpan teks judul dan bersihkan pesan error kolom nama transaksi.
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, title: '' }));
                    }}
                    // Tampilkan contoh teks sesuai jenis transaksi yang dipilih.
                    placeholder={
                      type === 'income'
                        ? 'Contoh: Gaji Bulanan, Bonus Proyek'
                        : type === 'expense'
                          ? 'Contoh: Makan Siang, Belanja Bulanan'
                          : 'Contoh: Pindah dana ke Tabungan'
                    }
                    disabled={submitting}
                    className={`${TX_INPUT_CLASS} ${fieldErrors.title ? TX_INPUT_ERROR_CLASS : ''}`}
                  />
                  {/* Teks error validasi khusus judul. */}
                  {fieldErrors.title && (
                    <p className="text-xs font-medium text-expense-soft-text">
                      {fieldErrors.title}
                    </p>
                  )}
                </div>

                {/* Pilihan Kategori (hanya untuk Pemasukan & Pengeluaran, bukan Pindah Saldo). */}
                {type !== 'transfer' && (
                  // Wadah kolom pilihan kategori.
                  <div className="space-y-1.5">
                    {/* Label kolom kategori. */}
                    <label htmlFor="tx-category" className="block text-sm font-medium text-foreground">
                      Kategori
                    </label>
                    {/* Dropdown daftar kategori sesuai jenis transaksi aktif dengan panel membulat. */}
                    <FinSelect
                      id="tx-category"
                      value={categoryId}
                      // Simpan id kategori terpilih dan bersihkan pesan error kategori.
                      onChange={(val) => {
                        // Simpan ID kategori baru ke state.
                        setCategoryId(val);
                        // Hapus error validasi kolom kategori setelah dipilih.
                        setFieldErrors((prev) => ({ ...prev, category: '' }));
                      }}
                      disabled={submitting}
                      hasError={Boolean(fieldErrors.category)}
                      placeholder="Pilih kategori..."
                      // Opsi kategori hasil penyaringan beserta titik warna identitasnya.
                      options={filteredCategories.map((cat) => ({
                        // ID kategori sebagai nilai terpilih.
                        value: cat.id,
                        // Nama kategori dalam Bahasa Indonesia.
                        label: cat.name,
                        // Titik warna kategori agar mudah dibedakan.
                        colorDot: cat.color || '#64748B',
                      }))}
                    />
                    {/* Teks error validasi khusus kategori. */}
                    {fieldErrors.category && (
                      <p className="text-xs font-medium text-expense-soft-text">
                        {fieldErrors.category}
                      </p>
                    )}
                  </div>
                )}

                {/* Pilihan Kantong Asal (dan Kantong Tujuan bila Pindah Saldo). */}
                <div className={`grid grid-cols-1 gap-4 ${type === 'transfer' ? 'sm:grid-cols-2' : ''}`}>
                  {/* Kolom dropdown kantong utama. */}
                  <div className="space-y-1.5">
                    {/* Label berubah mengikuti peran kantong pada jenis transaksi aktif. */}
                    <label htmlFor="tx-pocket" className="block text-sm font-medium text-foreground">
                      {type === 'transfer'
                        ? 'Kantong Asal'
                        : type === 'income'
                          ? 'Kantong Tujuan'
                          : 'Kantong Sumber'}
                    </label>
                    {/* Dropdown daftar seluruh kantong aktif beserta saldo saat ini dengan panel membulat. */}
                    <FinSelect
                      id="tx-pocket"
                      value={pocketId}
                      // Ubah kantong utama dan reset pembagian alokasi.
                      onChange={(val) => {
                        // Memanggil handler perpindahan kantong utama.
                        handleChangePocket(val);
                        // Hapus pesan error validasi kolom kantong.
                        setFieldErrors((prev) => ({ ...prev, pocket: '' }));
                      }}
                      disabled={submitting}
                      hasError={Boolean(fieldErrors.pocket)}
                      placeholder="Pilih kantong..."
                      // Menampilkan nama, titik warna, dan saldo setiap kantong.
                      options={context.pockets.map((p) => ({
                        // ID kantong sebagai nilai terpilih.
                        value: p.id,
                        // Nama kantong.
                        label: p.name,
                        // Informasi saldo kantong saat ini.
                        description: `Saldo: ${formatCurrency(p.current_balance)}`,
                        // Warna identitas kantong.
                        colorDot: p.color || '#142B4A',
                      }))}
                    />
                    {/* Teks error validasi khusus kantong utama. */}
                    {fieldErrors.pocket && (
                      <p className="text-xs font-medium text-expense-soft-text">
                        {fieldErrors.pocket}
                      </p>
                    )}
                  </div>

                  {/* Kolom dropdown kantong tujuan (khusus transaksi pindah saldo). */}
                  {type === 'transfer' && (
                    // Wadah kolom pilihan kantong tujuan.
                    <div className="space-y-1.5">
                      {/* Label kolom kantong tujuan. */}
                      <label htmlFor="tx-to-pocket" className="block text-sm font-medium text-foreground">
                        Kantong Tujuan
                      </label>
                      {/* Dropdown kantong tujuan selain kantong asal dengan panel membulat. */}
                      <FinSelect
                        id="tx-to-pocket"
                        value={toPocketId}
                        // Saat kantong tujuan berubah, reset split tujuan dan hapus error terkait.
                        onChange={(val) => {
                          // Simpan ID kantong tujuan pindah saldo.
                          setToPocketId(val);
                          // Reset baris alokasi tujuan agar sesuai kantong baru.
                          setDestinationSplits([createEmptySplitRow()]);
                          // Hapus error validasi kolom kantong tujuan.
                          setFieldErrors((prev) => ({ ...prev, toPocket: '' }));
                        }}
                        disabled={submitting}
                        hasError={Boolean(fieldErrors.toPocket)}
                        placeholder="Pilih kantong tujuan..."
                        // Izinkan memilih kantong yang sama bila kantong tersebut memakai fitur alokasi.
                        options={context.pockets
                          .filter((p) => p.id !== pocketId || p.has_allocation)
                          // Ubah tiap kantong tersedia menjadi objek opsi FinSelect.
                          .map((p) => ({
                            // ID kantong tujuan.
                            value: p.id,
                            // Nama kantong tujuan.
                            label: p.name,
                            // Informasi saldo + penanda antar alokasi bila sama dengan kantong asal.
                            description:
                              p.id === pocketId
                                ? `Saldo: ${formatCurrency(p.current_balance)} · Antar alokasi (kantong sama)`
                                : `Saldo: ${formatCurrency(p.current_balance)}`,
                            // Warna identitas kantong tujuan.
                            colorDot: p.color || '#142B4A',
                          }))}
                      />
                      {/* Teks error validasi khusus kantong tujuan. */}
                      {fieldErrors.toPocket && (
                        <p className="text-xs font-medium text-expense-soft-text">
                          {fieldErrors.toPocket}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Pembagian Pos Alokasi Sumber (Pengeluaran & Transfer dari kantong ber-alokasi). */}
                {(type === 'expense' || type === 'transfer') && sourcePocket?.has_allocation && (
                  // Editor split sumber dengan pengecekan saldo pos aktif (checkBalance).
                  <SplitAllocationEditor
                    // Judul editor menyertakan nama kantong sumber.
                    title={`Pos Alokasi Sumber (${sourcePocket.name})`}
                    // Data kantong sumber beserta daftar alokasinya.
                    pocket={sourcePocket}
                    // Array baris split sumber saat ini.
                    splits={sourceSplits}
                    // Setter untuk memperbarui array split sumber.
                    onChangeSplits={setSourceSplits}
                    // Total nominal transaksi yang harus terbagi pas.
                    totalAmount={numericAmount}
                    // Aktifkan peringatan saldo pos tidak mencukupi.
                    checkBalance
                    // Pesan error khusus pembagian sumber.
                    errorText={fieldErrors.sourceSplits}
                    // Nonaktifkan editor saat sedang menyimpan.
                    disabled={submitting}
                    // Izinkan sumber pengeluaran/transfer memakai pos Target aktif (saldo Target ikut berubah).
                    allowLockedAllocations
                  />
                )}

                {/* Pembagian Pos Alokasi Tujuan (Pemasukan ke kantong ber-alokasi, mendukung + Buat Alokasi Baru). */}
                {type === 'income' && sourcePocket?.has_allocation && (
                  // Editor split tujuan untuk dana masuk (tanpa batas saldo, boleh buat pos baru).
                  <SplitAllocationEditor
                    // Judul editor menyertakan nama kantong penerima.
                    title={`Pos Alokasi Tujuan (${sourcePocket.name})`}
                    // Data kantong penerima beserta daftar alokasinya.
                    pocket={sourcePocket}
                    // Array baris split tujuan saat ini.
                    splits={destinationSplits}
                    // Setter untuk memperbarui array split tujuan.
                    onChangeSplits={setDestinationSplits}
                    // Total nominal transaksi yang harus terbagi pas.
                    totalAmount={numericAmount}
                    // Pesan error khusus pembagian tujuan.
                    errorText={fieldErrors.destSplits}
                    // Nonaktifkan editor saat sedang menyimpan.
                    disabled={submitting}
                    // Izinkan pemasukan masuk ke alokasi yang terhubung ke Target aktif.
                    allowLockedAllocations
                    // Khusus Pemasukan: izinkan buat pos alokasi baru langsung dari dropdown.
                    allowCreateNew
                  />
                )}

                {/* Pembagian Pos Alokasi Tujuan (Transfer ke kantong ber-alokasi). */}
                {type === 'transfer' && destPocket?.has_allocation && (
                  // Editor split tujuan untuk dana masuk pindah saldo.
                  <SplitAllocationEditor
                    // Judul editor menyertakan nama kantong tujuan.
                    title={`Pos Alokasi Tujuan (${destPocket.name})`}
                    // Data kantong tujuan beserta daftar alokasinya.
                    pocket={destPocket}
                    // Array baris split tujuan saat ini.
                    splits={destinationSplits}
                    // Setter untuk memperbarui array split tujuan.
                    onChangeSplits={setDestinationSplits}
                    // Total nominal transaksi yang harus terbagi pas.
                    totalAmount={numericAmount}
                    // Pesan error khusus pembagian tujuan.
                    errorText={fieldErrors.destSplits}
                    // Nonaktifkan editor saat sedang menyimpan.
                    disabled={submitting}
                    // Izinkan pindah saldo masuk ke alokasi yang terhubung ke Target aktif.
                    allowLockedAllocations
                    // Jika pindah saldo di kantong yang sama, larang memilih ulang pos alokasi asal.
                    excludedAllocationIds={
                      toPocketId === pocketId
                        ? sourceSplits.map((s) => s.allocationId).filter(Boolean)
                        : []
                    }
                  />
                )}

                {/* Catatan Tambahan Opsional. */}
                <div className="space-y-1.5">
                  {/* Label catatan dengan penanda opsional. */}
                  <label htmlFor="tx-notes" className="block text-sm font-medium text-foreground">
                    Catatan <span className="font-normal text-muted">(Opsional)</span>
                  </label>
                  {/* Area teks 2 baris untuk keterangan tambahan transaksi. */}
                  <textarea
                    id="tx-notes"
                    rows={2}
                    value={notes}
                    // Simpan perubahan isi catatan ke state.
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Tambahkan keterangan tambahan bila diperlukan..."
                    disabled={submitting}
                    className={TX_INPUT_CLASS}
                  />
                </div>
              </form>
            )}
          </Modal.Body>

          {/* Bagian kaki modal berisi tombol Batal dan tombol submit utama yang terhubung ke form. */}
          <Modal.Footer>
            {/* Wadah dua tombol sejajar dengan lebar seimbang. */}
            <div className="flex w-full gap-2.5">
              {/* Tombol sekunder untuk membatalkan dan menutup modal. */}
              <Button
                variant="secondary"
                className="flex-1 rounded-xl font-medium"
                // Nonaktifkan agar tidak bisa dibatalkan di tengah proses penyimpanan.
                isDisabled={submitting}
                // Tutup modal saat ditekan.
                onPress={onClose}
              >
                Batal
              </Button>
              {/* Tombol submit yang mengarah ke id="tx-modal-form" di dalam Modal.Body. */}
              <Button
                type="submit"
                // Menghubungkan tombol di footer ke form yang ada di dalam Modal.Body.
                form="tx-modal-form"
                variant="primary"
                className="flex-1 rounded-xl font-semibold"
                // Nonaktifkan selama konteks masih dimuat atau penyimpanan sedang berjalan.
                isDisabled={submitting || loadingContext}
              >
                {/* Label tombol berubah sesuai status loading dan jenis transaksi. */}
                {submitting
                  ? 'Menyimpan...'
                  : type === 'income'
                    ? 'Simpan Pemasukan'
                    : type === 'expense'
                      ? 'Simpan Pengeluaran'
                      : 'Konfirmasi Pindah Saldo'}
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
