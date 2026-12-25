// Mengimpor library xlsx untuk fitur ekspor data transaksi ke CSV dan Excel (.xlsx).
import * as XLSX from 'xlsx';
// Mengimpor koneksi database Supabase tunggal FinTrack.
import { supabase } from '../lib/supabaseClient';
// Mengimpor formatter tanggal agar hasil ekspor memakai format Indonesia yang rapi.
import { formatDate } from '../utils/formatters';

// Mengambil data pendukung untuk form Transaksi (kantong aktif + pos alokasi, kategori, dan alokasi yang terkunci target aktif).
export async function fetchTransactionFormContext(userId) {
  // Menjalankan 4 query secara paralel agar modal form terbuka secepat mungkin.
  const [pocketsRes, allocationsRes, categoriesRes, goalsRes] = await Promise.all([
    // Mengambil hanya kantong aktif karena transaksi hanya boleh memakai kantong aktif.
    supabase
      .from('pockets')
      .select('id, name, icon, color, current_balance, has_allocation, is_active')
      .eq('user_id', userId)
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
    // Mengambil seluruh pos alokasi milik user.
    supabase
      .from('allocations')
      .select('id, pocket_id, name, balance')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
    // Mengambil seluruh kategori pemasukan dan pengeluaran milik user.
    supabase
      .from('categories')
      .select('id, name, type, icon, color')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    // Mengambil target tabungan aktif untuk mengunci wadah pos alokasinya dari transaksi biasa.
    supabase
      .from('goals')
      .select('id, name, allocation_id, status')
      .eq('user_id', userId)
      .eq('status', 'active')
      .is('deleted_at', null),
  ]);

  // Melempar error jika salah satu query pendukung gagal.
  if (pocketsRes.error) throw pocketsRes.error;
  if (allocationsRes.error) throw allocationsRes.error;
  if (categoriesRes.error) throw categoriesRes.error;
  if (goalsRes.error) throw goalsRes.error;

  // Membuat peta cepat id pos alokasi -> nama target tabungan aktif yang menguncinya.
  const lockedAllocationMap = new Map();
  // Mengisi peta dengan seluruh target yang sedang berjalan dan terhubung ke pos alokasi.
  for (const goal of goalsRes.data || []) {
    // Hanya mengunci pos alokasi bila target memang memiliki allocation_id.
    if (goal.allocation_id) {
      // Menyimpan nama target agar UI bisa menampilkan pesan kunci yang informatif.
      lockedAllocationMap.set(goal.allocation_id, goal.name);
    }
  }

  // Mengelompokkan pos alokasi berdasarkan pocket_id pemiliknya.
  const allocsByPocket = new Map();
  // Memproses tiap pos alokasi.
  for (const alloc of allocationsRes.data || []) {
    // Membuat array baru jika kantong belum tercatat di peta.
    if (!allocsByPocket.has(alloc.pocket_id)) {
      allocsByPocket.set(alloc.pocket_id, []);
    }
    // Menambahkan informasi status penguncian target tabungan aktif.
    allocsByPocket.get(alloc.pocket_id).push({
      // Menyalin semua properti asli pos alokasi.
      ...alloc,
      // Menyisipkan nama target aktif bila terkunci, atau null bila bebas digunakan transaksi.
      lockedByGoalName: lockedAllocationMap.get(alloc.id) || null,
    });
  }

  // Menggabungkan pos alokasi ke dalam objek masing-masing kantong.
  const pockets = (pocketsRes.data || []).map((pocket) => ({
    // Menyalin data asli kantong.
    ...pocket,
    // Melampirkan daftar pos alokasi miliknya.
    allocations: allocsByPocket.get(pocket.id) || [],
  }));

  // Mengembalikan seluruh konteks form dalam satu objek rapi.
  return {
    pockets,
    categories: categoriesRes.data || [],
    lockedAllocationMap,
  };
}

// Helper internal untuk memperkaya array transaksi dengan relasi kategori, kantong, dan split alokasi.
function hydrateTransactions(rawTransactions, pockets, allocations, categories, splits) {
  // Peta kantong berdasarkan id.
  const pocketMap = new Map((pockets || []).map((p) => [p.id, p]));
  // Peta pos alokasi berdasarkan id.
  const allocMap = new Map((allocations || []).map((a) => [a.id, a]));
  // Peta kategori berdasarkan id.
  const categoryMap = new Map((categories || []).map((c) => [c.id, c]));
  // Peta daftar split alokasi berdasarkan transaction_id.
  const splitsByTx = new Map();

  // Mengelompokkan seluruh baris split ke transaksi induknya.
  for (const split of splits || []) {
    // Membuat array baru jika transaksi belum ada di peta.
    if (!splitsByTx.has(split.transaction_id)) {
      splitsByTx.set(split.transaction_id, []);
    }
    // Mengambil data pos alokasi untuk mendapatkan namanya.
    const alloc = allocMap.get(split.allocation_id);
    // Menambahkan split yang sudah dilengkapi nama pos alokasi (memakai snapshot jika pos sudah dihapus).
    splitsByTx.get(split.transaction_id).push({
      ...split,
      amount: Number(split.amount) || 0,
      allocationName:
        alloc?.name || (split.allocation_name ? `${split.allocation_name} (dihapus)` : 'Alokasi dihapus'),
    });
  }

  // Memetakan setiap baris transaksi menjadi objek lengkap siap pakai di antarmuka.
  return (rawTransactions || []).map((tx) => {
    // Mengambil semua split milik transaksi ini.
    const txSplits = splitsByTx.get(tx.id) || [];
    // Memisahkan split sumber (keluar).
    const sourceSplits = txSplits.filter((s) => s.direction === 'source');
    // Memisahkan split tujuan (masuk).
    const destinationSplits = txSplits.filter((s) => s.direction === 'destination');

    // Mengembalikan objek transaksi lengkap.
    return {
      ...tx,
      amount: Number(tx.amount) || 0,
      category: tx.category_id ? categoryMap.get(tx.category_id) || null : null,
      pocket: pocketMap.get(tx.pocket_id) || null,
      toPocket: tx.to_pocket_id ? pocketMap.get(tx.to_pocket_id) || null : null,
      sourceSplits,
      destinationSplits,
    };
  });
}

// Mengambil seluruh riwayat transaksi milik user beserta kategori, kantong, dan rincian alokasinya.
export async function fetchTransactions(userId) {
  // Menjalankan 5 query secara paralel tanpa risiko ambigu composite foreign key PostgREST.
  const [txRes, pocketsRes, allocsRes, catsRes, splitsRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('id, type, amount, title, transaction_date, category_id, pocket_id, to_pocket_id, notes, created_at')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('pockets')
      .select('id, name, icon, color, has_allocation, is_active')
      .eq('user_id', userId),
    supabase
      .from('allocations')
      .select('id, pocket_id, name')
      .eq('user_id', userId),
    supabase
      .from('categories')
      .select('id, name, type, icon, color')
      .eq('user_id', userId),
    supabase
      .from('transaction_allocation_splits')
      .select('id, transaction_id, allocation_id, allocation_name, pocket_id, direction, amount')
      .eq('user_id', userId),
  ]);

  // Melempar error jika salah satu query gagal.
  if (txRes.error) throw txRes.error;
  if (pocketsRes.error) throw pocketsRes.error;
  if (allocsRes.error) throw allocsRes.error;
  if (catsRes.error) throw catsRes.error;
  if (splitsRes.error) throw splitsRes.error;

  // Mengembalikan transaksi yang sudah digabungkan dengan seluruh relasinya.
  return hydrateTransactions(
    txRes.data,
    pocketsRes.data,
    allocsRes.data,
    catsRes.data,
    splitsRes.data
  );
}

// Mengambil rincian lengkap 1 transaksi berdasarkan ID-nya.
export async function fetchTransactionById(userId, transactionId) {
  // Menjalankan query transaksi tunggal beserta tabel pendukung secara paralel.
  const [txRes, pocketsRes, allocsRes, catsRes, splitsRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('id, type, amount, title, transaction_date, category_id, pocket_id, to_pocket_id, notes, created_at')
      .eq('id', transactionId)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .maybeSingle(),
    supabase
      .from('pockets')
      .select('id, name, icon, color, has_allocation, is_active')
      .eq('user_id', userId),
    supabase
      .from('allocations')
      .select('id, pocket_id, name')
      .eq('user_id', userId),
    supabase
      .from('categories')
      .select('id, name, type, icon, color')
      .eq('user_id', userId),
    supabase
      .from('transaction_allocation_splits')
      .select('id, transaction_id, allocation_id, allocation_name, pocket_id, direction, amount')
      .eq('transaction_id', transactionId)
      .eq('user_id', userId),
  ]);

  // Melempar error bila terjadi gangguan database.
  if (txRes.error) throw txRes.error;
  // Mengembalikan null jika transaksi tidak ditemukan.
  if (!txRes.data) return null;
  if (pocketsRes.error) throw pocketsRes.error;
  if (allocsRes.error) throw allocsRes.error;
  if (catsRes.error) throw catsRes.error;
  if (splitsRes.error) throw splitsRes.error;

  // Menggabungkan satu baris transaksi memakai helper bersama.
  const [hydrated] = hydrateTransactions(
    [txRes.data],
    pocketsRes.data,
    allocsRes.data,
    catsRes.data,
    splitsRes.data
  );
  // Mengembalikan hasil transaksi lengkap.
  return hydrated;
}

// Mencatat transaksi baru secara atomik melalui fungsi RPC public.create_transaction.
export async function createTransaction(params) {
  // Memanggil RPC agar saldo kantong, saldo pos alokasi, dan baris split tercatat bersamaan.
  const { data, error } = await supabase.rpc('create_transaction', {
    p_type: params.type,
    p_amount: params.amount,
    p_title: params.title.trim(),
    p_pocket_id: params.pocketId,
    p_transaction_date: params.transactionDate,
    p_category_id: params.type === 'transfer' ? null : params.categoryId,
    p_to_pocket_id: params.type === 'transfer' ? params.toPocketId : null,
    p_notes: params.notes?.trim() || null,
    p_source_splits: params.sourceSplits?.length ? params.sourceSplits : null,
    p_destination_splits: params.destinationSplits?.length ? params.destinationSplits : null,
  });

  // Melempar error agar komponen form menampilkan pesan ramah.
  if (error) throw error;
  // Mengembalikan objek hasil { id, type, amount }.
  return data;
}

// Memperbarui transaksi lama secara atomik (membalik saldo lama lalu menerapkan saldo baru).
export async function updateTransaction(transactionId, params) {
  // Memanggil fungsi RPC public.update_transaction.
  const { data, error } = await supabase.rpc('update_transaction', {
    p_transaction_id: transactionId,
    p_type: params.type,
    p_amount: params.amount,
    p_title: params.title.trim(),
    p_pocket_id: params.pocketId,
    p_transaction_date: params.transactionDate,
    p_category_id: params.type === 'transfer' ? null : params.categoryId,
    p_to_pocket_id: params.type === 'transfer' ? params.toPocketId : null,
    p_notes: params.notes?.trim() || null,
    p_source_splits: params.sourceSplits?.length ? params.sourceSplits : null,
    p_destination_splits: params.destinationSplits?.length ? params.destinationSplits : null,
  });

  // Melempar error bila validasi RPC menolak perubahan.
  if (error) throw error;
  // Mengembalikan hasil perubahan transaksi.
  return data;
}

// Menghapus transaksi sekaligus memulihkan saldo kantong dan pos alokasi secara atomik.
export async function deleteTransaction(transactionId) {
  // Memanggil fungsi RPC public.delete_transaction.
  const { data, error } = await supabase.rpc('delete_transaction', {
    p_transaction_id: transactionId,
  });

  // Melempar error jika penghapusan tidak diizinkan (misal saldo sudah terpakai).
  if (error) throw error;
  // Mengembalikan hasil penghapusan.
  return data;
}

// Helper merapikan label jenis transaksi ke Bahasa Indonesia.
export function getTransactionTypeLabel(type) {
  // Mengembalikan 'Pemasukan' untuk income.
  if (type === 'income') return 'Pemasukan';
  // Mengembalikan 'Pengeluaran' untuk expense.
  if (type === 'expense') return 'Pengeluaran';
  // Mengembalikan 'Pindah Saldo' untuk transfer internal.
  if (type === 'transfer') return 'Pindah Saldo';
  // Fallback string strip jika tipe tidak dikenal.
  return '-';
}

// Helper merangkum daftar split alokasi menjadi satu baris teks mudah dibaca.
export function formatSplitSummary(splits) {
  // Jika tidak ada split, kembalikan strip.
  if (!Array.isArray(splits) || splits.length === 0) return '-';
  // Gabungkan nama pos alokasi dan nominalnya dengan koma.
  return splits
    .map((split) => `${split.allocationName} (Rp ${Number(split.amount).toLocaleString('id-ID')})`)
    .join(', ');
}

// Mengekspor daftar transaksi yang sudah difilter menjadi file CSV atau Excel (.xlsx).
export function exportTransactionsToFile(transactions, format = 'xlsx', dateFormat = 'DD/MM/YYYY') {
  // Membentuk baris data tabel berbahasa Indonesia sesuai aturan ekspor (transfer memuat asal & tujuan).
  const rows = (transactions || []).map((tx) => ({
    Tanggal: formatDate(tx.transaction_date, dateFormat),
    Jenis: getTransactionTypeLabel(tx.type),
    Nama: tx.title,
    Kategori: tx.type === 'transfer' ? '-' : tx.category?.name || '-',
    'Kantong Asal': tx.pocket?.name || '-',
    'Alokasi Asal': formatSplitSummary(tx.sourceSplits),
    'Kantong Tujuan': tx.type === 'transfer' ? tx.toPocket?.name || '-' : '-',
    'Alokasi Tujuan': formatSplitSummary(tx.destinationSplits),
    'Nominal (Rp)': Number(tx.amount) || 0,
    Catatan: tx.notes || '-',
  }));

  // Membuat worksheet dari kumpulan objek baris.
  const worksheet = XLSX.utils.json_to_sheet(rows);
  // Menetapkan nama file dengan stempel tanggal hari ini.
  const stamp = new Date().toISOString().slice(0, 10);

  // Jika pengguna memilih format CSV, buat teks CSV lalu picu unduhan browser.
  if (format === 'csv') {
    // Mengubah worksheet menjadi string CSV.
    const csvContent = XLSX.utils.sheet_to_csv(worksheet);
    // Membungkus teks ke Blob UTF-8 (dengan BOM agar Microsoft Excel membaca karakter rapi).
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    // Membuat URL sementara untuk file hasil ekspor.
    const url = URL.createObjectURL(blob);
    // Membuat tautan tersembunyi untuk memicu unduhan otomatis.
    const link = document.createElement('a');
    // Mengarahkan tautan ke URL Blob.
    link.href = url;
    // Memberi nama file unduhan.
    link.download = `transaksi-fintrack-${stamp}.csv`;
    // Menempelkan tautan ke halaman, mengkliknya, lalu menghapusnya.
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Membersihkan memori URL sementara.
    URL.revokeObjectURL(url);
    return;
  }

  // Untuk format Excel (.xlsx), buat workbook baru.
  const workbook = XLSX.utils.book_new();
  // Menambahkan worksheet ke dalam workbook dengan nama tab 'Transaksi'.
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Transaksi');
  // Mengunduh file Excel langsung ke komputer pengguna.
  XLSX.writeFile(workbook, `transaksi-fintrack-${stamp}.xlsx`);
}
