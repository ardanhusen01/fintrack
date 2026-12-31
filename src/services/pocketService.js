// Mengimpor koneksi database Supabase tunggal aplikasi FinTrack.
import { supabase } from '../lib/supabaseClient';

// Mengambil seluruh kantong milik user beserta pos alokasi dan target tabungan aktif terkait.
export async function fetchPocketsWithAllocations(userId) {
  // Menjalankan tiga query secara paralel agar proses memuat data lebih cepat.
  const [pocketsRes, allocationsRes, goalsRes] = await Promise.all([
    // Mengambil semua kantong (aktif maupun nonaktif) diurutkan dari yang paling awal dibuat.
    supabase
      // Memilih tabel pockets.
      .from('pockets')
      // Memilih kolom kantong yang diperlukan antarmuka.
      .select('id, name, description, icon, color, opening_balance, current_balance, has_allocation, is_active, created_at')
      // Membatasi hasil hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId)
      .is('deleted_at', null)
      // Mengurutkan kantong berdasarkan waktu pembuatan.
      .order('created_at', { ascending: true }),
    // Mengambil semua pos alokasi milik pengguna.
    supabase
      // Memilih tabel allocations.
      .from('allocations')
      // Memilih kolom pos alokasi (tanpa ikon/warna sesuai aturan desain).
      .select('id, pocket_id, name, balance, description, created_at')
      // Membatasi hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId)
      .is('deleted_at', null)
      // Mengurutkan pos alokasi berdasarkan waktu pembuatan.
      .order('created_at', { ascending: true }),
    // Mengambil target tabungan yang masih aktif untuk menandai alokasi yang terkunci.
    supabase
      // Memilih tabel goals.
      .from('goals')
      // Memilih kolom inti target untuk pemetaan ke pos alokasi.
      .select('id, name, pocket_id, allocation_id, current_amount, target_amount, status')
      // Membatasi hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId)
      // Hanya mengambil target yang masih berjalan (aktif).
      .eq('status', 'active')
      .is('deleted_at', null),
  ]);

  // Melempar error jika gagal membaca daftar kantong.
  if (pocketsRes.error) throw pocketsRes.error;
  // Melempar error jika gagal membaca daftar pos alokasi.
  if (allocationsRes.error) throw allocationsRes.error;
  // Melempar error jika gagal membaca daftar target aktif.
  if (goalsRes.error) throw goalsRes.error;

  // Membuat peta cepat dari id pos alokasi menuju target tabungan aktif yang menguncinya.
  const activeGoalByAlloc = new Map();
  // Mengisi peta target aktif untuk setiap baris goal yang memakai wadah alokasi.
  for (const goal of goalsRes.data || []) {
    // Hanya petakan bila target memang terhubung ke pos alokasi (bukan null).
    if (goal.allocation_id) {
      // Menyimpan objek goal berdasarkan kunci allocation_id.
      activeGoalByAlloc.set(goal.allocation_id, goal);
    }
  }

  // Menghitung jumlah seluruh target aktif per kantong (termasuk target tanpa pos alokasi).
  const activeGoalCountByPocket = new Map();
  // Memproses tiap target tabungan aktif untuk menghitung beban per kantong.
  for (const goal of goalsRes.data || []) {
    // Menambah hitungan target aktif milik kantong ini.
    activeGoalCountByPocket.set(
      goal.pocket_id,
      (activeGoalCountByPocket.get(goal.pocket_id) || 0) + 1
    );
  }

  // Mengelompokkan seluruh pos alokasi berdasarkan pocket_id pemiliknya.
  const allocsByPocket = new Map();
  // Memproses satu per satu pos alokasi.
  for (const alloc of allocationsRes.data || []) {
    // Jika kantong ini belum punya array di dalam peta, buat array baru.
    if (!allocsByPocket.has(alloc.pocket_id)) {
      // Inisialisasi daftar pos alokasi kosong untuk kantong tersebut.
      allocsByPocket.set(alloc.pocket_id, []);
    }
    // Menambahkan informasi activeGoal ke tiap pos alokasi agar UI mudah menandainya.
    allocsByPocket.get(alloc.pocket_id).push({
      // Menyalin semua properti asli pos alokasi.
      ...alloc,
      // Menyisipkan data target aktif yang terikat (atau null jika bebas).
      activeGoal: activeGoalByAlloc.get(alloc.id) || null,
    });
  }

  // Menggabungkan daftar pos alokasi ke dalam masing-masing objek kantong.
  return (pocketsRes.data || []).map((pocket) => {
    // Mengambil array pos alokasi milik kantong ini (kosong jika belum ada).
    const allocations = allocsByPocket.get(pocket.id) || [];
    // Menghitung total nominal seluruh pos alokasi di dalam kantong.
    const allocatedTotal = allocations.reduce((sum, item) => sum + (Number(item.balance) || 0), 0);
    // Menghitung jumlah target tabungan aktif yang berada di dalam kantong ini (dengan/tanpa alokasi).
    const activeGoalCount = activeGoalCountByPocket.get(pocket.id) || 0;
    // Mengembalikan objek kantong lengkap siap ditampilkan di halaman daftar.
    return {
      // Menyalin seluruh kolom asli kantong.
      ...pocket,
      // Menambahkan daftar pos alokasi milik kantong.
      allocations,
      // Menambahkan total nominal teralokasi.
      allocatedTotal,
      // Menambahkan jumlah target aktif yang terikat.
      activeGoalCount,
    };
  });
}

// Mengambil rincian lengkap 1 kantong beserta pos alokasi, statistik arus kas, dan riwayat transaksi terkait.
export async function fetchPocketDetail(userId, pocketId) {
  // Mengambil data kantong, alokasi, target aktif, kategori, dan transaksi secara paralel.
  const [pocketRes, allocRes, goalsRes, categoriesRes, txRes, allPocketsRes] = await Promise.all([
    // Mengambil satu baris kantong yang sesuai id dan pemiliknya.
    supabase
      // Memilih tabel pockets.
      .from('pockets')
      // Memilih seluruh kolom kantong.
      .select('id, name, description, icon, color, opening_balance, current_balance, has_allocation, is_active, created_at')
      // Memfilter berdasarkan id kantong yang diminta.
      .eq('id', pocketId)
      // Memastikan hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId)
      .is('deleted_at', null)
      // Mengembalikan null bila kantong tidak ditemukan.
      .maybeSingle(),
    // Mengambil pos alokasi di dalam kantong tersebut.
    supabase
      // Memilih tabel allocations.
      .from('allocations')
      // Memilih kolom pos alokasi.
      .select('id, pocket_id, name, balance, description, created_at')
      // Memfilter berdasarkan kantong ini.
      .eq('pocket_id', pocketId)
      // Memastikan hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId)
      .is('deleted_at', null)
      // Mengurutkan dari pos alokasi yang paling dulu dibuat.
      .order('created_at', { ascending: true }),
    // Mengambil target tabungan aktif di kantong ini.
    supabase
      // Memilih tabel goals.
      .from('goals')
      // Memilih kolom penting target tabungan.
      .select('id, name, allocation_id, current_amount, target_amount, status')
      // Memfilter berdasarkan kantong ini.
      .eq('pocket_id', pocketId)
      // Memastikan hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId)
      // Hanya target yang masih aktif.
      .eq('status', 'active')
      .is('deleted_at', null),
    // Mengambil daftar kategori untuk melengkapi ikon dan nama di riwayat transaksi.
    supabase
      // Memilih tabel categories.
      .from('categories')
      // Memilih kolom identitas kategori.
      .select('id, name, icon, color, type')
      // Memastikan hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId),
    // Mengambil transaksi di mana kantong ini menjadi sumber maupun tujuan transfer.
    supabase
      // Memilih tabel transactions.
      .from('transactions')
      // Memilih seluruh kolom utama transaksi.
      .select('id, type, amount, title, transaction_date, category_id, pocket_id, to_pocket_id, notes, created_at')
      // Memastikan hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId)
      // Memfilter transaksi keluar/masuk pada kantong ini atau transfer masuk ke kantong ini.
      .is('deleted_at', null)
      .or(`pocket_id.eq.${pocketId},to_pocket_id.eq.${pocketId}`)
      // Mengurutkan dari tanggal terbaru.
      .order('transaction_date', { ascending: false })
      // Mengurutkan transaksi di hari yang sama dari yang terbaru dicatat.
      .order('created_at', { ascending: false }),
    // Mengambil nama seluruh kantong agar transaksi transfer bisa menampilkan asal/tujuan.
    supabase
      // Memilih tabel pockets.
      .from('pockets')
      // Hanya perlu id dan nama kantong.
      .select('id, name')
      // Memastikan hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId),
  ]);

  // Melempar error jika query utama gagal.
  if (pocketRes.error) throw pocketRes.error;
  // Jika kantong tidak ditemukan, kembalikan null agar halaman dapat kembali ke daftar.
  if (!pocketRes.data) return null;
  // Melempar error bila query pendukung gagal.
  if (allocRes.error) throw allocRes.error;
  if (goalsRes.error) throw goalsRes.error;
  if (categoriesRes.error) throw categoriesRes.error;
  if (txRes.error) throw txRes.error;
  if (allPocketsRes.error) throw allPocketsRes.error;

  // Membuat peta kategori untuk lookup cepat berdasarkan category_id.
  const categoryMap = new Map((categoriesRes.data || []).map((c) => [c.id, c]));
  // Membuat peta nama kantong untuk lookup cepat berdasarkan id.
  const pocketNameMap = new Map((allPocketsRes.data || []).map((p) => [p.id, p.name]));
  // Membuat peta target tabungan aktif berdasarkan allocation_id (abaikan goal tanpa alokasi).
  const activeGoalByAlloc = new Map(
    (goalsRes.data || []).filter((g) => Boolean(g.allocation_id)).map((g) => [g.allocation_id, g])
  );

  // Melengkapi setiap pos alokasi dengan info target aktif yang menguncinya (jika ada).
  const allocations = (allocRes.data || []).map((alloc) => ({
    // Menyalin seluruh data asli pos alokasi.
    ...alloc,
    // Menyisipkan data target aktif yang mengikat pos ini.
    activeGoal: activeGoalByAlloc.get(alloc.id) || null,
  }));

  // Inisialisasi akumulator statistik arus kas khusus kantong ini.
  let totalIncome = 0;
  let totalExpense = 0;
  let totalTransferIn = 0;
  let totalTransferOut = 0;

  // Ambil rute alokasi khusus transaksi pindah saldo antar alokasi dalam kantong yang sama.
  const samePocketTxIds = (txRes.data || [])
    .filter((tx) => tx.type === 'transfer' && tx.pocket_id === tx.to_pocket_id)
    .map((tx) => tx.id);

  const samePocketRouteMap = new Map();
  if (samePocketTxIds.length > 0) {
    const { data: splitRows } = await supabase
      .from('transaction_allocation_splits')
      .select('transaction_id, direction, allocation_name')
      .eq('user_id', userId)
      .in('transaction_id', samePocketTxIds);

    const grouped = new Map();
    for (const row of splitRows || []) {
      const entry = grouped.get(row.transaction_id) || { src: [], dst: [] };
      const label = row.allocation_name || 'Alokasi';
      if (row.direction === 'source') entry.src.push(label);
      else entry.dst.push(label);
      grouped.set(row.transaction_id, entry);
    }
    for (const [txId, entry] of grouped.entries()) {
      if (entry.src.length > 0 || entry.dst.length > 0) {
        samePocketRouteMap.set(txId, `${entry.src.join(', ') || '-'} → ${entry.dst.join(', ') || '-'}`);
      }
    }
  }

  // Melengkapi tiap baris transaksi sambil menjumlahkan statistik kantong.
  const transactions = (txRes.data || []).map((tx) => {
    // Mengonversi nominal dari string numeric database menjadi angka JavaScript.
    const amount = Number(tx.amount) || 0;
    const isSamePocketTransfer = tx.type === 'transfer' && tx.pocket_id === tx.to_pocket_id;
    // Jika pemasukan, tambahkan ke total pemasukan kantong.
    if (tx.type === 'income') {
      totalIncome += amount;
    // Jika pengeluaran, tambahkan ke total pengeluaran kantong.
    } else if (tx.type === 'expense') {
      totalExpense += amount;
    // Jika transfer antar kantong berbeda, bedakan penerima atau pengirim (sesama kantong tidak mengubah total saldo kantong).
    } else if (tx.type === 'transfer' && !isSamePocketTransfer) {
      if (tx.to_pocket_id === pocketId) {
        totalTransferIn += amount;
      } else if (tx.pocket_id === pocketId) {
        totalTransferOut += amount;
      }
    }

    // Mengembalikan objek transaksi yang sudah diperkaya nama kategori & nama kantong.
    return {
      // Menyalin semua properti transaksi.
      ...tx,
      // Penanda transfer antar alokasi dalam kantong yang sama.
      isSamePocketTransfer,
      // Rute nama alokasi (mis. "Gaji → Tabungan") bila transfer sesama kantong.
      allocationRoute: samePocketRouteMap.get(tx.id) || null,
      // Menyertakan objek kategori jika bukan transfer.
      category: tx.category_id ? categoryMap.get(tx.category_id) || null : null,
      // Menyertakan nama kantong asal.
      pocketName: pocketNameMap.get(tx.pocket_id) || '-',
      // Menyertakan nama kantong tujuan jika transaksi transfer.
      toPocketName: tx.to_pocket_id ? pocketNameMap.get(tx.to_pocket_id) || '-' : null,
    };
  });

  // Menghitung total dana yang sudah masuk ke pos alokasi kantong ini.
  const allocatedTotal = allocations.reduce((sum, item) => sum + (Number(item.balance) || 0), 0);

  // Mengembalikan objek detail kantong lengkap untuk halaman rincian.
  return {
    // Data utama kantong.
    pocket: pocketRes.data,
    // Daftar pos alokasi beserta status ikatan target aktif.
    allocations,
    // Total saldo yang terbagi di pos alokasi.
    allocatedTotal,
    // Daftar riwayat transaksi terkait kantong ini.
    transactions,
    // Statistik 4 kolom khusus untuk halaman rincian kantong.
    stats: {
      totalIncome,
      totalExpense,
      totalTransferIn,
      totalTransferOut,
    },
  };
}

// Membuat kantong baru ke tabel public.pockets.
export async function createPocket(userId, payload) {
  // Mengirim perintah INSERT ke Supabase; has_allocation mulai dari false hingga alokasi selesai dibagi.
  const { data, error } = await supabase
    // Memilih tabel pockets.
    .from('pockets')
    // Memasukkan data kantong baru.
    .insert({
      // ID pengguna pemilik kantong.
      user_id: userId,
      // Nama kantong tanpa spasi tepi.
      name: payload.name.trim(),
      // Deskripsi opsional (null jika dikosongkan).
      description: payload.description?.trim() || null,
      // Nama kunci ikon kantong.
      icon: payload.icon || 'wallet',
      // Kode warna identitas kantong.
      color: payload.color || '#142B4A',
      // Saldo awal kantong.
      opening_balance: payload.openingBalance,
      // Saldo saat ini awalnya sama dengan saldo awal.
      current_balance: payload.openingBalance,
      // Selalu mulai false agar tidak ada kantong ber-alokasi tanpa baris alokasi.
      has_allocation: false,
      // Kantong baru otomatis aktif.
      is_active: true,
    })
    // Mengambil kembali data baris yang baru disimpan.
    .select('*')
    // Mengharapkan tepat satu baris hasil.
    .single();

  // Melempar error jika penyimpanan gagal.
  if (error) throw error;
  // Mengembalikan objek kantong baru.
  return data;
}

// Memperbarui informasi identitas kantong (nama, deskripsi, ikon, warna).
export async function updatePocket(userId, pocketId, payload) {
  // Mengirim perintah UPDATE ke Supabase tanpa mengubah saldo berjalan secara langsung.
  const { data, error } = await supabase
    // Memilih tabel pockets.
    .from('pockets')
    // Menentukan kolom yang boleh diubah dari dialog ubah kantong.
    .update({
      // Nama baru kantong.
      name: payload.name.trim(),
      // Deskripsi baru (null jika kosong).
      description: payload.description?.trim() || null,
      // Ikon baru kantong.
      icon: payload.icon || 'wallet',
      // Warna baru kantong.
      color: payload.color || '#142B4A',
    })
    // Membatasi hanya kantong yang diminta.
    .eq('id', pocketId)
    // Memastikan hanya pemilik yang bisa mengubah.
    .eq('user_id', userId)
    // Mengembalikan baris hasil pembaruan.
    .select('*')
    // Mengharapkan tepat satu baris.
    .single();

  // Melempar error jika pembaruan gagal.
  if (error) throw error;
  // Mengembalikan objek kantong terbaru.
  return data;
}

// Mengambil daftar Target Tabungan aktif yang terhubung ke sebuah kantong beserta nominal wadahnya.
export async function getLinkedActiveGoalsForPocket(userId, pocketId) {
  const [pocketRes, allocsRes, goalsRes] = await Promise.all([
    supabase
      .from('pockets')
      .select('id, current_balance')
      .eq('id', pocketId)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .maybeSingle(),
    supabase
      .from('allocations')
      .select('id, name, balance')
      .eq('pocket_id', pocketId)
      .eq('user_id', userId)
      .is('deleted_at', null),
    supabase
      .from('goals')
      .select('id, name, allocation_id, current_amount, target_amount, status')
      .eq('pocket_id', pocketId)
      .eq('user_id', userId)
      .eq('status', 'active')
      .is('deleted_at', null),
  ]);

  if (pocketRes.error) throw pocketRes.error;
  if (allocsRes.error) throw allocsRes.error;
  if (goalsRes.error) throw goalsRes.error;

  const allocMap = new Map((allocsRes.data || []).map((a) => [a.id, a]));
  const pocketBalance = Number(pocketRes.data?.current_balance) || 0;

  return (goalsRes.data || []).map((goal) => {
    const alloc = goal.allocation_id ? allocMap.get(goal.allocation_id) : null;
    const amount = alloc ? Number(alloc.balance) || 0 : pocketBalance;
    return {
      id: goal.id,
      name: goal.name,
      allocation_id: goal.allocation_id,
      allocationName: alloc?.name || null,
      amount,
      targetAmount: Number(goal.target_amount) || 0,
    };
  });
}

// Mengaktifkan atau menonaktifkan sebuah kantong dengan aturan keamanan bisnis.
export async function togglePocketActive(
  userId,
  pocketId,
  nextActive,
  { allowWithActiveGoals = false } = {}
) {
  // Saat hendak menonaktifkan kantong, lakukan pemeriksaan keamanan terlebih dahulu.
  if (!nextActive) {
    // Mengecek jumlah kantong aktif tersisa dan target tabungan aktif di kantong ini secara paralel.
    const [activePocketsRes, activeGoalsRes] = await Promise.all([
      // Menghitung seluruh kantong aktif milik user.
      supabase
        .from('pockets')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_active', true)
        .is('deleted_at', null),
      // Menghitung target tabungan aktif yang tersimpan di dalam kantong ini.
      supabase
        .from('goals')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('pocket_id', pocketId)
        .eq('status', 'active')
        .is('deleted_at', null),
    ]);

    // Melempar error jika salah satu query pemeriksaan gagal.
    if (activePocketsRes.error) throw activePocketsRes.error;
    if (activeGoalsRes.error) throw activeGoalsRes.error;

    // Melarang penonaktifan jika ini adalah satu-satunya kantong aktif pengguna.
    if ((activePocketsRes.count ?? 0) <= 1) {
      throw new Error('Minimal harus tersisa 1 kantong aktif di dalam akun Anda.');
    }

    // Jika masih ada target aktif dan belum dikonfirmasi eksplisit oleh pengguna, hentikan dulu.
    if ((activeGoalsRes.count ?? 0) > 0 && !allowWithActiveGoals) {
      throw new Error(
        'Kantong ini masih terhubung dengan target tabungan aktif. Harap konfirmasi terlebih dahulu.'
      );
    }
  }

  // Memperbarui status is_active kantong di database.
  const { data, error } = await supabase
    // Memilih tabel pockets.
    .from('pockets')
    // Mengatur kolom is_active ke nilai baru.
    .update({ is_active: nextActive })
    // Membatasi berdasarkan id kantong.
    .eq('id', pocketId)
    // Memastikan hanya pemilik yang bisa mengubah.
    .eq('user_id', userId)
    // Mengambil kembali baris terbaru.
    .select('*')
    // Mengharapkan tepat satu baris.
    .single();

  // Melempar error jika gagal memperbarui.
  if (error) throw error;
  // Mengembalikan data kantong yang sudah diperbarui.
  return data;
}

// Memperbarui Saldo Awal Kantong secara atomik via RPC tanpa membuat transaksi palsu.
export async function updatePocketOpeningBalance(pocketId, newOpeningBalance, allocationId = null) {
  const { data, error } = await supabase.rpc('update_pocket_opening_balance', {
    p_pocket_id: pocketId,
    p_new_opening_balance: newOpeningBalance,
    p_allocation_id: allocationId || null,
  });
  if (error) throw error;
  return data;
}

// Menyimpan seluruh pembagian pos alokasi suatu kantong secara atomik melalui fungsi RPC.
export async function savePocketAllocations(pocketId, allocations) {
  // Memanggil fungsi PostgreSQL save_pocket_allocations (menjamin Sisa Dana = Rp 0 & kunci target aktif).
  const { error } = await supabase.rpc('save_pocket_allocations', {
    // ID kantong yang pos alokasinya sedang diatur.
    p_pocket_id: pocketId,
    // Array JSON berisi daftar { id?, name, balance, description? }.
    p_allocations: allocations,
  });

  // Melempar error agar UI bisa menampilkan pesan Bahasa Indonesia yang jelas.
  if (error) throw error;
}
