import {
  Briefcase,
  Coins,
  CreditCard,
  Home,
  Landmark,
  PiggyBank,
  Shield,
  Wallet,
} from 'lucide-react';

/**
 * Daftar pilihan ikon identitas untuk Kantong.
 */
export const POCKET_ICON_OPTIONS = [
  { value: 'wallet', label: 'Dompet', Icon: Wallet },
  { value: 'landmark', label: 'Bank', Icon: Landmark },
  { value: 'piggy-bank', label: 'Tabungan', Icon: PiggyBank },
  { value: 'shield', label: 'Darurat', Icon: Shield },
  { value: 'credit-card', label: 'Kartu', Icon: CreditCard },
  { value: 'briefcase', label: 'Usaha', Icon: Briefcase },
  { value: 'coins', label: 'Tunai', Icon: Coins },
  { value: 'home', label: 'Rumah', Icon: Home },
];

/**
 * Mengembalikan komponen ikon Lucide berdasarkan kunci ikon Kantong.
 */
export function getPocketIcon(iconKey) {
  const matched = POCKET_ICON_OPTIONS.find((item) => item.value === iconKey);
  return matched ? matched.Icon : Wallet;
}

/**
 * Palet warna identitas untuk Kantong sesuai sistem warna FinTrack.
 */
export const POCKET_COLOR_OPTIONS = [
  { value: '#142B4A', label: 'Biru Tua' },
  { value: '#2563EB', label: 'Biru Utama' },
  { value: '#16A36A', label: 'Hijau' },
  { value: '#F59E0B', label: 'Kuning Amber' },
  { value: '#DC5252', label: 'Merah' },
  { value: '#64748B', label: 'Abu Netral' },
];

/**
 * Memformat input angka mentah menjadi format ribuan Indonesia (contoh: 15000000 -> 15.000.000).
 */
export function formatThousandInput(rawValue) {
  const digitsOnly = String(rawValue ?? '').replace(/\D/g, '');
  if (!digitsOnly) return '';

  const trimmedLeadingZeros = digitsOnly.replace(/^0+(?=\d)/, '');
  return trimmedLeadingZeros.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Menerjemahkan error database Kantong dan Alokasi ke pesan Bahasa Indonesia yang ramah.
 */
export function translatePocketError(error) {
  const rawMessage = typeof error === 'string' ? error : error?.message || '';
  const msg = rawMessage.toLowerCase();

  if (!msg) {
    return 'Terjadi kendala saat menyimpan data kantong. Silakan coba lagi.';
  }

  if (msg.includes('pockets_user_id_name_key')) {
    return 'Nama kantong sudah digunakan. Silakan gunakan nama lain.';
  }

  if (msg.includes('allocations_pocket_id_name_key')) {
    return 'Nama pos alokasi tidak boleh kembar di dalam satu kantong.';
  }

  if (msg.includes('permission denied')) {
    return 'Izin akses data belum aktif atau sesi kedaluwarsa. Silakan muat ulang halaman lalu coba lagi.';
  }

  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return 'Koneksi internet bermasalah. Periksa jaringan Anda lalu coba lagi.';
  }

  if (
    msg.includes('tidak boleh kosong') ||
    msg.includes('tidak boleh negatif') ||
    msg.includes('harus sama dengan') ||
    msg.includes('minimal harus ada') ||
    msg.includes('sesi login') ||
    msg.includes('tidak ditemukan') ||
    msg.includes('terhubung dengan') ||
    msg.includes('terikat pada')
  ) {
    return rawMessage
      .replace(/\bPocket\b/g, 'Kantong')
      .replace(/\bAllocation\b/g, 'Alokasi')
      .replace(/\bGoal\b/g, 'Target Tabungan');
  }

  return 'Terjadi kendala saat menyimpan data. Silakan periksa kembali isian Anda.';
}
