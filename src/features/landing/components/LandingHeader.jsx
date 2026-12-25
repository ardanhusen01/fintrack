import { motion } from 'framer-motion';
import { ArrowRight, Moon, Sun, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useTheme } from '../../../context/ThemeContext';

const NAV_ITEMS = [
  { id: 'kantong', label: 'Kantong' },
  { id: 'arus-kas', label: 'Arus Kas' },
  { id: 'target', label: 'Target' },
  { id: 'laporan', label: 'Laporan' },
  { id: 'kreator', label: 'Kreator' },
];

/**
 * Header ringkas Landing Page (satu-satunya navigasi section):
 * - Highlight section aktif dengan `layoutId` Framer Motion mengikuti scroll
 * - Klik navigasi smooth scroll tanpa meninggalkan hash URL yang nyangkut
 * - Permukaan semi-solid bersih tanpa backdrop-blur berat di atas <canvas> WebGL
 */
export default function LandingHeader() {
  const { isDark, toggleTheme } = useTheme();
  const { user, hasPocket } = useAuth();
  const [activeId, setActiveId] = useState('');

  const appTarget = user ? (hasPocket ? '/dashboard' : '/onboarding/pocket') : '/login';

  useEffect(() => {
    const heroEl = document.getElementById('hero');
    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(Boolean);
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveId((prev) => (prev === visible[0].target.id ? prev : visible[0].target.id));
        }
      },
      { rootMargin: '-20% 0px -35% 0px', threshold: [0.15, 0.4, 0.65] }
    );

    sections.forEach((sec) => observer.observe(sec));

    const handleScrollReset = () => {
      if (heroEl && window.scrollY < heroEl.offsetHeight * 0.65) {
        setActiveId((prev) => (prev === '' ? prev : ''));
      }
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    };

    window.addEventListener('scroll', handleScrollReset, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleScrollReset);
    };
  }, []);

  const handleNavClick = (event, id) => {
    event.preventDefault();
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (id === 'hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40 px-4 pt-3 sm:px-6 sm:pt-4">
      <nav
        aria-label="Navigasi Landing Page"
        className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-3.5 py-2.5 shadow-[0_6px_24px_-12px_rgba(20,43,74,0.18)] sm:px-5"
      >
        <a
          href="#hero"
          onClick={(e) => handleNavClick(e, 'hero')}
          className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-[var(--foreground)]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#142B4A] text-white shadow-sm">
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base font-bold">FinTrack</span>
        </a>

        <div className="hidden items-center gap-1 text-sm md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => handleNavClick(e, item.id)}
                className={`relative rounded-xl px-3 py-1.5 text-xs font-medium transition-colors lg:text-sm ${
                  isActive
                    ? 'font-semibold text-[var(--foreground)]'
                    : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="header-active-nav"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-xl bg-[var(--surface-secondary)] ring-1 ring-[var(--border)]"
                  />
                )}
                {item.label}
              </a>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={isDark ? 'Mode terang' : 'Mode gelap'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--foreground)] transition-colors hover:opacity-90"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[#142B4A]" aria-hidden="true" />
            )}
          </button>

          {!user && (
            <Link
              to="/register"
              className="hidden h-9 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-secondary)] sm:inline-flex"
            >
              Daftar
            </Link>
          )}

          <Link
            to={appTarget}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#1E3A5F] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
          >
            <span>{user ? 'Buka Dashboard' : 'Masuk'}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
