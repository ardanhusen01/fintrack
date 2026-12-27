/**
 * Kumpulan helper pemformatan angka, mata uang, tanggal, dan persentase FinTrack.
 */

// Daftar singkatan nama bulan dalam Bahasa Indonesia (indeks 0 = Januari, 11 = Desember)
const MONTH_ABBR_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

// Mengubah nilai input apa pun menjadi angka yang valid (finite), atau 0 jika tidak valid
function toFiniteNumber(value) {
  // Jika nilai sudah bertipe angka, kembalikan nilainya bila bukan NaN/Infinity
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  // Mengonversi nilai selain angka (misalnya string) menjadi Number
  const parsed = Number(value);
  // Mengembalikan hasil konversi bila valid, atau 0 sebagai nilai aman
  return Number.isFinite(parsed) ? parsed : 0;
}

// Mengubah berbagai format input tanggal menjadi objek Date yang aman tanpa error
function parseDateSafe(dateInput) {
  // Jika input kosong/null/undefined, kembalikan null
  if (!dateInput) return null;

  // Jika input sudah berupa objek Date, pastikan tanggalnya valid
  if (dateInput instanceof Date) {
    return Number.isNaN(dateInput.getTime()) ? null : dateInput;
  }

  // Jika input berupa teks (string), coba cocokkan format tanggal ISO terlebih dahulu
  if (typeof dateInput === 'string') {
    // Menghapus spasi berlebih di awal dan akhir teks
    const trimmed = dateInput.trim();
    // Mengecek pola tanggal YYYY-MM-DD (tanpa jam) agar tidak bergeser zona waktu
    const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (isoDateOnly) {
      // Mengambil tahun sebagai angka
      const year = Number(isoDateOnly[1]);
      // Mengambil bulan dan dikurangi 1 karena indeks bulan di JavaScript dimulai dari 0
      const month = Number(isoDateOnly[2]) - 1;
      // Mengambil tanggal hari sebagai angka
      const day = Number(isoDateOnly[3]);
      // Membuat objek Date lokal sesuai tanggal yang diberikan
      const localDate = new Date(year, month, day);
      // Mengembalikan null jika hasil tanggal tidak valid
      return Number.isNaN(localDate.getTime()) ? null : localDate;
    }

    // Jika format string lain (misalnya menyertakan jam), biarkan Date mem-parsing
    const parsed = new Date(trimmed);
    // Mengembalikan hasil Date bila valid, atau null bila tidak valid
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // Untuk tipe input lain (misalnya timestamp angka), buat objek Date langsung
  const fallback = new Date(dateInput);
  // Mengembalikan null bila tidak valid
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

// Mengubah nilai angka/nominal ke satuan sen (integer) agar bebas bug floating-point (mis. 0.1 + 0.2).
export function toCents(value) {
  return Math.round(toFiniteNumber(value) * 100);
}

// Membulatkan angka nominal secara aman ke maksimal 2 digit di belakang koma.
export function roundCurrency(value) {
  return Math.round(toFiniteNumber(value) * 100) / 100;
}

// Menjumlahkan array nominal secara akurat dalam satuan sen untuk menghindari selisih 0.0000000001.
export function sumCurrencies(values) {
  let cents = 0;
  for (const val of values || []) {
    cents += toCents(val);
  }
  return cents / 100;
}

/**
 * Memformat nominal ke format mata uang (default IDR).
 * Angka bulat tampil ringkas (Rp 10.000), sedangkan angka desimal tampil 2 digit (Rp 10.000,50).
 */
export function formatCurrency(amount, currency = 'IDR') {
  // Bulatkan aman ke 2 desimal agar tidak muncul noise floating-point seperti ,00000001.
  const rounded = roundCurrency(amount);
  const hasFraction = Math.abs(toCents(rounded) % 100) > 0;
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency,
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rounded);

  // Mengganti spasi khusus non-breaking space (\u00A0) menjadi spasi biasa.
  return formatted.replace(/\u00A0/g, ' ');
}

/**
 * Memformat nominal dengan tanda +/- sesuai tipe transaksi ('income', 'expense', 'transfer').
 */
export function formatSignedCurrency(amount, type, currency = 'IDR') {
  // Mengambil nilai mutlak (positif) agar tanda +/- tidak ganda
  const absValue = Math.abs(toFiniteNumber(amount));
  // Memformat nilai positif tersebut ke bentuk mata uang
  const formatted = formatCurrency(absValue, currency);

  // Menambahkan tanda "+" untuk transaksi pemasukan
  if (type === 'income') return `+${formatted}`;
  // Menambahkan tanda "-" untuk transaksi pengeluaran
  if (type === 'expense') return `-${formatted}`;
  // Untuk tipe lain (misalnya transfer), kembalikan tanpa tanda
  return formatted;
}

/**
 * Memformat nominal menjadi bentuk ringkas untuk label grafik (mis. Rp12,5 jt, Rp500 rb).
 */
export function formatCompactCurrency(amount) {
  // Memastikan nominal berupa angka valid
  const num = toFiniteNumber(amount);
  // Menyimpan tanda minus jika angka bernilai negatif
  const sign = num < 0 ? '-' : '';
  // Mengambil nilai positif untuk dibandingkan dengan ambang miliar/juta/ribu
  const abs = Math.abs(num);

  // Fungsi kecil untuk membulatkan angka hingga 1 angka di belakang koma memakai format koma Indonesia
  const formatShortNumber = (val) => {
    // Membulatkan ke 1 angka desimal terdekat
    const rounded = Math.round(val * 10) / 10;
    // Jika bulat tidak perlu menampilkan ",0", jika desimal ganti titik menjadi koma
    return Number.isInteger(rounded)
      ? String(rounded)
      : rounded.toFixed(1).replace('.', ',');
  };

  // Jika nominal mencapai 1 miliar atau lebih, tampilkan dalam satuan "M"
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${formatShortNumber(abs / 1_000_000_000)} M`;
  }
  // Jika nominal mencapai 1 juta atau lebih, tampilkan dalam satuan "jt"
  if (abs >= 1_000_000) {
    return `${sign}Rp${formatShortNumber(abs / 1_000_000)} jt`;
  }
  // Jika nominal mencapai 1 ribu atau lebih, tampilkan dalam satuan "rb"
  if (abs >= 1_000) {
    return `${sign}Rp${formatShortNumber(abs / 1_000)} rb`;
  }
  // Jika di bawah seribu, tampilkan format mata uang penuh
  return `${sign}${formatCurrency(abs)}`;
}

/**
 * Mengubah teks input rupiah (mis. "Rp 1.500.000" atau "1.500.000,50") menjadi angka bersih.
 */
export function parseCurrencyInput(value) {
  // Jika input sudah berupa angka, bulatkan aman ke 2 digit desimal.
  if (typeof value === 'number') {
    return Number.isFinite(value) ? roundCurrency(value) : 0;
  }
  // Jika input bukan teks, kembalikan 0
  if (typeof value !== 'string') return 0;

  // Membuang semua karakter selain angka, titik, koma, dan tanda minus
  const cleaned = value.replace(/[^0-9.,-]/g, '').trim();
  // Jika hasilnya kosong, kembalikan 0
  if (!cleaned) return 0;

  // Menyiapkan variabel string angka yang siap dikonversi ke Number JavaScript
  let normalized = cleaned;
  // Jika teks mengandung koma (format desimal Indonesia), hapus titik ribuan dan ubah koma jadi titik
  if (cleaned.includes(',')) {
    const [intPart, ...fracParts] = cleaned.split(',');
    const frac = fracParts.join('').slice(0, 2);
    normalized = `${intPart.replace(/\./g, '')}${frac ? `.${frac}` : ''}`;
  } else {
    // Menghitung berapa banyak tanda titik di dalam teks
    const dotMatches = cleaned.match(/\./g) || [];
    // Jika titik lebih dari satu atau diikuti tepat 3 angka di akhir, anggap titik sebagai pemisah ribuan lalu hapus
    if (dotMatches.length > 1 || /\.\d{3}$/.test(cleaned)) {
      normalized = cleaned.replace(/\./g, '');
    } else if (/\.\d{1,2}$/.test(cleaned)) {
      normalized = cleaned;
    } else if (cleaned.endsWith('.')) {
      normalized = cleaned.slice(0, -1);
    }
  }

  // Mengubah teks yang sudah dinormalisasi menjadi angka & bulatkan ke 2 desimal
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? roundCurrency(parsed) : 0;
}

/**
 * Memformat tanggal sesuai preferensi format FinTrack ('DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'medium').
 */
export function formatDate(dateInput, format = 'DD/MM/YYYY') {
  // Mengubah input tanggal menjadi objek Date yang aman
  const date = parseDateSafe(dateInput);
  // Jika tanggal tidak valid atau kosong, tampilkan tanda strip "-"
  if (!date) return '-';

  // Mengambil tanggal hari dengan 2 digit (mis. "05")
  const day = String(date.getDate()).padStart(2, '0');
  // Mengambil nomor bulan (ditambah 1 karena indeks mulai dari 0) dengan 2 digit
  const month = String(date.getMonth() + 1).padStart(2, '0');
  // Mengambil tahun 4 digit
  const year = String(date.getFullYear());

  // Jika format pilihan adalah bulan/hari/tahun (ala AS)
  if (format === 'MM/DD/YYYY') return `${month}/${day}/${year}`;
  // Jika format pilihan adalah standar ISO tahun-bulan-hari
  if (format === 'YYYY-MM-DD') return `${year}-${month}-${day}`;
  // Jika format pilihan adalah medium (mis. "05 Jan 2026")
  if (format === 'medium') {
    return `${day} ${MONTH_ABBR_ID[date.getMonth()]} ${year}`;
  }
  // Format default: hari/bulan/tahun (ala Indonesia)
  return `${day}/${month}/${year}`;
}

/**
 * Memformat angka persentase memakai koma desimal ala Indonesia (mis. 61,7%).
 */
export function formatPercentage(value, digits = 1) {
  // Memastikan nilai persentase berupa angka valid
  const num = toFiniteNumber(value);
  // Memformat angka dengan aturan desimal Indonesia
  const formatted = new Intl.NumberFormat('id-ID', {
    // Jika angka bulat jangan tampilkan desimal, jika tidak tampilkan sesuai jumlah digits
    minimumFractionDigits: Number.isInteger(num) ? 0 : digits,
    // Membatasi maksimal angka di belakang koma
    maximumFractionDigits: digits,
  }).format(num);

  // Menambahkan simbol "%" di belakang angka yang sudah diformat
  return `${formatted}%`;
}
