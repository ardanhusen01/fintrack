/**
 * Kumpulan helper pemformatan angka, mata uang, tanggal, dan persentase FinTrack.
 */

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

function toFiniteNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseDateSafe(dateInput) {
  if (!dateInput) return null;

  if (dateInput instanceof Date) {
    return Number.isNaN(dateInput.getTime()) ? null : dateInput;
  }

  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (isoDateOnly) {
      const year = Number(isoDateOnly[1]);
      const month = Number(isoDateOnly[2]) - 1;
      const day = Number(isoDateOnly[3]);
      const localDate = new Date(year, month, day);
      return Number.isNaN(localDate.getTime()) ? null : localDate;
    }

    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const fallback = new Date(dateInput);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Memformat nominal ke format mata uang (default IDR, mis. Rp 1.250.000).
 */
export function formatCurrency(amount, currency = 'IDR') {
  const num = toFiniteNumber(amount);
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: currency === 'IDR' ? 0 : 2,
  }).format(num);

  return formatted.replace(/\u00A0/g, ' ');
}

/**
 * Memformat nominal dengan tanda +/- sesuai tipe transaksi ('income', 'expense', 'transfer').
 */
export function formatSignedCurrency(amount, type, currency = 'IDR') {
  const absValue = Math.abs(toFiniteNumber(amount));
  const formatted = formatCurrency(absValue, currency);

  if (type === 'income') return `+${formatted}`;
  if (type === 'expense') return `-${formatted}`;
  return formatted;
}

/**
 * Memformat nominal menjadi bentuk ringkas untuk label grafik (mis. Rp12,5 jt, Rp500 rb).
 */
export function formatCompactCurrency(amount) {
  const num = toFiniteNumber(amount);
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);

  const formatShortNumber = (val) => {
    const rounded = Math.round(val * 10) / 10;
    return Number.isInteger(rounded)
      ? String(rounded)
      : rounded.toFixed(1).replace('.', ',');
  };

  if (abs >= 1_000_000_000) {
    return `${sign}Rp${formatShortNumber(abs / 1_000_000_000)} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${formatShortNumber(abs / 1_000_000)} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${formatShortNumber(abs / 1_000)} rb`;
  }
  return `${sign}${formatCurrency(abs)}`;
}

/**
 * Mengubah teks input rupiah (mis. "Rp 1.500.000" atau "1.500.000,50") menjadi angka bersih.
 */
export function parseCurrencyInput(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value !== 'string') return 0;

  const cleaned = value.replace(/[^0-9.,-]/g, '').trim();
  if (!cleaned) return 0;

  let normalized = cleaned;
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else {
    const dotMatches = cleaned.match(/\./g) || [];
    if (dotMatches.length > 1 || /\.\d{3}$/.test(cleaned)) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Memformat tanggal sesuai preferensi format FinTrack ('DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'medium').
 */
export function formatDate(dateInput, format = 'DD/MM/YYYY') {
  const date = parseDateSafe(dateInput);
  if (!date) return '-';

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear());

  if (format === 'MM/DD/YYYY') return `${month}/${day}/${year}`;
  if (format === 'YYYY-MM-DD') return `${year}-${month}-${day}`;
  if (format === 'medium') {
    return `${day} ${MONTH_ABBR_ID[date.getMonth()]} ${year}`;
  }
  return `${day}/${month}/${year}`;
}

/**
 * Memformat angka persentase memakai koma desimal ala Indonesia (mis. 61,7%).
 */
export function formatPercentage(value, digits = 1) {
  const num = toFiniteNumber(value);
  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : digits,
    maximumFractionDigits: digits,
  }).format(num);

  return `${formatted}%`;
}
