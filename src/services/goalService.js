// Mengimpor koneksi database Supabase tunggal FinTrack.
import { supabase } from '../lib/supabaseClient';

// Menghitung sisa hari dan status pengingat tenggat waktu sebuah Target Tabungan.
export function getGoalDeadlineInfo(targetDate, status = 'active') {
  // Jika belum ada tanggal target, kembalikan info netral agar UI tidak error.
  if (!targetDate) {
    // daysLeft null berarti tidak ada batas waktu; reminderType null berarti tanpa lencana pengingat.
    return { daysLeft: null, label: '-', reminderType: null };
  }

  // Mengambil tanggal dan waktu perangkat saat ini.
  const now = new Date();
  // Menormalkan hari ini ke jam 00:00 waktu lokal supaya hitungan hari akurat.
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Memecah string YYYY-MM-DD secara lokal agar tidak tergeser zona waktu UTC.
  const parts = String(targetDate).split('-');
  // Membuat objek tanggal tenggat (bulan di JavaScript dimulai dari 0, jadi dikurangi 1).
  const due = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  // Menghitung selisih hari (pembulatan ke angka bulat terdekat dari milidetik ke hari).
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  // Jika target sudah tercapai, tampilkan label selesai tanpa peringatan jatuh tempo.
  if (status === 'completed') {
    // Mengembalikan status pengingat 'completed' agar UI menampilkan lencana hijau.
    return { daysLeft: diffDays, label: 'Target tercapai', reminderType: 'completed' };
  }

  // Jika target dibatalkan, tampilkan status dibatalkan tanpa pengingat.
  if (status === 'cancelled') {
    // Mengembalikan label netral untuk target yang sudah dihentikan.
    return { daysLeft: diffDays, label: 'Dibatalkan', reminderType: null };
  }

  // Jika tanggal sudah terlewati padahal target belum selesai.
  if (diffDays < 0) {
    // Mengembalikan info keterlambatan beserta jumlah hari yang sudah lewat.
    return {
      // Menyimpan nilai negatif sisa hari.
      daysLeft: diffDays,
      // Menggunakan Math.abs agar angka hari tampil positif di teks label.
      label: `Melewati tenggat ${Math.abs(diffDays)} hari`,
      // Menandai tipe pengingat terlambat (warna merah).
      reminderType: 'overdue',
    };
  }

  // Jika tenggat tepat hari ini.
  if (diffDays === 0) {
    // Mengembalikan info jatuh tempo hari ini.
    return {
      // Sisa hari tepat nol.
      daysLeft: 0,
      // Teks label yang ramah dibaca pengguna.
      label: 'Tenggat hari ini',
      // Menandai tipe pengingat jatuh tempo hari ini.
      reminderType: 'due_today',
    };
  }

  // Jika tenggat sudah dekat (kurang dari atau sama dengan 7 hari).
  if (diffDays <= 7) {
    // Mengembalikan info pengingat bahwa tenggat hampir tiba.
    return {
      // Menyimpan sisa hari positif (1 sampai 7).
      daysLeft: diffDays,
      // Teks hitung mundur sisa hari.
      label: `${diffDays} hari lagi`,
      // Menandai tipe pengingat mendekati tenggat (warna peringatan).
      reminderType: 'approaching',
    };
  }

  // Kondisi normal ketika tenggat masih cukup jauh (lebih dari 7 hari).
  return {
    // Menyimpan sisa hari positif.
    daysLeft: diffDays,
    // Teks hitung mundur standar.
    label: `${diffDays} hari lagi`,
    // Tidak memunculkan lencana peringatan khusus.
    reminderType: null,
  };
}

// Mengambil seluruh Target Tabungan milik user beserta nama kantong dan wadah pos alokasinya.
export async function fetchGoals(userId) {
  // Menjalankan 3 query secara paralel agar proses memuat daftar target lebih cepat.
  const [goalsRes, pocketsRes, allocsRes] = await Promise.all([
    // Query pertama: mengambil semua baris target tabungan milik pengguna.
    supabase
      // Memilih tabel goals.
      .from('goals')
      // Memilih kolom target yang dibutuhkan halaman daftar target.
      .select('id, user_id, pocket_id, allocation_id, name, icon, color, target_amount, current_amount, target_date, description, status, created_at')
      // Membatasi hasil hanya milik pengguna yang sedang masuk.
      .eq('user_id', userId)
      .is('deleted_at', null)
      // Mengurutkan dari target yang paling baru dibuat.
      .order('created_at', { ascending: false }),
    // Query kedua: mengambil informasi dasar kantong beserta saldo untuk menampilkan nama dan validasi target.
    supabase
      // Memilih tabel pockets.
      .from('pockets')
      // Memilih kolom ringkas kantong termasuk current_balance.
      .select('id, name, color, icon, has_allocation, current_balance, is_active')
      // Membatasi hanya kantong milik pengguna ini.
      .eq('user_id', userId)
      .is('deleted_at', null),
    // Query ketiga: mengambil pos alokasi yang menjadi wadah penyimpanan dana target.
    supabase
      // Memilih tabel allocations.
      .from('allocations')
      // Memilih kolom ringkas pos alokasi.
      .select('id, pocket_id, name, balance')
      // Membatasi hanya pos alokasi milik pengguna ini.
      .eq('user_id', userId)
      .is('deleted_at', null),
  ]);

  // Melempar error jika query daftar target gagal.
  if (goalsRes.error) throw goalsRes.error;
  // Melempar error jika query daftar kantong gagal.
  if (pocketsRes.error) throw pocketsRes.error;
  // Melempar error jika query daftar pos alokasi gagal.
  if (allocsRes.error) throw allocsRes.error;

  // Membuat peta kantong berdasarkan id agar pencarian data kantong cepat (O(1)).
  const pocketMap = new Map((pocketsRes.data || []).map((p) => [p.id, p]));
  // Membuat peta pos alokasi berdasarkan id agar pencarian wadah alokasi cepat (O(1)).
  const allocMap = new Map((allocsRes.data || []).map((a) => [a.id, a]));

  // Memperkaya setiap objek target dengan persentase progres, kantong, alokasi, dan info tenggat.
  return (goalsRes.data || []).map((goal) => {
    // Mengonversi dana terkumpul menjadi angka aman (default 0 bila kosong).
    const currentAmount = Number(goal.current_amount) || 0;
    // Mengonversi nominal target menjadi angka aman (default 0 bila kosong).
    const targetAmount = Number(goal.target_amount) || 0;
    // Mengambil objek kantong terkait (aman bila null).
    const pocket = pocketMap.get(goal.pocket_id) || null;
    // Mengambil objek pos alokasi terkait (null bila target langsung di kantong tanpa alokasi).
    const allocation = goal.allocation_id ? allocMap.get(goal.allocation_id) || null : null;
    // Menghitung saldo nyata yang terhubung ke target (pos alokasi jika ada, jika tidak saldo kantong).
    const linkedBalance = goal.allocation_id
      ? Number(allocation?.balance ?? 0)
      : Number(pocket?.current_balance ?? 0);
    // Wajib 100% penuh bila status target sudah selesai (completed).
    const progressPercent =
      goal.status === 'completed'
        ? 100
        : targetAmount > 0
          ? Math.min(100, (currentAmount / targetAmount) * 100)
          : 0;

    // Mengembalikan objek target lengkap siap dirender di antarmuka.
    return {
      // Menyalin semua kolom asli target dari database.
      ...goal,
      // Menyimpan dana terkumpul dalam tipe angka.
      current_amount: currentAmount,
      // Menyimpan nominal target dalam tipe angka.
      target_amount: targetAmount,
      // Menyimpan saldo wadah nyata terkait target untuk validasi selesai.
      linkedBalance,
      // Menyimpan persentase progres (0–100; 100 saat completed).
      progressPercent,
      // Menyisipkan objek kantong tempat target berada (atau null bila tidak ditemukan).
      pocket,
      // Menyisipkan objek pos alokasi wadah target (atau null bila tanpa alokasi).
      allocation,
      // Menghitung label sisa hari dan tipe pengingat tenggat target.
      deadlineInfo: getGoalDeadlineInfo(goal.target_date, goal.status),
    };
  });
}

// Mengambil rincian lengkap 1 Target Tabungan beserta riwayat setoran dananya.
export async function fetchGoalById(userId, goalId) {
  // Menjalankan 4 query secara paralel agar halaman detail target termuat cepat.
  const [goalRes, contribRes, pocketsRes, allocsRes] = await Promise.all([
    // Query pertama: mengambil satu baris target sesuai id dan pemiliknya.
    supabase
      // Memilih tabel goals.
      .from('goals')
      // Memilih seluruh kolom detail target.
      .select('id, user_id, pocket_id, allocation_id, name, icon, color, target_amount, current_amount, target_date, description, status, created_at')
      // Memfilter berdasarkan id target yang dibuka.
      .eq('id', goalId)
      // Memastikan target milik pengguna yang sedang login.
      .eq('user_id', userId)
      .is('deleted_at', null)
      // Mengembalikan null jika target tidak ditemukan.
      .maybeSingle(),
    // Query kedua: mengambil seluruh riwayat setoran dana ke target ini.
    supabase
      // Memilih tabel goal_contributions.
      .from('goal_contributions')
      // Memilih kolom rincian setoran.
      .select('id, goal_id, pocket_id, allocation_id, amount, contribution_date, notes, created_at')
      // Membatasi hanya setoran untuk target ini.
      .eq('goal_id', goalId)
      // Memastikan hanya milik pengguna ini.
      .eq('user_id', userId)
      // Mengurutkan dari tanggal setoran terbaru.
      .order('contribution_date', { ascending: false })
      // Bila tanggal sama, urutkan dari waktu input terbaru.
      .order('created_at', { ascending: false }),
    // Query ketiga: mengambil daftar kantong untuk menampilkan nama sumber dana.
    supabase
      // Memilih tabel pockets.
      .from('pockets')
      // Memilih kolom identitas dan saldo kantong.
      .select('id, name, color, icon, has_allocation, current_balance, is_active')
      // Membatasi hanya milik pengguna ini.
      .eq('user_id', userId)
      .is('deleted_at', null),
    // Query keempat: mengambil daftar pos alokasi untuk menampilkan nama sumber alokasi.
    supabase
      // Memilih tabel allocations.
      .from('allocations')
      // Memilih kolom identitas dan saldo pos alokasi.
      .select('id, pocket_id, name, balance')
      // Membatasi hanya milik pengguna ini.
      .eq('user_id', userId),
  ]);

  // Melempar error jika gagal membaca baris target.
  if (goalRes.error) throw goalRes.error;
  // Jika target tidak ada di database, kembalikan null agar halaman dapat mengalihkan rute.
  if (!goalRes.data) return null;
  // Melempar error jika gagal membaca riwayat setoran.
  if (contribRes.error) throw contribRes.error;
  // Melempar error jika gagal membaca daftar kantong.
  if (pocketsRes.error) throw pocketsRes.error;
  // Melempar error jika gagal membaca daftar pos alokasi.
  if (allocsRes.error) throw allocsRes.error;

  // Membuat peta kantong agar lookup nama sumber dana cepat.
  const pocketMap = new Map((pocketsRes.data || []).map((p) => [p.id, p]));
  // Membuat peta pos alokasi agar lookup nama alokasi sumber cepat.
  const allocMap = new Map((allocsRes.data || []).map((a) => [a.id, a]));

  // Mengonversi dana terkumpul menjadi angka aman.
  const currentAmount = Number(goalRes.data.current_amount) || 0;
  // Mengonversi target nominal menjadi angka aman.
  const targetAmount = Number(goalRes.data.target_amount) || 0;
  // Mengambil objek kantong terkait (aman bila null).
  const pocket = pocketMap.get(goalRes.data.pocket_id) || null;
  // Mengambil objek pos alokasi terkait (null bila target langsung di kantong tanpa alokasi).
  const allocation = goalRes.data.allocation_id
    ? allocMap.get(goalRes.data.allocation_id) || null
    : null;
  // Menghitung saldo nyata yang terhubung ke target (pos alokasi jika ada, jika tidak saldo kantong).
  const linkedBalance = goalRes.data.allocation_id
    ? Number(allocation?.balance ?? 0)
    : Number(pocket?.current_balance ?? 0);
  // Wajib 100% penuh bila status target sudah selesai (completed).
  const progressPercent =
    goalRes.data.status === 'completed'
      ? 100
      : targetAmount > 0
        ? Math.min(100, (currentAmount / targetAmount) * 100)
        : 0;

  // Single Source of Truth: jika Goal ber-alokasi, ambil riwayat pemasukan langsung dari transaksi + splits.
  let contributions = [];
  if (goalRes.data.allocation_id) {
    const [txSplitsRes, txRes] = await Promise.all([
      supabase
        .from('transaction_allocation_splits')
        .select('id, transaction_id, allocation_id, pocket_id, amount, created_at')
        .eq('user_id', userId)
        .eq('allocation_id', goalRes.data.allocation_id)
        .eq('direction', 'destination'),
      supabase
        .from('transactions')
        .select('id, title, transaction_date, notes, pocket_id, type, created_at')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ]);

    if (txSplitsRes.error) throw txSplitsRes.error;
    if (txRes.error) throw txRes.error;

    const txMap = new Map((txRes.data || []).map((t) => [t.id, t]));
    contributions = (txSplitsRes.data || [])
      .map((split) => {
        const tx = txMap.get(split.transaction_id);
        if (!tx) return null;
        return {
          id: split.id,
          transaction_id: tx.id,
          pocket_id: split.pocket_id,
          allocation_id: split.allocation_id,
          amount: Number(split.amount) || 0,
          contribution_date: tx.transaction_date,
          notes: tx.notes || tx.title,
          sourcePocketName: pocketMap.get(split.pocket_id)?.name || '-',
          sourceAllocationName: allocMap.get(split.allocation_id)?.name || '-',
        };
      })
      .filter(Boolean)
      .sort((a, b) => String(b.contribution_date).localeCompare(String(a.contribution_date)));
  } else {
    // Goal tanpa alokasi tetap membaca tabel goal_contributions.
    contributions = (contribRes.data || []).map((item) => ({
      ...item,
      amount: Number(item.amount) || 0,
      sourcePocketName: pocketMap.get(item.pocket_id)?.name || '-',
      sourceAllocationName: item.allocation_id
        ? allocMap.get(item.allocation_id)?.name || 'Alokasi dihapus'
        : 'Tanpa alokasi',
    }));
  }

  // Mengembalikan objek detail target lengkap beserta riwayat setorannya.
  return {
    // Menyalin kolom asli target.
    ...goalRes.data,
    // Dana terkumpul bertipe angka.
    current_amount: currentAmount,
    // Nominal target bertipe angka.
    target_amount: targetAmount,
    // Saldo wadah nyata yang terhubung ke target.
    linkedBalance,
    // Persentase progres siap dipakai komponen bar (100% saat completed).
    progressPercent,
    // Informasi kantong wadah target.
    pocket,
    // Informasi pos alokasi wadah target (null jika tanpa alokasi).
    allocation,
    // Status tenggat waktu target.
    deadlineInfo: getGoalDeadlineInfo(goalRes.data.target_date, goalRes.data.status),
    // Daftar riwayat setoran yang sudah diperkaya nama sumbernya.
    contributions,
  };
}

// Membuat Target Tabungan baru melalui fungsi RPC public.create_goal.
export async function createGoal(params) {
  // Memanggil RPC create_goal agar target terikat 1-to-1 ke pos alokasi wadahnya secara atomik.
  const { data, error } = await supabase.rpc('create_goal', {
    // Nama target yang sudah dirapikan dari spasi berlebih.
    p_name: params.name.trim(),
    // Nominal uang yang ingin dicapai.
    p_target_amount: params.targetAmount,
    // Tanggal tenggat target (YYYY-MM-DD).
    p_target_date: params.targetDate,
    // ID kantong tempat dana target disimpan.
    p_pocket_id: params.pocketId,
    // ID pos alokasi yang sudah ada (opsional, null jika RPC membuat wadah baru).
    p_allocation_id: params.allocationId || null,
    // Kunci ikon target (default 'flag').
    p_icon: params.icon || 'flag',
    // Warna aksen target (default biru FinTrack).
    p_color: params.color || '#2563EB',
    // Deskripsi tambahan opsional (null jika kosong).
    p_description: params.description?.trim() || null,
  });

  // Melempar error agar modal dapat menampilkan pesan Bahasa Indonesia.
  if (error) throw error;
  // Mengembalikan hasil pembuatan target { id, allocation_id, current_amount, target_amount, status }.
  return data;
}

// Menambahkan setoran dana nyata ke Target Tabungan melalui fungsi RPC public.add_goal_contribution.
export async function addGoalContribution(params) {
  // Memanggil RPC add_goal_contribution (memindahkan saldo nyata dari sumber ke wadah alokasi target).
  const { data, error } = await supabase.rpc('add_goal_contribution', {
    // ID target yang menerima setoran.
    p_goal_id: params.goalId,
    // ID kantong sumber dana setoran.
    p_pocket_id: params.pocketId,
    // ID pos alokasi sumber jika kantong memakai mode alokasi (null jika mode simpel).
    p_allocation_id: params.allocationId || null,
    // Nominal setoran dana.
    p_amount: params.amount,
    // Tanggal setoran dilakukan (YYYY-MM-DD).
    p_contribution_date: params.contributionDate,
    // Catatan opsional untuk riwayat setoran.
    p_notes: params.notes?.trim() || null,
  });

  // Melempar error jika saldo tidak cukup atau sumber tidak valid.
  if (error) throw error;
  // Mengembalikan hasil { id, current_amount, target_amount, status }.
  return data;
}

// Memperbarui informasi metadata Target Tabungan (nama, ikon, warna, target nominal, tanggal, deskripsi).
export async function updateGoal(userId, goalId, payload) {
  // Menghitung dana efektif (nilai terkecil antara dana tercatat & saldo nyata terkait).
  const effectiveAmount = Math.min(
    Number(payload.currentAmount) || 0,
    Number(payload.linkedBalance ?? payload.currentAmount) || 0
  );
  // Menentukan apakah target otomatis berstatus tercapai jika nominal target diturunkan <= dana efektif.
  const nextStatus =
    payload.currentStatus === 'cancelled'
      ? 'cancelled'
      : effectiveAmount >= Number(payload.targetAmount)
        ? 'completed'
        : 'active';

  // Memperbarui baris target di Supabase dan meminta kembali baris terbarunya.
  const { data, error } = await supabase
    // Memilih tabel goals.
    .from('goals')
    // Mengirim field metadata yang diperbarui.
    .update({
      // Nama target tanpa spasi depan/belakang.
      name: payload.name.trim(),
      // Ikon target (default 'flag').
      icon: payload.icon || 'flag',
      // Warna target (default biru).
      color: payload.color || '#2563EB',
      // Nominal target baru.
      target_amount: payload.targetAmount,
      // Tanggal tenggat baru.
      target_date: payload.targetDate,
      // Deskripsi baru (null jika dikosongkan).
      description: payload.description?.trim() || null,
      // Status hasil perhitungan ulang di atas.
      status: nextStatus,
    })
    // Memfilter target yang akan diperbarui.
    .eq('id', goalId)
    // Memastikan hanya pemilik target yang bisa mengubah.
    .eq('user_id', userId)
    // Mengambil kembali seluruh kolom terbaru.
    .select('*')
    // Mengharapkan tepat satu baris hasil.
    .single();

  // Melempar error jika gagal menyimpan.
  if (error) throw error;
  // Mengembalikan data target terbaru.
  return data;
}

// Memperbarui status Target Tabungan (dibatalkan atau dilanjutkan kembali).
export async function updateGoalStatus(userId, goalId, status) {
  // Mengirim perintah UPDATE status ke tabel goals.
  const { data, error } = await supabase
    // Memilih tabel goals.
    .from('goals')
    // Mengubah hanya kolom status.
    .update({ status })
    // Menargetkan baris sesuai id target.
    .eq('id', goalId)
    // Memastikan hanya milik pengguna yang sedang login.
    .eq('user_id', userId)
    // Meminta kembali baris hasil pembaruan.
    .select('*')
    // Mengharapkan tepat satu baris hasil.
    .single();

  // Melempar error jika gagal memperbarui status.
  if (error) throw error;
  // Mengembalikan baris target terbaru.
  return data;
}

// Menyelesaikan Target Tabungan melalui RPC backend agar saldo & dana terkumpul diverifikasi ulang.
export async function completeGoal(goalId) {
  // Memanggil fungsi PostgreSQL public.complete_goal untuk mencegah bypass validasi di frontend.
  const { data, error } = await supabase.rpc('complete_goal', {
    // ID target tabungan yang akan diselesaikan.
    p_goal_id: goalId,
  });

  // Melempar error bila dana atau saldo wadah terkait belum memenuhi nominal target.
  if (error) throw error;
  // Mengembalikan objek hasil { id, status, current_amount, target_amount }.
  return data;
}
