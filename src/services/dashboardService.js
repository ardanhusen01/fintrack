// Mengimpor koneksi database Supabase tunggal aplikasi FinTrack.
import { supabase } from '../lib/supabaseClient';

// Daftar opsi filter periode yang tampil di halaman Beranda.
export const PERIOD_OPTIONS = [
  // Menampilkan transaksi hari ini saja.
  { value: 'today', label: 'Hari Ini' },
  // Menampilkan transaksi sejak Senin minggu ini hingga hari ini.
  { value: 'week', label: 'Minggu Ini' },
  // Menampilkan transaksi sepanjang bulan berjalan.
  { value: 'month', label: 'Bulan Ini' },
  // Menampilkan transaksi sepanjang tahun berjalan.
  { value: 'year', label: 'Tahun Ini' },
  // Mengizinkan pengguna memilih tanggal mulai dan selesai sendiri.
  { value: 'custom', label: 'Rentang Kustom' },
];

// Singkatan nama bulan dalam Bahasa Indonesia untuk label sumbu grafik.
const MONTH_SHORT_ID = [
  // Januari (indeks 0).
  'Jan',
  // Februari (indeks 1).
  'Feb',
  // Maret (indeks 2).
  'Mar',
  // April (indeks 3).
  'Apr',
  // Mei (indeks 4).
  'Mei',
  // Juni (indeks 5).
  'Jun',
  // Juli (indeks 6).
  'Jul',
  // Agustus (indeks 7).
  'Agu',
  // September (indeks 8).
  'Sep',
  // Oktober (indeks 9).
  'Okt',
  // November (indeks 10).
  'Nov',
  // Desember (indeks 11).
  'Des',
];

// Mengubah objek Date lokal menjadi teks YYYY-MM-DD tanpa pergeseran zona waktu UTC.
function toLocalIsoDate(date) {
  // Mengambil tahun 4 digit lokal.
  const year = date.getFullYear();
  // Mengambil bulan lokal 1-12 dengan 2 digit (ditambah 0 di depan bila perlu).
  const month = String(date.getMonth() + 1).padStart(2, '0');
  // Mengambil tanggal lokal 1-31 dengan 2 digit (ditambah 0 di depan bila perlu).
  const day = String(date.getDate()).padStart(2, '0');
  // Menggabungkan ke format standar YYYY-MM-DD untuk filter database.
  return `${year}-${month}-${day}`;
}

// Menghitung rentang tanggal awal, akhir, dan label periode aktif di Beranda.
export function getDateRangeForPeriod(period = 'month', customRange = null) {
  // Mengambil tanggal & waktu perangkat saat ini.
  const now = new Date();
  // Normalisasi ke jam 00:00 waktu lokal agar perbandingan tanggal konsisten.
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Jika memilih rentang kustom dan kedua tanggal terisi.
  if (period === 'custom' && customRange?.startDate && customRange?.endDate) {
    // Memastikan tanggal awal selalu lebih kecil atau sama dengan tanggal akhir.
    const startDate =
      customRange.startDate <= customRange.endDate
        ? customRange.startDate
        : customRange.endDate;
    // Menentukan tanggal akhir setelah memastikan urutan tidak terbalik.
    const endDate =
      customRange.startDate <= customRange.endDate
        ? customRange.endDate
        : customRange.startDate;
    // Mengembalikan rentang kustom yang sudah terurut beserta label tampilannya.
    return {
      // Tanggal awal filter transaksi.
      startDate,
      // Tanggal akhir filter transaksi.
      endDate,
      // Label ringkas yang tampil di judul ringkasan periode.
      periodLabel: `${startDate} s.d. ${endDate}`,
    };
  }

  // Jika periode adalah hari ini.
  if (period === 'today') {
    // Mengubah tanggal hari ini ke format YYYY-MM-DD.
    const iso = toLocalIsoDate(today);
    // Mengembalikan rentang satu hari penuh.
    return {
      // Tanggal awal = hari ini.
      startDate: iso,
      // Tanggal akhir = hari ini.
      endDate: iso,
      // Label periode.
      periodLabel: 'Hari Ini',
    };
  }

  // Jika periode adalah minggu ini (dimulai dari hari Senin).
  if (period === 'week') {
    // Menyalin tanggal hari ini agar variabel today tidak ikut berubah.
    const start = new Date(today);
    // getDay() mengembalikan 0 untuk Minggu; konversi agar Senin menjadi awal minggu.
    const dayOfWeek = today.getDay();
    // Menghitung berapa hari harus mundur untuk mencapai hari Senin terdekat.
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    // Menggeser tanggal mulai mundur ke hari Senin.
    start.setDate(today.getDate() - diffToMonday);
    // Mengembalikan rentang dari Senin hingga hari ini.
    return {
      // Tanggal Senin minggu ini.
      startDate: toLocalIsoDate(start),
      // Tanggal hari ini.
      endDate: toLocalIsoDate(today),
      // Label periode.
      periodLabel: 'Minggu Ini',
    };
  }

  // Jika periode adalah tahun ini (1 Jan s.d. 31 Des).
  if (period === 'year') {
    // Tanggal 1 Januari tahun berjalan.
    const start = new Date(today.getFullYear(), 0, 1);
    // Tanggal 31 Desember tahun berjalan.
    const end = new Date(today.getFullYear(), 11, 31);
    // Mengembalikan rentang satu tahun kalender penuh.
    return {
      // Awal tahun dalam format ISO lokal.
      startDate: toLocalIsoDate(start),
      // Akhir tahun dalam format ISO lokal.
      endDate: toLocalIsoDate(end),
      // Label periode menampilkan tahun aktif.
      periodLabel: `Tahun ${today.getFullYear()}`,
    };
  }

  // Default: bulan berjalan (tanggal 1 s.d. akhir bulan ini).
  const start = new Date(today.getFullYear(), today.getMonth(), 1);
  // Hari ke-0 dari bulan berikutnya otomatis menghasilkan tanggal terakhir bulan ini.
  const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  // Mengembalikan rentang satu bulan berjalan.
  return {
    // Tanggal pertama bulan ini.
    startDate: toLocalIsoDate(start),
    // Tanggal terakhir bulan ini.
    endDate: toLocalIsoDate(end),
    // Label periode seperti "Des 2026".
    periodLabel: `${MONTH_SHORT_ID[today.getMonth()]} ${today.getFullYear()}`,
  };
}

// Mengelompokkan transaksi pemasukan & pengeluaran menjadi data batang grafik Recharts.
function buildChartData(transactions, period) {
  // Peta pengelompokan berdasarkan kunci tanggal atau bulan.
  const bucketMap = new Map();

  // Memproses tiap transaksi satu per satu.
  for (const tx of transactions) {
    // Aturan inti FinTrack: transfer internal dikecualikan dari grafik arus kas.
    if (tx.type !== 'income' && tx.type !== 'expense') continue;

    // Memecah string tanggal YYYY-MM-DD menjadi bagian tahun, bulan, dan tanggal.
    const rawDate = String(tx.transaction_date || '');
    const parts = rawDate.split('-');
    // Lewati data jika format tanggal tidak lengkap.
    if (parts.length !== 3) continue;

    // Menghitung indeks bulan (0-11) untuk mencocokkan nama singkat bulan.
    const monthIndex = Number(parts[1]) - 1;
    // Mengambil teks tanggal (DD).
    const day = parts[2];

    // Untuk periode tahunan kelompokkan per bulan; selain itu kelompokkan per tanggal.
    const key = period === 'year' ? `${parts[0]}-${parts[1]}` : rawDate;
    // Membentuk label sumbu X yang mudah dibaca di grafik.
    const label =
      period === 'year'
        ? MONTH_SHORT_ID[monthIndex] || parts[1]
        : `${day} ${MONTH_SHORT_ID[monthIndex] || parts[1]}`;

    // Jika belum ada ember untuk tanggal/bulan tersebut, buat ember baru bernilai 0.
    if (!bucketMap.has(key)) {
      bucketMap.set(key, { key, label, pemasukan: 0, pengeluaran: 0 });
    }

    // Mengambil ember milik tanggal/bulan ini.
    const bucket = bucketMap.get(key);
    // Mengonversi nominal transaksi menjadi angka aman.
    const amount = Number(tx.amount) || 0;
    // Menambahkan nominal ke total pemasukan atau pengeluaran ember tersebut.
    if (tx.type === 'income') {
      // Menambah batang hijau pemasukan.
      bucket.pemasukan += amount;
    } else {
      // Menambah batang merah pengeluaran.
      bucket.pengeluaran += amount;
    }
  }

  // Mengurutkan berdasarkan kunci tanggal secara kronologis lalu membuang field key internal.
  return Array.from(bucketMap.values())
    // Mengurutkan dari tanggal/bulan paling awal ke paling akhir.
    .sort((a, b) => a.key.localeCompare(b.key))
    // Mengembalikan objek ramping yang sesuai ekspektasi Recharts.
    .map(({ label, pemasukan, pengeluaran }) => ({
      // Teks sumbu mendatar.
      label,
      // Nilai batang pemasukan.
      pemasukan,
      // Nilai batang pengeluaran.
      pengeluaran,
    }));
}

// Mengambil seluruh data ringkasan Beranda (saldo kantong, alokasi, arus kas, dan grafik).
export async function fetchDashboardData(userId, period = 'month', customRange = null) {
  // Menghitung rentang tanggal aktif berdasarkan filter pilihan pengguna.
  const { startDate, endDate, periodLabel } = getDateRangeForPeriod(period, customRange);

  // Menjalankan 3 query secara paralel agar halaman Beranda tampil cepat.
  const [pocketsRes, allocsRes, txRes] = await Promise.all([
    // Mengambil seluruh kantong aktif milik pengguna.
    supabase
      // Memilih tabel pockets.
      .from('pockets')
      // Memilih kolom kantong untuk kartu saldo Beranda.
      .select('id, name, description, icon, color, current_balance, has_allocation')
      // Membatasi hanya milik pengguna yang sedang login.
      .eq('user_id', userId)
      // Hanya menghitung kantong yang masih aktif dan tidak di Tempat Sampah.
      .eq('is_active', true)
      .is('deleted_at', null)
      // Mengurutkan sesuai waktu pembuatan kantong.
      .order('created_at', { ascending: true }),
    // Mengambil pos alokasi milik pengguna untuk menghitung ringkasan alokasi keseluruhan.
    supabase
      // Memilih tabel allocations.
      .from('allocations')
      // Hanya mengambil id, pemilik kantong, dan saldonya.
      .select('id, pocket_id, balance')
      // Membatasi hanya milik pengguna ini.
      .eq('user_id', userId)
      .is('deleted_at', null),
    // Mengambil transaksi dalam rentang tanggal periode aktif.
    supabase
      // Memilih tabel transactions.
      .from('transactions')
      // Mengambil kolom penting untuk KPI, transaksi terakhir, dan grafik.
      .select('id, type, amount, title, transaction_date')
      // Membatasi hanya milik pengguna ini.
      .eq('user_id', userId)
      // Transaksi mulai dari tanggal awal periode.
      .is('deleted_at', null)
      .gte('transaction_date', startDate)
      // Transaksi sampai tanggal akhir periode.
      .lte('transaction_date', endDate)
      // Mengurutkan kronologis agar elemen terakhir adalah transaksi paling baru.
      .order('transaction_date', { ascending: true }),
  ]);

  // Melempar error jika query daftar kantong gagal.
  if (pocketsRes.error) throw pocketsRes.error;
  // Melempar error jika query pos alokasi gagal.
  if (allocsRes.error) throw allocsRes.error;
  // Melempar error jika query transaksi periode gagal.
  if (txRes.error) throw txRes.error;

  // Mengelompokkan pos alokasi berdasarkan pocket_id pemiliknya.
  const allocsByPocket = new Map();
  // Memproses tiap pos alokasi yang diterima dari database.
  for (const alloc of allocsRes.data || []) {
    // Jika kantong ini belum memiliki daftar alokasi, inisialisasi array baru.
    if (!allocsByPocket.has(alloc.pocket_id)) {
      allocsByPocket.set(alloc.pocket_id, []);
    }
    // Memasukkan pos alokasi ke daftar milik kantong terkait.
    allocsByPocket.get(alloc.pocket_id).push(alloc);
  }

  // Menempelkan pos alokasi ke setiap kantong aktif.
  const pockets = (pocketsRes.data || []).map((pocket) => ({
    // Menyalin properti asli kantong.
    ...pocket,
    // Menyisipkan array pos alokasi kantong (kosong jika belum ada).
    allocations: allocsByPocket.get(pocket.id) || [],
  }));
  // Menyimpan daftar transaksi hasil query dengan fallback array kosong.
  const transactions = txRes.data || [];

  // Menghitung total saldo seluruh kantong aktif.
  const totalBalance = pockets.reduce(
    (sum, pocket) => sum + (Number(pocket.current_balance) || 0),
    0
  );

  // Menghitung berapa banyak kantong aktif yang memakai mode alokasi.
  const allocatedPocketCount = pockets.filter((p) => p.has_allocation).length;
  // Menjumlahkan seluruh nominal dana yang sedang ditempatkan di pos alokasi.
  const allocatedBalanceTotal = pockets.reduce((sum, pocket) => {
    // Lewati kantong yang menggunakan mode simpel tanpa alokasi.
    if (!pocket.has_allocation) return sum;
    // Tambahkan seluruh saldo pos alokasi milik kantong ini.
    return sum + pocket.allocations.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  }, 0);
  // Menghitung persentase saldo keseluruhan yang sudah dialokasikan (maksimal 100%).
  const allocationCoveragePercent =
    totalBalance > 0 ? Math.min(100, (allocatedBalanceTotal / totalBalance) * 100) : 0;

  // Akumulator total pemasukan periode aktif.
  let totalIncome = 0;
  // Akumulator total pengeluaran periode aktif.
  let totalExpense = 0;
  // Menjumlahkan pemasukan & pengeluaran (transfer internal otomatis dilewati).
  for (const tx of transactions) {
    // Mengubah nominal transaksi menjadi angka aman.
    const amount = Number(tx.amount) || 0;
    // Tambahkan ke pemasukan atau pengeluaran sesuai tipe transaksi.
    if (tx.type === 'income') {
      // Menambah total pemasukan periode.
      totalIncome += amount;
    } else if (tx.type === 'expense') {
      // Menambah total pengeluaran periode.
      totalExpense += amount;
    }
  }

  // Mengambil transaksi paling akhir dalam periode tersebut untuk pratinjau cepat.
  const latestTransaction =
    transactions.length > 0 ? transactions[transactions.length - 1] : null;

  // Mengembalikan seluruh data ringkasan Beranda yang dibutuhkan DashboardPage.
  return {
    // Daftar kantong aktif beserta alokasinya.
    pockets,
    // Total gabungan saldo seluruh kantong aktif.
    totalBalance,
    // Total pemasukan pada periode aktif.
    totalIncome,
    // Total pengeluaran pada periode aktif.
    totalExpense,
    // Arus kas bersih (pemasukan dikurangi pengeluaran).
    netCashflow: totalIncome - totalExpense,
    // Jumlah seluruh transaksi pada periode aktif.
    transactionCount: transactions.length,
    // Transaksi paling baru dalam periode tersebut (atau null jika kosong).
    latestTransaction,
    // Label periode aktif untuk ditampilkan di antarmuka.
    periodLabel,
    // Jumlah kantong yang memakai pos alokasi.
    allocatedPocketCount,
    // Total nominal yang sudah teralokasi.
    allocatedBalanceTotal,
    // Persentase saldo keseluruhan yang teralokasi (0–100%).
    allocationCoveragePercent,
    // Data batang siap pakai untuk grafik Recharts.
    chartData: buildChartData(transactions, period),
  };
}
