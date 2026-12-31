// Mengimpor berbagai ikon dari library lucide-react untuk Kantong, Kategori, dan Target Tabungan.
import {
  Briefcase,
  Car,
  Coins,
  CreditCard,
  Film,
  Flag,
  Gift,
  GraduationCap,
  Heart,
  Home,
  Landmark,
  Laptop,
  MoreHorizontal,
  PiggyBank,
  Plane,
  ReceiptText,
  Shield,
  ShoppingBag,
  Smartphone,
  Stethoscope,
  Utensils,
  Wallet,
  Gem,
} from 'lucide-react';

// Daftar pilihan ikon identitas khusus untuk Kantong.
export const POCKET_ICON_OPTIONS = [
  // Opsi ikon dompet untuk uang harian atau kantong umum.
  { value: 'wallet', label: 'Dompet', Icon: Wallet },
  // Opsi ikon gedung bank untuk rekening tabungan atau payroll.
  { value: 'landmark', label: 'Bank', Icon: Landmark },
  // Opsi ikon celengan untuk kantong tabungan.
  { value: 'piggy-bank', label: 'Tabungan', Icon: PiggyBank },
  // Opsi ikon perisai untuk kantong dana darurat.
  { value: 'shield', label: 'Darurat', Icon: Shield },
  // Opsi ikon kartu untuk dompet digital atau kartu debit.
  { value: 'credit-card', label: 'Kartu', Icon: CreditCard },
  // Opsi ikon koper kerja untuk keuangan usaha atau proyek.
  { value: 'briefcase', label: 'Usaha', Icon: Briefcase },
  // Opsi ikon koin untuk uang tunai.
  { value: 'coins', label: 'Tunai', Icon: Coins },
  // Opsi ikon rumah untuk keperluan rumah tangga.
  { value: 'home', label: 'Rumah', Icon: Home },
];

// Mengembalikan komponen ikon Lucide berdasarkan nama kunci ikon Kantong.
export function getPocketIcon(iconKey) {
  // Mencari entri ikon yang sesuai dengan nilai iconKey dari database.
  const matched = POCKET_ICON_OPTIONS.find((item) => item.value === iconKey);
  // Jika ditemukan gunakan ikonnya; jika tidak gunakan Wallet sebagai bawaan.
  return matched ? matched.Icon : Wallet;
}

// Daftar pilihan ikon identitas untuk Target Tabungan (Goals).
export const GOAL_ICON_OPTIONS = [
  // Ikon bendera sebagai penanda target umum.
  { value: 'flag', label: 'Target', Icon: Flag },
  // Ikon perisai untuk target dana darurat.
  { value: 'shield', label: 'Dana Darurat', Icon: Shield },
  // Ikon ponsel untuk target membeli gawai atau HP.
  { value: 'smartphone', label: 'Gawai', Icon: Smartphone },
  // Ikon laptop untuk kebutuhan kerja atau kuliah.
  { value: 'laptop', label: 'Laptop', Icon: Laptop },
  // Ikon pesawat untuk target liburan atau perjalanan.
  { value: 'plane', label: 'Liburan', Icon: Plane },
  // Ikon mobil untuk target kendaraan.
  { value: 'car', label: 'Kendaraan', Icon: Car },
  // Ikon rumah untuk target DP rumah atau renovasi.
  { value: 'home', label: 'Hunian', Icon: Home },
  // Ikon toga untuk target biaya pendidikan.
  { value: 'graduation-cap', label: 'Pendidikan', Icon: GraduationCap },
  // Ikon permata untuk target investasi atau pernikahan.
  { value: 'gem', label: 'Berharga', Icon: Gem },
  // Ikon hati untuk target kesehatan atau keluarga.
  { value: 'heart', label: 'Keluarga', Icon: Heart },
];

// Mengembalikan komponen ikon Lucide berdasarkan nama kunci ikon Target Tabungan.
export function getGoalIcon(iconKey) {
  // Mencari ikon yang cocok dari daftar GOAL_ICON_OPTIONS.
  const matched = GOAL_ICON_OPTIONS.find((item) => item.value === iconKey);
  // Jika tidak cocok, kembalikan ikon Flag sebagai bawaan.
  return matched ? matched.Icon : Flag;
}

// Pemetaan nama ikon kategori bawaan database Supabase ke komponen lucide-react.
export const CATEGORY_ICON_MAP = {
  // Ikon gaji (pemasukan).
  payments: Coins,
  // Ikon freelance dan proyek (pemasukan).
  work: Briefcase,
  // Ikon bonus dan hadiah (pemasukan).
  redeem: Gift,
  // Ikon pemasukan lainnya.
  add_card: CreditCard,
  // Ikon makanan dan minuman (pengeluaran).
  restaurant: Utensils,
  // Ikon transportasi (pengeluaran).
  directions_car: Car,
  // Ikon belanja (pengeluaran).
  shopping_bag: ShoppingBag,
  // Ikon tagihan dan utilitas (pengeluaran).
  receipt_long: ReceiptText,
  // Ikon hiburan (pengeluaran).
  movie: Film,
  // Ikon kesehatan (pengeluaran).
  medical_services: Stethoscope,
  // Ikon pengeluaran lainnya.
  more_horiz: MoreHorizontal,
};

// Mengembalikan komponen ikon Lucide untuk sebuah kategori transaksi.
export function getCategoryIcon(iconKey) {
  // Mengambil ikon dari peta kategori; gunakan ikon tiga titik bila belum terdaftar.
  return CATEGORY_ICON_MAP[iconKey] || MoreHorizontal;
}

// Palet warna identitas resmi FinTrack untuk Kantong dan Target Tabungan.
export const POCKET_COLOR_OPTIONS = [
  // Warna biru tua khas FinTrack (Signature Navy).
  { value: '#142B4A', label: 'Biru Tua' },
  // Warna biru terang utama.
  { value: '#2563EB', label: 'Biru Utama' },
  // Warna hijau pemasukan / pertumbuhan.
  { value: '#16A36A', label: 'Hijau' },
  // Warna kuning amber sebagai aksen hangat.
  { value: '#F59E0B', label: 'Kuning Amber' },
  // Warna merah lembut untuk penanda penting.
  { value: '#DC5252', label: 'Merah' },
  // Warna abu netral untuk kantong sekunder.
  { value: '#64748B', label: 'Abu Netral' },
];

// Memformat input nominal dengan pemisah ribuan (.) dan desimal koma (,) maks 2 digit.
// Aman untuk keyboard desktop, iOS, & Android (menerima ',' maupun '.' sebagai desimal).
export function formatThousandInput(rawValue, prevValue = '') {
  if (rawValue === null || rawValue === undefined || rawValue === '') return '';

  // Jika input sudah berupa number JS (mis. pre-fill dari database numeric(14,2))
  if (typeof rawValue === 'number') {
    if (!Number.isFinite(rawValue)) return '';
    const rounded = Math.round(rawValue * 100) / 100;
    const [intRaw, fracRaw = ''] = Math.abs(rounded).toString().split('.');
    const intFormatted = intRaw.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return fracRaw ? `${intFormatted},${fracRaw.slice(0, 2)}` : intFormatted;
  }

  const str = String(rawValue);
  const cleaned = str.replace(/[^0-9.,]/g, '');
  if (!cleaned) return '';

  const isDeleting = typeof prevValue === 'string' && prevValue.length > 0 && str.length < prevValue.length;
  let intDigits = '';
  let fracDigits = '';
  let hasDecimal = false;

  if (cleaned.includes(',')) {
    hasDecimal = true;
    const firstComma = cleaned.indexOf(',');
    intDigits = cleaned.slice(0, firstComma).replace(/\D/g, '');
    fracDigits = cleaned.slice(firstComma + 1).replace(/\D/g, '').slice(0, 2);
  } else if (cleaned.endsWith('.')) {
    // User baru menekan tombol '.' di keyboard mobile EN → mulai mode desimal.
    hasDecimal = true;
    intDigits = cleaned.slice(0, -1).replace(/\D/g, '');
  } else if (!isDeleting && /\.\d{1,2}$/.test(cleaned)) {
    // Tempelen / ketikan desimal dengan titik (mis. "12500.5" atau "1.000.25").
    hasDecimal = true;
    const lastDot = cleaned.lastIndexOf('.');
    intDigits = cleaned.slice(0, lastDot).replace(/\D/g, '');
    fracDigits = cleaned.slice(lastDot + 1).replace(/\D/g, '').slice(0, 2);
  } else {
    // Semua titik adalah pemisah ribuan (termasuk saat backspace "10.000" -> "1.000").
    intDigits = cleaned.replace(/\D/g, '');
  }

  if (!intDigits && !hasDecimal) return '';
  const trimmedInt = (intDigits || '0').replace(/^0+(?=\d)/, '');
  const formattedInt = trimmedInt.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return hasDecimal ? `${formattedInt},${fracDigits}` : formattedInt;
}

// Menerjemahkan pesan error database Supabase/PostgreSQL ke Bahasa Indonesia yang mudah dipahami.
export function translatePocketError(error) {
  // Mengambil teks pesan error dari objek Error atau langsung dari string.
  const rawMessage = typeof error === 'string' ? error : error?.message || '';
  // Mengubah pesan menjadi huruf kecil agar pencocokan kata kunci tidak sensitif kapitalisasi.
  const msg = rawMessage.toLowerCase();

  // Pesan bawaan jika objek error tidak memiliki teks sama sekali.
  if (!msg) {
    // Kembalikan pesan umum yang ramah bagi pengguna.
    return 'Terjadi kendala saat menyimpan data. Silakan coba lagi.';
  }

  // Menangani error duplikasi nama kantong untuk pengguna yang sama.
  if (msg.includes('pockets_user_id_name_key')) {
    // Beri tahu pengguna bahwa nama kantong tersebut sudah dipakai.
    return 'Nama kantong sudah digunakan. Silakan gunakan nama lain.';
  }

  // Menangani error duplikasi nama pos alokasi di dalam kantong yang sama.
  if (msg.includes('allocations_pocket_id_name_key')) {
    // Beri tahu pengguna agar nama pos alokasi dibedakan.
    return 'Nama pos alokasi tidak boleh kembar di dalam satu kantong.';
  }

  // Menangani error duplikasi nama target aktif pada satu pos alokasi.
  if (msg.includes('goals_active_allocation_unique')) {
    // Jelaskan bahwa 1 pos alokasi hanya boleh terhubung ke 1 target aktif.
    return 'Pos alokasi tersebut sudah terhubung dengan target tabungan aktif lain.';
  }

  // Menangani constraint database saat target belum memenuhi nominal tetapi dipaksa selesai.
  if (msg.includes('goals_completed_amount_check')) {
    // Beri tahu pengguna bahwa dana terkumpul belum memenuhi nominal target.
    return 'Target tabungan belum dapat diselesaikan karena dana saat ini belum mencapai target nominal.';
  }

  // Menangani pelanggaran relasi Foreign Key (misalnya pos masih dipakai data lain).
  if (error?.code === '23503' || msg.includes('foreign key constraint')) {
    // Berikan pesan ramah tanpa membocorkan nama constraint teknis ke pengguna.
    return 'Data ini masih terhubung dengan catatan atau target tabungan lain sehingga belum dapat dihapus.';
  }

  // Menangani error izin tabel atau sesi yang kedaluwarsa.
  if (msg.includes('permission denied')) {
    // Arahkan pengguna untuk memuat ulang halaman.
    return 'Izin akses data belum aktif atau sesi kedaluwarsa. Silakan muat ulang halaman lalu coba lagi.';
  }

  // Menangani kegagalan jaringan atau server tidak terjangkau.
  if (msg.includes('network') || msg.includes('failed to fetch')) {
    // Ingatkan pengguna memeriksa koneksi internet.
    return 'Koneksi internet bermasalah. Periksa jaringan Anda lalu coba lagi.';
  }

  // Jika pesan berasal dari validasi RPC Bahasa Indonesia kita, rapikan istilah Inggrisnya.
  if (
    msg.includes('tidak boleh kosong') ||
    msg.includes('tidak boleh negatif') ||
    msg.includes('harus sama dengan') ||
    msg.includes('harus lebih besar') ||
    msg.includes('minimal harus ada') ||
    msg.includes('tidak mencukupi') ||
    msg.includes('wajib dipilih') ||
    msg.includes('wajib diisi') ||
    msg.includes('sesi login') ||
    msg.includes('tidak ditemukan') ||
    msg.includes('tidak aktif') ||
    msg.includes('tidak sesuai') ||
    msg.includes('tidak dapat') ||
    msg.includes('tidak boleh') ||
    msg.includes('tidak valid') ||
    msg.includes('terhubung dengan') ||
    msg.includes('terikat pada') ||
    msg.includes('mengunci dana') ||
    msg.includes('sudah terpakai') ||
    msg.includes('sudah dihapus') ||
    msg.includes('sudah ada di') ||
    msg.includes('masih ada di') ||
    msg.includes('harus berbeda') ||
    msg.includes('hanya berlaku') ||
    msg.includes('hanya dapat') ||
    msg.includes('belum memiliki') ||
    msg.includes('belum mencapai') ||
    msg.includes('belum dapat') ||
    msg.includes('menggunakan al') ||
    msg.includes('selesaikan atau batalkan')
  ) {
    // Mengganti istilah Inggris yang tersisa di pesan database menjadi Bahasa Indonesia baku.
    return rawMessage
      .replace(/\bPocket\b/g, 'Kantong')
      .replace(/\bAllocation\b/g, 'Alokasi')
      .replace(/\bGoal\b/g, 'Target Tabungan');
  }

  // Pesan cadangan bila error belum termasuk kategori di atas.
  return 'Terjadi kendala saat menyimpan data. Silakan periksa kembali isian Anda.';
}
