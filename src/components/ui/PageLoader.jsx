// Mengimpor komponen logo FinTrack untuk ditampilkan di atas indikator loading
import BrandLogo from './BrandLogo';

/**
 * Layar loading minimalis saat aplikasi memeriksa sesi autentikasi atau menyiapkan workspace.
 */
// Komponen layar loading penuh dengan teks keterangan yang bisa diubah lewat prop label
export default function PageLoader({ label = 'Memuat FinTrack...' }) {
  // Merender tampilan loading di tengah layar
  return (
    // Wadah setinggi layar penuh dengan posisi konten tepat di tengah, lengkap dengan atribut aksesibilitas status
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-6 text-foreground"
      role="status"
      aria-live="polite"
    >
      {/* Menampilkan logo FinTrack ukuran besar */}
      <BrandLogo size="lg" />

      {/* Baris berisi animasi lingkaran berputar (spinner) dan teks status loading */}
      <div className="flex items-center gap-3">
        {/* Lingkaran animasi putar sederhana memakai utilitas animate-spin Tailwind */}
        <span
          className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent"
          aria-hidden="true"
        />
        {/* Teks informasi proses yang sedang berlangsung */}
        <p className="text-sm font-medium text-muted">{label}</p>
      </div>
    </div>
  );
}
