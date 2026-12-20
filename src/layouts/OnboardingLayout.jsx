import { Button } from '@heroui/react';
import { Check, ChevronRight, LogOut, Moon, Sun } from 'lucide-react';
import BrandLogo from '../components/ui/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

/**
 * Kerangka halaman Pengaturan Awal 2 langkah (Kantong Pertama -> Bagi Alokasi).
 */
export default function OnboardingLayout({ currentStep = 1, children }) {
  const { theme, toggleTheme } = useTheme();
  const { signOut } = useAuth();

  const isStep1Done = currentStep > 1;
  const isStep2Active = currentStep === 2;

  return (
    <div className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 sm:py-8">
      {/* Floating Top Pill Bar */}
      <header className="ft-dock mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-full px-4 py-2.5 sm:px-5">
        <BrandLogo size="sm" />

        {/* Indikator 2 Langkah */}
        <nav aria-label="Tahapan pengaturan awal" className="flex items-center gap-1.5 sm:gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              isStep1Done
                ? 'bg-income-soft text-income-soft-text'
                : 'bg-navy text-white'
            }`}
          >
            {isStep1Done ? (
              <Check size={13} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <span>1.</span>
            )}
            <span>Kantong Pertama</span>
          </span>

          <ChevronRight size={14} className="shrink-0 text-muted" aria-hidden="true" />

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              isStep2Active
                ? 'bg-navy text-white'
                : 'bg-surface-secondary text-muted'
            }`}
          >
            <span>2.</span>
            <span>Bagi Alokasi</span>
          </span>
        </nav>

        <div className="flex items-center gap-1.5">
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
      </header>

      <main className="mx-auto mt-8 w-full max-w-[680px]">{children}</main>
    </div>
  );
}
