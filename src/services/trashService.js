// Layanan terpadu Tempat Sampah (Soft Delete — Retensi 30 hari) untuk seluruh entitas FinTrack.
import { supabase } from '../lib/supabaseClient';

export const TRASH_RETENTION_DAYS = 30;

// Menghitung sisa hari sebelum item di Tempat Sampah dihapus permanen.
export function getTrashDaysLeft(deletedAt) {
  if (!deletedAt) return TRASH_RETENTION_DAYS;
  const deletedMs = new Date(deletedAt).getTime();
  const expireMs = deletedMs + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((expireMs - Date.now()) / (24 * 60 * 60 * 1000)));
}

// Membersihkan item kadaluwarsa (> 30 hari). Aman jika migrasi belum dijalankan di DB.
export async function purgeExpiredTrash() {
  const { data, error } = await supabase.rpc('purge_expired_trash');
  if (error) return { purged: 0, skipped: true };
  return data || { purged: 0 };
}

// Mengosongkan seluruh Tempat Sampah milik pengguna aktif.
export async function emptyAllTrash() {
  const { data, error } = await supabase.rpc('empty_user_trash');
  if (error) throw error;
  return data;
}

// Mengambil seluruh item di Tempat Sampah lintas 6 tabel dalam satu daftar terurut.
export async function fetchTrashItems(userId) {
  const [txRes, pocketRes, allocRes, goalRes, noteRes, catRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('id, type, amount, title, transaction_date, deleted_at')
      .eq('user_id', userId)
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false }),
    supabase
      .from('pockets')
      .select('id, name, current_balance, deleted_at')
      .eq('user_id', userId)
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false }),
    supabase
      .from('allocations')
      .select('id, name, balance, pocket_id, deleted_at')
      .eq('user_id', userId)
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false }),
    supabase
      .from('goals')
      .select('id, name, target_amount, current_amount, target_date, pocket_id, allocation_id, deleted_at')
      .eq('user_id', userId)
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false }),
    supabase
      .from('financial_notes')
      .select('id, title, period_start, period_end, deleted_at')
      .eq('user_id', userId)
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false }),
    supabase
      .from('categories')
      .select('id, name, type, deleted_at')
      .eq('user_id', userId)
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false }),
  ]);

  const firstError =
    txRes.error || pocketRes.error || allocRes.error || goalRes.error || noteRes.error || catRes.error;
  if (firstError) throw firstError;

  const items = [
    ...(txRes.data || []).map((t) => ({
      id: t.id,
      entity: 'transaction',
      entityLabel: 'Transaksi',
      title: t.title,
      meta: t.type === 'income' ? 'Pemasukan' : t.type === 'expense' ? 'Pengeluaran' : 'Pindah Saldo',
      amount: Number(t.amount) || 0,
      date: t.transaction_date,
      deleted_at: t.deleted_at,
      daysLeft: getTrashDaysLeft(t.deleted_at),
    })),
    ...(pocketRes.data || []).map((p) => ({
      id: p.id,
      entity: 'pocket',
      entityLabel: 'Kantong',
      title: p.name,
      meta: 'Saldo Kantong',
      amount: Number(p.current_balance) || 0,
      date: null,
      deleted_at: p.deleted_at,
      daysLeft: getTrashDaysLeft(p.deleted_at),
    })),
    ...(allocRes.data || []).map((a) => ({
      id: a.id,
      entity: 'allocation',
      entityLabel: 'Alokasi',
      title: a.name,
      meta: 'Pos Alokasi',
      amount: Number(a.balance) || 0,
      date: null,
      pocket_id: a.pocket_id,
      deleted_at: a.deleted_at,
      daysLeft: getTrashDaysLeft(a.deleted_at),
    })),
    ...(goalRes.data || []).map((g) => ({
      id: g.id,
      entity: 'goal',
      entityLabel: 'Target',
      title: g.name,
      meta: 'Target Tabungan',
      amount: Number(g.target_amount) || 0,
      date: g.target_date,
      pocket_id: g.pocket_id,
      allocation_id: g.allocation_id,
      deleted_at: g.deleted_at,
      daysLeft: getTrashDaysLeft(g.deleted_at),
    })),
    ...(noteRes.data || []).map((n) => ({
      id: n.id,
      entity: 'note',
      entityLabel: 'Catatan',
      title: n.title,
      meta: 'Catatan Terpisah',
      amount: null,
      date: n.period_start,
      deleted_at: n.deleted_at,
      daysLeft: getTrashDaysLeft(n.deleted_at),
    })),
    ...(catRes.data || []).map((c) => ({
      id: c.id,
      entity: 'category',
      entityLabel: 'Kategori',
      title: c.name,
      meta: c.type === 'income' ? 'Kategori Pemasukan' : 'Kategori Pengeluaran',
      amount: null,
      date: null,
      deleted_at: c.deleted_at,
      daysLeft: getTrashDaysLeft(c.deleted_at),
    })),
  ];

  return items.sort((a, b) => new Date(b.deleted_at).getTime() - new Date(a.deleted_at).getTime());
}

// --- Transaksi (via RPC atomik agar saldo selalu sinkron & anti double count) ---
export async function softDeleteTransaction(transactionId) {
  const { data, error } = await supabase.rpc('soft_delete_transaction', {
    p_transaction_id: transactionId,
  });
  if (error) throw error;
  return data;
}

export async function restoreTransaction(transactionId) {
  const { data, error } = await supabase.rpc('restore_transaction', {
    p_transaction_id: transactionId,
  });
  if (error) throw error;
  return data;
}

export async function hardDeleteTrashedTransaction(transactionId) {
  const { data, error } = await supabase.rpc('hard_delete_trashed_transaction', {
    p_transaction_id: transactionId,
  });
  if (error) throw error;
  return data;
}

// --- Catatan Keuangan ---
export async function softDeleteNote(userId, noteId) {
  const { error } = await supabase
    .from('financial_notes')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', noteId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function restoreNote(userId, noteId) {
  const { error } = await supabase
    .from('financial_notes')
    .update({ deleted_at: null })
    .eq('id', noteId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function hardDeleteNote(userId, noteId) {
  const { error } = await supabase
    .from('financial_notes')
    .delete()
    .eq('id', noteId)
    .eq('user_id', userId);
  if (error) throw error;
}

// --- Kategori ---
export async function softDeleteCategory(userId, categoryId) {
  const [txRes, noteRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('category_id', categoryId)
      .is('deleted_at', null),
    supabase
      .from('financial_note_items')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('category_id', categoryId),
  ]);
  if (txRes.error) throw txRes.error;
  if (noteRes.error) throw noteRes.error;
  if ((txRes.count ?? 0) > 0 || (noteRes.count ?? 0) > 0) {
    throw new Error('Kategori masih digunakan oleh transaksi aktif atau item catatan.');
  }

  const { error } = await supabase
    .from('categories')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', categoryId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function restoreCategory(userId, categoryId) {
  const { error } = await supabase
    .from('categories')
    .update({ deleted_at: null })
    .eq('id', categoryId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function hardDeleteCategory(userId, categoryId) {
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', categoryId)
    .eq('user_id', userId);
  if (error) throw error;
}

// --- Kantong ---
export async function restorePocket(userId, pocketId) {
  const nowNull = { deleted_at: null };
  const { error } = await supabase
    .from('pockets')
    .update(nowNull)
    .eq('id', pocketId)
    .eq('user_id', userId);
  if (error) throw error;
  await supabase
    .from('allocations')
    .update(nowNull)
    .eq('pocket_id', pocketId)
    .eq('user_id', userId);
}

export async function hardDeletePocket(userId, pocketId) {
  const { error } = await supabase
    .from('pockets')
    .delete()
    .eq('id', pocketId)
    .eq('user_id', userId);
  if (error) throw error;
}

// --- Alokasi ---
export async function restoreAllocation(userId, alloc) {
  const { data: pocket, error: pErr } = await supabase
    .from('pockets')
    .select('id, deleted_at')
    .eq('id', alloc.pocket_id)
    .eq('user_id', userId)
    .maybeSingle();
  if (pErr) throw pErr;
  if (!pocket || pocket.deleted_at) {
    throw new Error('Pulihkan Kantong induk terlebih dahulu sebelum memulihkan pos alokasi ini.');
  }

  // Dipulihkan dengan saldo 0 agar tidak merusak aturan Total Allocation = Saldo Pocket.
  const { error } = await supabase
    .from('allocations')
    .update({ deleted_at: null, balance: 0 })
    .eq('id', alloc.id)
    .eq('user_id', userId);
  if (error) throw error;

  await supabase
    .from('pockets')
    .update({ has_allocation: true })
    .eq('id', alloc.pocket_id)
    .eq('user_id', userId);
}

export async function hardDeleteAllocation(userId, allocId) {
  const { error } = await supabase
    .from('allocations')
    .delete()
    .eq('id', allocId)
    .eq('user_id', userId);
  if (error) throw error;
}

// --- Target Tabungan ---
export async function restoreGoal(userId, goal) {
  const { data: pocket, error: pErr } = await supabase
    .from('pockets')
    .select('id, current_balance, deleted_at')
    .eq('id', goal.pocket_id)
    .eq('user_id', userId)
    .maybeSingle();
  if (pErr) throw pErr;
  if (!pocket || pocket.deleted_at) {
    throw new Error('Pulihkan Kantong induk terlebih dahulu sebelum memulihkan Target ini.');
  }

  let syncedAmount = Number(pocket.current_balance) || 0;
  if (goal.allocation_id) {
    const { data: alloc, error: aErr } = await supabase
      .from('allocations')
      .select('id, balance, deleted_at')
      .eq('id', goal.allocation_id)
      .eq('user_id', userId)
      .maybeSingle();
    if (aErr) throw aErr;
    if (!alloc || alloc.deleted_at) {
      throw new Error('Pulihkan pos alokasi wadah terlebih dahulu sebelum memulihkan Target ini.');
    }
    syncedAmount = Number(alloc.balance) || 0;
  }

  const { error } = await supabase
    .from('goals')
    .update({ deleted_at: null, current_amount: syncedAmount })
    .eq('id', goal.id)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function hardDeleteGoal(userId, goalId) {
  const { error } = await supabase
    .from('goals')
    .delete()
    .eq('id', goalId)
    .eq('user_id', userId);
  if (error) throw error;
}

// Dispatcher tunggal untuk aksi Pulihkan & Hapus Permanen dari halaman /trash.
export async function restoreTrashItem(userId, item) {
  switch (item.entity) {
    case 'transaction':
      return restoreTransaction(item.id);
    case 'note':
      return restoreNote(userId, item.id);
    case 'category':
      return restoreCategory(userId, item.id);
    case 'pocket':
      return restorePocket(userId, item.id);
    case 'allocation':
      return restoreAllocation(userId, item);
    case 'goal':
      return restoreGoal(userId, item);
    default:
      throw new Error('Jenis item tidak dikenali.');
  }
}

export async function hardDeleteTrashItem(userId, item) {
  switch (item.entity) {
    case 'transaction':
      return hardDeleteTrashedTransaction(item.id);
    case 'note':
      return hardDeleteNote(userId, item.id);
    case 'category':
      return hardDeleteCategory(userId, item.id);
    case 'pocket':
      return hardDeletePocket(userId, item.id);
    case 'allocation':
      return hardDeleteAllocation(userId, item.id);
    case 'goal':
      return hardDeleteGoal(userId, item.id);
    default:
      throw new Error('Jenis item tidak dikenali.');
  }
}
