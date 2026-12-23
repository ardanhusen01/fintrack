// Mengimpor ikon dompet (Wallet) dari pustaka lucide-react
import { Wallet } from 'lucide-react';

// Pemetaan kelas ukuran Tailwind untuk tiga variasi ukuran logo: kecil (sm), sedang (md), dan besar (lg)
const SIZE_CLASSES = {
  // Ukuran kecil
  sm: {
    badge: 'h-8 w-8 rounded-lg',
    icon: 16,
    text: 'text-base',
  },
  // Ukuran sedang (default)
  md: {
    badge: 'h-9 w-9 rounded-xl',
    icon: 18,
    text: 'text-lg',
  },
  // Ukuran besar
  lg: {
    badge: 'h-11 w-11 rounded-2xl',
    icon: 22,
    text: 'text-xl',
  },
};

/**
 * Logo FinTrack sementara menggunakan ikon dompet (dapat diganti ke logo custom di 1 file).
 */
// Komponen logo FinTrack dengan dukungan ukuran, warna terbalik (untuk latar gelap), dan opsi menyembunyikan teks
export default function BrandLogo({
  // Ukuran logo, default sedang ('md')
  size = 'md',
  // Jika true, warna logo disesuaikan agar kontras di atas latar belakang gelap
  inverted = false,
  // Jika false, hanya ikon dompet yang ditampilkan tanpa tulisan "FinTrack"
  showWordmark = true,
  // Kelas CSS tambahan opsional dari komponen pemanggil
  className = '',
}) {
  // Memilih konfigurasi ukuran; jika nilai size tidak dikenal, gunakan ukuran 'md'
  const scale = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  // Menentukan gaya warna kotak ikon berdasarkan mode inverted
  const badgeStyle = inverted
    ? 'bg-white/15 text-white border border-white/20'
    : 'bg-navy text-white shadow-xs';
  // Menentukan warna teks "FinTrack" berdasarkan mode inverted
  const wordmarkStyle = inverted ? 'text-white' : 'text-foreground';

  // Merender elemen logo
  return (
    // Pembungkus sejajar horizontal dengan jarak antar ikon dan teks, serta mencegah teks terseleksi saat diklik
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Kotak ikon dompet dekoratif (aria-hidden agar tidak dibaca ganda oleh pembaca layar) */}
      <span
        className={`inline-flex shrink-0 items-center justify-center ${scale.badge} ${badgeStyle}`}
        aria-hidden="true"
      >
        {/* Ikon dompet dari lucide-react dengan ukuran mengikuti prop size */}
        <Wallet size={scale.icon} strokeWidth={2} />
      </span>

      {/* Menampilkan tulisan merek "FinTrack" hanya jika showWordmark bernilai true */}
      {showWordmark && (
        <span className={`font-bold tracking-tight ${scale.text} ${wordmarkStyle}`}>
          FinTrack
        </span>
      )}
    </div>
  );
}
