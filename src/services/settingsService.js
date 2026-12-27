// Mengimpor koneksi database dan penyimpanan Supabase tunggal aplikasi FinTrack.
import { supabase } from '../lib/supabaseClient';
// Mengimpor kompresor gambar ringan berbasis <canvas> bawaan browser.
import { compressImageFile } from '../utils/imageCompressor';

// Memeriksa ketersediaan username melalui fungsi RPC public.is_username_available.
export async function checkUsernameAvailable(username) {
  const { data, error } = await supabase.rpc('is_username_available', {
    p_username: username.trim(),
  });
  if (error) throw error;
  return Boolean(data);
}

// Mengompres, menghapus file avatar lama (orphan), lalu mengunggah foto profil baru ke bucket 'avatars'.
export async function uploadUserAvatar(userId, file) {
  const { file: preparedFile, ext, mimeType } = await compressImageFile(file, {
    maxSize: 512,
    quality: 0.8,
    maxResultBytes: 2 * 1024 * 1024,
  });

  // Path mengikuti kebijakan RLS Storage: folder pertama wajib sama dengan auth.uid().
  const filePath = `${userId}/avatar.${ext}`;

  // Bersihkan file avatar lama di folder user yang berbeda ekstensi agar tidak menjadi orphan file.
  try {
    const { data: existingFiles } = await supabase.storage.from('avatars').list(userId);
    const toRemove = (existingFiles || [])
      .map((item) => `${userId}/${item.name}`)
      .filter((fullPath) => fullPath !== filePath);
    if (toRemove.length > 0) {
      await supabase.storage.from('avatars').remove(toRemove);
    }
  } catch {
    // Jangan gagalkan upload baru bila pembersihan file lama terkendala.
  }

  // Mengunggah file terkompresi ke bucket 'avatars' dengan menimpa file lama bila sama nama.
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, preparedFile, { upsert: true, contentType: mimeType });

  // Melempar error bila proses unggah ke Storage gagal.
  if (uploadError) throw uploadError;

  // Mengambil URL publik gambar lalu menambah parameter waktu agar cache browser langsung segar.
  const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(filePath);
  const avatarUrl = `${urlData.publicUrl}?t=${Date.now()}`;

  // Menyimpan URL foto profil terbaru ke tabel profiles.
  const { error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', userId);

  // Melempar error bila gagal memperbarui baris profil.
  if (updateError) throw updateError;
  // Mengembalikan URL foto terbaru.
  return avatarUrl;
}

// Menghapus akun pengguna secara permanen: verifikasi ulang -> bersihkan Storage -> RPC -> bersihkan localStorage -> signOut.
export async function deleteMyAccount({ user, password = '', confirmEmail = '' }) {
  if (!user?.id || !user?.email) {
    throw new Error('Sesi akun tidak ditemukan. Silakan masuk kembali.');
  }

  const isOAuthOnly =
    Array.isArray(user?.app_metadata?.providers) &&
    !user.app_metadata.providers.includes('email');

  if (isOAuthOnly) {
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      throw new Error('Alamat email konfirmasi tidak cocok.');
    }
  } else {
    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });
    if (authErr) {
      throw new Error('Kata sandi saat ini salah. Silakan coba lagi.');
    }
  }

  // Best-effort hapus seluruh file avatar milik user dari bucket Storage.
  try {
    const { data: files } = await supabase.storage.from('avatars').list(user.id);
    const paths = (files || []).map((item) => `${user.id}/${item.name}`);
    if (paths.length > 0) {
      await supabase.storage.from('avatars').remove(paths);
    }
  } catch {
    // Jangan kunci penghapusan akun bila pembersihan file Storage mengalami kendala sementara.
  }

  const { error: rpcError } = await supabase.rpc('delete_my_account');
  if (rpcError) throw rpcError;

  // Bersihkan seluruh key localStorage milik user.id ini (termasuk status tour & practiceTxId).
  try {
    const keysToRemove = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.includes(user.id)) keysToRemove.push(k);
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Abaikan bila localStorage diblokir browser.
  }

  await supabase.auth.signOut({ scope: 'local' });
}

// Memperbarui nama lengkap dan username pengguna di tabel profiles.
export async function updateUserProfile(userId, { fullName, username }) {
  // Merapikan spasi pada input nama lengkap dan username.
  const cleanName = fullName.trim();
  const cleanUsername = username.trim().toLowerCase();

  // Memeriksa keunikan username sebelum disimpan.
  const available = await checkUsernameAvailable(cleanUsername);
  if (!available) {
    throw new Error('Nama pengguna sudah digunakan. Silakan pilih yang lain.');
  }

  // Menyimpan perubahan ke tabel profiles.
  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: cleanName, username: cleanUsername })
    .eq('id', userId)
    .select('*')
    .single();

  // Melempar error bila pembaruan gagal.
  if (error) throw error;
  // Mengembalikan data profil terbaru.
  return data;
}

// Memperbarui preferensi aplikasi (tema atau format tanggal) ke tabel profiles.
export async function updateUserPreferences(userId, payload) {
  // Menyiapkan kolom yang dikirim saja agar tidak menimpa kolom lain.
  const updates = {};
  if (payload.theme) updates.theme = payload.theme;
  if (payload.date_format) updates.date_format = payload.date_format;

  // Mengirim perintah UPDATE ke Supabase.
  const { error } = await supabase.from('profiles').update(updates).eq('id', userId);
  // Melempar error bila gagal menyimpan preferensi.
  if (error) throw error;
}

// Mengubah kata sandi akun pengguna aktif melalui Supabase Auth.
export async function updateUserPassword(newPassword) {
  // Meminta Supabase Auth mengganti kata sandi sesi aktif.
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  // Melempar error jika gagal (mis. kata sandi terlalu lemah atau sesi kedaluwarsa).
  if (error) throw error;
}

// Mengambil seluruh kategori milik pengguna (pemasukan & pengeluaran).
export async function fetchCategories(userId) {
  // Query tabel categories diurutkan berdasarkan jenis lalu abjad nama.
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, type, icon, color, created_at')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('type', { ascending: true })
    .order('name', { ascending: true });

  // Melempar error bila query gagal.
  if (error) throw error;
  // Mengembalikan array kategori (kosong jika belum ada).
  return data || [];
}

// Menambahkan kategori baru ke tabel categories.
export async function createCategory(userId, { name, type, icon, color }) {
  // Menyimpan baris kategori baru milik user.
  const { data, error } = await supabase
    .from('categories')
    .insert({
      user_id: userId,
      name: name.trim(),
      type,
      icon: icon || 'more_horiz',
      color: color || '#142B4A',
    })
    .select('*')
    .single();

  // Melempar error bila gagal (mis. nama kategori kembar pada jenis yang sama).
  if (error) throw error;
  // Mengembalikan kategori yang baru dibuat.
  return data;
}

// Memperbarui nama, ikon, atau warna kategori yang sudah ada.
export async function updateCategory(userId, categoryId, { name, icon, color }) {
  // Menyimpan perubahan kategori tanpa mengubah jenisnya agar konsisten dengan riwayat transaksi.
  const { data, error } = await supabase
    .from('categories')
    .update({
      name: name.trim(),
      icon: icon || 'more_horiz',
      color: color || '#142B4A',
    })
    .eq('id', categoryId)
    .eq('user_id', userId)
    .select('*')
    .single();

  // Melempar error bila pembaruan gagal.
  if (error) throw error;
  // Mengembalikan data kategori terbaru.
  return data;
}

// Menghapus kategori dengan pengecekan aman agar tidak merusak transaksi atau catatan lama.
export async function deleteCategory(userId, categoryId) {
  // Mengecek pemakaian kategori di transaksi dan item catatan secara paralel.
  const [txRes, noteRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('category_id', categoryId),
    supabase
      .from('financial_note_items')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('category_id', categoryId),
  ]);

  if (txRes.error) throw txRes.error;
  if (noteRes.error) throw noteRes.error;

  // Tolak hapus bila kategori masih dipakai oleh transaksi atau catatan.
  if ((txRes.count ?? 0) > 0 || (noteRes.count ?? 0) > 0) {
    throw new Error(
      'Kategori tidak dapat dihapus karena masih digunakan pada riwayat transaksi atau catatan.'
    );
  }

  // Menghapus baris kategori dari Supabase.
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', categoryId)
    .eq('user_id', userId);

  if (error) throw error;
}
