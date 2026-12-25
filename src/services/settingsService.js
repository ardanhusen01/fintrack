// Mengimpor koneksi database dan penyimpanan Supabase tunggal aplikasi FinTrack.
import { supabase } from '../lib/supabaseClient';

// Ukuran maksimum foto profil yang diizinkan (2 MB dalam byte).
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
// Daftar tipe MIME gambar yang diperbolehkan untuk foto profil.
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Memeriksa ketersediaan username melalui fungsi RPC public.is_username_available.
export async function checkUsernameAvailable(username) {
  // Memanggil RPC agar pengecekan mengabaikan ID pengguna yang sedang login.
  const { data, error } = await supabase.rpc('is_username_available', {
    // Nama pengguna tanpa spasi berlebih.
    p_username: username.trim(),
  });
  // Melempar error jika pemeriksaan gagal.
  if (error) throw error;
  // Mengembalikan boolean true jika tersedia, false jika sudah dipakai.
  return Boolean(data);
}

// Mengunggah foto profil baru ke bucket 'avatars' lalu menyimpan URL publiknya ke profiles.
export async function uploadUserAvatar(userId, file) {
  // Memastikan file dipilih.
  if (!file) {
    throw new Error('Pilih file gambar terlebih dahulu.');
  }
  // Memvalidasi format file gambar yang aman.
  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    throw new Error('Format foto harus JPG, PNG, atau WEBP.');
  }
  // Memvalidasi ukuran maksimal 2 MB agar unggahan cepat dan hemat penyimpanan.
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Ukuran foto maksimal 2 MB.');
  }

  // Menentukan ekstensi file sesuai tipe MIME.
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  // Path mengikuti kebijakan RLS Storage: folder pertama wajib sama dengan auth.uid().
  const filePath = `${userId}/avatar.${ext}`;

  // Mengunggah file ke bucket 'avatars' dengan menimpa file lama bila sudah ada.
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true, contentType: file.type });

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
