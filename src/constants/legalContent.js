/**
 * Konten resmi Syarat & Ketentuan Layanan serta Kebijakan Privasi FinTrack.
 * Disimpan terpusat agar dapat dipakai ulang pada halaman Daftar dan Pengaturan.
 */
export const LEGAL_DOCUMENTS = {
  terms: {
    title: 'Syarat & Ketentuan Layanan',
    subtitle: 'Ketentuan penggunaan aplikasi pencatatan keuangan pribadi FinTrack.',
    items: [
      'FinTrack adalah aplikasi untuk mencatat keuangan pribadi. FinTrack bukan bank atau dompet digital dan tidak menyimpan maupun memindahkan uang sungguhan.',
      'Semua saldo, kantong, alokasi, dan transaksi di FinTrack adalah catatan yang Anda isi sendiri. Kebenaran datanya menjadi tanggung jawab pengguna.',
      'Pengguna wajib menjaga kerahasiaan kata sandi akunnya masing-masing.',
      'Satu akun digunakan untuk satu pengguna.',
    ],
  },
  privacy: {
    title: 'Kebijakan Privasi',
    subtitle: 'Informasi pengelolaan data akun dan catatan keuangan Anda di FinTrack.',
    items: [
      'Data yang kami simpan: nama lengkap, nama pengguna, alamat email, foto profil (jika diunggah), preferensi tampilan, dan semua catatan keuangan yang Anda buat.',
      'Data disimpan di layanan database Supabase. Catatan keuangan Anda dilindungi pembatasan akses per akun sehingga hanya bisa dibuka oleh akun Anda sendiri.',
      'Foto profil yang diunggah bersifat publik dan dapat diakses oleh siapa saja yang memiliki tautan gambarnya.',
      'Data hanya digunakan untuk menjalankan fitur aplikasi FinTrack.',
      'Fitur hapus akun mandiri belum tersedia pada versi saat ini dan akan ditambahkan setelah kebijakan penghapusan akun ditetapkan.',
    ],
  },
};
