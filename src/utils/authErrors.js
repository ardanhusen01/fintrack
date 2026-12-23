/**
 * Helper validasi akun dan penerjemah pesan error Supabase Auth ke Bahasa Indonesia.
 */

// Pola regex username: hanya huruf kecil a-z, angka 0-9, dan garis bawah (_), panjang 3-24 karakter
const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

/**
 * Menormalkan nama pengguna menjadi huruf kecil tanpa spasi tepi.
 */
export function normalizeUsername(value) {
  // Mengubah nilai jadi string, membuang spasi di awal/akhir, lalu mengubah ke huruf kecil
  return String(value ?? '').trim().toLowerCase();
}

/**
 * Memeriksa format nama pengguna (3-24 karakter: huruf kecil, angka, atau garis bawah).
 */
export function isValidUsernameFormat(value) {
  // Menormalkan input lebih dulu lalu mengujinya terhadap pola regex username
  return USERNAME_REGEX.test(normalizeUsername(value));
}

/**
 * Menerjemahkan error Supabase Auth menjadi pesan Bahasa Indonesia yang ramah bagi pengguna.
 */
export function translateAuthError(error) {
  // Mengambil teks pesan error asli baik jika error berupa string maupun objek
  const rawMessage =
    typeof error === 'string'
      ? error
      : error?.message || error?.error_description || '';
  // Mengubah pesan asli ke huruf kecil agar pencarian kata kunci tidak sensitif huruf besar/kecil
  const msg = rawMessage.toLowerCase();

  // Jika pesan error kosong, kembalikan pesan umum
  if (!msg) {
    return 'Terjadi kendala saat memproses permintaan Anda. Silakan coba lagi.';
  }

  // Error karena email atau kata sandi tidak cocok
  if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
    return 'Email atau kata sandi salah. Silakan periksa kembali.';
  }

  // Error karena pengguna belum mengklik tautan konfirmasi di email
  if (msg.includes('email not confirmed')) {
    return 'Email Anda belum dikonfirmasi. Silakan cek kotak masuk atau folder spam email Anda.';
  }

  // Error karena email sudah pernah digunakan untuk mendaftar
  if (
    msg.includes('user already registered') ||
    msg.includes('already been registered') ||
    msg.includes('already exists')
  ) {
    return 'Email ini sudah terdaftar. Silakan masuk atau gunakan menu Lupa Kata Sandi.';
  }

  // Error karena panjang kata sandi kurang dari batas minimum Supabase
  if (msg.includes('password should be at least')) {
    return 'Kata sandi minimal terdiri dari 6 karakter.';
  }

  // Error saat mengganti kata sandi tetapi kata sandi barunya sama dengan yang lama
  if (
    msg.includes('new password should be different') ||
    msg.includes('same as the old password')
  ) {
    return 'Kata sandi baru tidak boleh sama dengan kata sandi sebelumnya.';
  }

  // Error karena pengguna mengirim permintaan terlalu sering dalam waktu singkat
  if (
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('for security purposes')
  ) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Mohon tunggu sebentar lalu coba lagi.';
  }

  // Error karena format alamat email tidak sesuai aturan penulisan email
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Format alamat email tidak valid. Pastikan penulisannya sudah benar.';
  }

  // Error karena tautan reset password atau sesi autentikasi sudah kedaluwarsa/tidak valid
  if (
    msg.includes('expired') ||
    msg.includes('invalid token') ||
    msg.includes('auth session missing') ||
    msg.includes('session missing')
  ) {
    return 'Tautan pemulihan sudah tidak berlaku atau kedaluwarsa. Silakan minta tautan baru.';
  }

  // Error karena koneksi internet pengguna terputus atau gagal menghubungi server
  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return 'Koneksi internet bermasalah. Periksa jaringan Anda lalu coba lagi.';
  }

  // Pesan cadangan untuk error lain yang belum dikenali secara spesifik
  return 'Terjadi kendala saat memproses akun Anda. Silakan coba beberapa saat lagi.';
}

/**
 * Menilai tingkat kekuatan kata sandi ke dalam 4 tingkatan berbahasa Indonesia.
 */
export function evaluatePasswordStrength(password) {
  // Mengubah input kata sandi menjadi string aman
  const value = String(password ?? '');
  // Jika kolom kata sandi masih kosong, kembalikan skor 0 tanpa label
  if (!value) {
    return {
      score: 0,
      label: '',
      colorClass: 'bg-border',
      textClass: 'text-muted',
    };
  }

  // Menghitung skor kekuatan berdasarkan 4 kriteria keamanan (maksimal 4 poin)
  let score = 0;
  // +1 poin jika panjang minimal 6 karakter
  if (value.length >= 6) score += 1;
  // +1 poin jika panjang minimal 10 karakter
  if (value.length >= 10) score += 1;
  // +1 poin jika mengandung kombinasi huruf kecil dan huruf besar
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  // +1 poin jika mengandung angka atau simbol khusus
  if (/\d/.test(value) || /[^a-zA-Z0-9]/.test(value)) score += 1;

  // Skor 0 atau 1 dikategorikan sebagai Lemah (warna merah)
  if (score <= 1) {
    return {
      score: 1,
      label: 'Lemah',
      colorClass: 'bg-danger',
      textClass: 'text-danger',
    };
  }

  // Skor 2 dikategorikan sebagai Cukup (warna kuning/oranye)
  if (score === 2) {
    return {
      score: 2,
      label: 'Cukup',
      colorClass: 'bg-warning',
      textClass: 'text-warning',
    };
  }

  // Skor 3 dikategorikan sebagai Baik (warna biru aksen)
  if (score === 3) {
    return {
      score: 3,
      label: 'Baik',
      colorClass: 'bg-accent',
      textClass: 'text-accent',
    };
  }

  // Skor 4 dikategorikan sebagai Kuat (warna hijau)
  return {
    score: 4,
    label: 'Kuat',
    colorClass: 'bg-income',
    textClass: 'text-income',
  };
}
