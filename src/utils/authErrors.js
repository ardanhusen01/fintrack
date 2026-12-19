/**
 * Helper validasi akun dan penerjemah pesan error Supabase Auth ke Bahasa Indonesia.
 */

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

/**
 * Menormalkan nama pengguna menjadi huruf kecil tanpa spasi tepi.
 */
export function normalizeUsername(value) {
  return String(value ?? '').trim().toLowerCase();
}

/**
 * Memeriksa format nama pengguna (3-24 karakter: huruf kecil, angka, atau garis bawah).
 */
export function isValidUsernameFormat(value) {
  return USERNAME_REGEX.test(normalizeUsername(value));
}

/**
 * Menerjemahkan error Supabase Auth menjadi pesan Bahasa Indonesia yang ramah bagi pengguna.
 */
export function translateAuthError(error) {
  const rawMessage =
    typeof error === 'string'
      ? error
      : error?.message || error?.error_description || '';
  const msg = rawMessage.toLowerCase();

  if (!msg) {
    return 'Terjadi kendala saat memproses permintaan Anda. Silakan coba lagi.';
  }

  if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
    return 'Email atau kata sandi salah. Silakan periksa kembali.';
  }

  if (msg.includes('email not confirmed')) {
    return 'Email Anda belum dikonfirmasi. Silakan cek kotak masuk atau folder spam email Anda.';
  }

  if (
    msg.includes('user already registered') ||
    msg.includes('already been registered') ||
    msg.includes('already exists')
  ) {
    return 'Email ini sudah terdaftar. Silakan masuk atau gunakan menu Lupa Kata Sandi.';
  }

  if (msg.includes('password should be at least')) {
    return 'Kata sandi minimal terdiri dari 6 karakter.';
  }

  if (
    msg.includes('new password should be different') ||
    msg.includes('same as the old password')
  ) {
    return 'Kata sandi baru tidak boleh sama dengan kata sandi sebelumnya.';
  }

  if (
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('for security purposes')
  ) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Mohon tunggu sebentar lalu coba lagi.';
  }

  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Format alamat email tidak valid. Pastikan penulisannya sudah benar.';
  }

  if (
    msg.includes('expired') ||
    msg.includes('invalid token') ||
    msg.includes('auth session missing') ||
    msg.includes('session missing')
  ) {
    return 'Tautan pemulihan sudah tidak berlaku atau kedaluwarsa. Silakan minta tautan baru.';
  }

  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return 'Koneksi internet bermasalah. Periksa jaringan Anda lalu coba lagi.';
  }

  return 'Terjadi kendala saat memproses akun Anda. Silakan coba beberapa saat lagi.';
}

/**
 * Menilai tingkat kekuatan kata sandi ke dalam 4 tingkatan berbahasa Indonesia.
 */
export function evaluatePasswordStrength(password) {
  const value = String(password ?? '');
  if (!value) {
    return {
      score: 0,
      label: '',
      colorClass: 'bg-border',
      textClass: 'text-muted',
    };
  }

  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value) || /[^a-zA-Z0-9]/.test(value)) score += 1;

  if (score <= 1) {
    return {
      score: 1,
      label: 'Lemah',
      colorClass: 'bg-danger',
      textClass: 'text-danger',
    };
  }

  if (score === 2) {
    return {
      score: 2,
      label: 'Cukup',
      colorClass: 'bg-warning',
      textClass: 'text-warning',
    };
  }

  if (score === 3) {
    return {
      score: 3,
      label: 'Baik',
      colorClass: 'bg-accent',
      textClass: 'text-accent',
    };
  }

  return {
    score: 4,
    label: 'Kuat',
    colorClass: 'bg-income',
    textClass: 'text-income',
  };
}
