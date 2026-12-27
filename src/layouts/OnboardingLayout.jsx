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
    // Pembungkus utama minimal setinggi layar penuh dengan jarak aman notch/status bar iOS (safe-area-inset-top)
    <div
      className="min-h-screen bg-background px-4 pb-6 text-foreground sm:px-6 sm:pb-8"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
    >
      {/* Navbar Onboarding: 2 baris simetris & rounded-2xl di mobile (< md), 1 baris & rounded-full di desktop (md+) */}
      <header className="ft-dock mx-auto grid max-w-4xl grid-cols-[1fr_auto] items-center gap-x-2 gap-y-2.5 rounded-2xl px-4 py-3 md:flex md:items-center md:justify-between md:gap-3 md:rounded-full md:px-5 md:py-2.5">
        {/* Baris 1 Kiri (Mobile) / Kiri (Desktop): Logo FinTrack */}
        <div className="md:order-1">
          <BrandLogo size="sm" />
        </div>

        {/* Baris 1 Kanan (Mobile) / Kanan (Desktop): Tombol Tema & Keluar */}
        <div className="flex items-center justify-end gap-1.5 md:order-3">
          {/* Tombol ganti tema terang/gelap */}
          <Button
            variant="secondary"
            size="sm"
            onPress={toggleTheme}
            aria-label={theme === 'dark' ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
            className="rounded-full"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            <span className="hidden sm:inline">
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
            <LogOut size={15} />
            <span className="hidden sm:inline">Keluar</span>
          </Button>
        </div>

        {/* Baris 2 Full-Width Rata Tengah (Mobile) / Tengah (Desktop): Indikator 2 Langkah */}
        <nav
          aria-label="Tahapan pengaturan awal"
          className="col-span-2 flex items-center justify-center gap-1.5 border-t border-border/70 pt-2.5 md:order-2 md:col-span-1 md:border-t-0 md:pt-0 sm:gap-2"
        >
          {/* Pil penanda Langkah 1 */}
          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-3 sm:text-xs ${
              isStep1Done
                ? 'bg-income-soft text-income-soft-text'
                : 'bg-navy text-white'
            }`}
          >
            {isStep1Done ? (
              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <span>1.</span>
            )}
            <span>Kantong Pertama</span>
          </span>

          {/* Ikon panah kecil pemisah antar langkah */}
          <ChevronRight size={14} className="shrink-0 text-muted" aria-hidden="true" />

          {/* Pil penanda Langkah 2 */}
          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-3 sm:text-xs ${
              isStep2Active
                ? 'bg-navy text-white'
                : 'bg-surface-secondary text-muted'
            }`}
          >
            <span>2.</span>
            <span>Bagi Alokasi</span>
          </span>
        </nav>
      </header>

      {/* Area konten utama halaman onboarding dengan lebar maksimal 680px di tengah layar */}
      <main className="mx-auto mt-6 w-full max-w-[680px] sm:mt-8">{children}</main>
    </div>
  );
}