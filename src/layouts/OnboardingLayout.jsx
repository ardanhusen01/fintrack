// Mengambil komponen tombol Button dari library UI HeroUI
import { Button } from '@heroui/react';
// Mengambil ikon centang, panah kanan, keluar, bulan, dan matahari dari lucide-react
import { Check, ChevronRight, LogOut, Moon, Sun } from 'lucide-react';
// Mengambil komponen logo FinTrack
import BrandLogo from '../components/ui/BrandLogo';
// Mengambil hook useAuth untuk mengakses fungsi keluar (signOut)
import { useAuth } from '../context/AuthContext';
// Mengambil hook useTheme untuk membaca dan mengubah tema terang/gelap
import { useTheme } from '../context/ThemeContext';

/**
 * Kerangka halaman Pengaturan Awal 2 langkah (Kantong Pertama -> Bagi Alokasi).
 */
// Komponen layout untuk membungkus halaman onboarding langkah 1 dan langkah 2
export default function OnboardingLayout({ currentStep = 1, children }) {
  // Mengambil status tema saat ini dan fungsi untuk menggantinya
  const { theme, toggleTheme } = useTheme();
  // Mengambil fungsi signOut agar pengguna bisa keluar jika diinginkan
  const { signOut } = useAuth();

  // Bernilai true jika pengguna sudah melewati langkah 1 (sedang di langkah 2)
  const isStep1Done = currentStep > 1;
  // Bernilai true jika pengguna sedang berada di langkah 2
  const isStep2Active = currentStep === 2;

  // Mengembalikan kerangka halaman dengan bar atas mengambang dan konten di tengah
  return (
    // Pembungkus utama minimal setinggi layar penuh dengan warna latar tema aktif
    <div className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 sm:py-8">
      {/* Floating Top Pill Bar */}
      <header className="ft-dock mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-full px-4 py-2.5 sm:px-5">
        {/* Logo FinTrack ukuran kecil di sisi kiri header */}
        <BrandLogo size="sm" />

        {/* Indikator 2 Langkah */}
        <nav aria-label="Tahapan pengaturan awal" className="flex items-center gap-1.5 sm:gap-2">
          {/* Pil penanda Langkah 1: berubah hijau lembut jika selesai, biru tua jika aktif */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              isStep1Done
                ? 'bg-income-soft text-income-soft-text'
                : 'bg-navy text-white'
            }`}
          >
            {/* Jika langkah 1 selesai tampilkan ikon centang, jika belum tampilkan angka 1. */}
            {isStep1Done ? (
              // Ikon centang tanda langkah 1 sudah selesai
              <Check size={13} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              // Nomor urutan langkah 1
              <span>1.</span>
            )}
            {/* Nama langkah 1 */}
            <span>Kantong Pertama</span>
          </span>

          {/* Ikon panah kecil pemisah antara langkah 1 dan langkah 2 */}
          <ChevronRight size={14} className="shrink-0 text-muted" aria-hidden="true" />

          {/* Pil penanda Langkah 2: berwarna biru tua saat aktif, abu-abu lembut saat belum */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              isStep2Active
                ? 'bg-navy text-white'
                : 'bg-surface-secondary text-muted'
            }`}
          >
            {/* Nomor urutan langkah 2 */}
            <span>2.</span>
            {/* Nama langkah 2 */}
            <span>Bagi Alokasi</span>
          </span>
        </nav>

        {/* Kumpulan tombol aksi di sisi kanan header */}
        <div className="flex items-center gap-1.5">
          {/* Tombol ganti tema terang/gelap */}
          <Button
            variant="secondary"
            size="sm"
            onPress={toggleTheme}
            aria-label={theme === 'dark' ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
            className="rounded-full"
          >
            {/* Menampilkan ikon matahari saat gelap atau ikon bulan saat terang */}
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            {/* Teks mode tema yang disembunyikan di layar ponsel kecil */}
            <span className="hidden sm:inline">
              {/* Menyesuaikan teks tombol berdasarkan tema aktif */}
              {theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
            </span>
          </Button>

          {/* Tombol keluar dari akun */}
          <Button
            variant="ghost"
            size="sm"
            onPress={signOut}
            aria-label="Keluar dari akun"
            className="rounded-full text-muted hover:text-foreground"
          >
            {/* Ikon keluar (panah meninggalkan pintu) */}
            <LogOut size={15} />
            {/* Teks Keluar yang hanya tampil di layar lebih lebar dari ponsel */}
            <span className="hidden sm:inline">Keluar</span>
          </Button>
        </div>
      </header>

      {/* Area konten utama halaman onboarding dengan lebar maksimal 680px di tengah layar */}
      <main className="mx-auto mt-8 w-full max-w-[680px]">{children}</main>
    </div>
  );
}