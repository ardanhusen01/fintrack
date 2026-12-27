import { motion, MotionConfig, useScroll, useSpring, useTransform } from 'framer-motion';
import { ArrowDown, ArrowRight, Coffee } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import CreatorSection from './components/CreatorSection';
import DemoCashflow from './components/demos/DemoCashflow';
import DemoGoals from './components/demos/DemoGoals';
import DemoPdfReport from './components/demos/DemoPdfReport';
import DemoPocketAllocation from './components/demos/DemoPocketAllocation';
import LandingCanvas from './components/LandingCanvas';
import LandingHeader from './components/LandingHeader';
import LaptopStageFrame from './components/LaptopStageFrame';

function useMediaQuery(query, defaultValue = false) {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return defaultValue;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = (event) => setMatches(event.matches);
    setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/**
 * Landing Page 3D Scrollytelling FinTrack (versi polish performa & kontras).
 * - Zero React re-render per scroll pixel (style opacity/visibility di-update langsung via ref)
 * - Scrim kontras lembut di belakang teks Hero Light/Dark Mode agar tidak nabrak rambut karakter
 * - Panggung 4 fitur 2 kolom visual hidup + latar dot-grid CSS paralaks + indikator progres `layoutId`
 */
export default function LandingPage() {
  const { isDark } = useTheme();
  const { user, hasPocket } = useAuth();

  const heroTrackRef = useRef(null);
  const heroOverlayRef = useRef(null);
  const heroScrimRef = useRef(null);
  const canvasWrapRef = useRef(null);
  const zoomProgressRef = useRef(0);
  const isZoomedRef = useRef(false);
  const lastScrollTimeRef = useRef(0);
  const pausedStateRef = useRef(false);

  const [isCanvasPaused, setIsCanvasPaused] = useState(false);

  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)', false);
  const isMobile = useMediaQuery('(max-width: 767px)', false);

  const appTarget = user ? (hasPocket ? '/dashboard' : '/onboarding/pocket') : '/login';

  // Paralaks latar atmosferik ringan untuk area panggung setelah masuk laptop
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const orbTopY = useTransform(smoothProgress, [0, 1], [0, -120]);
  const orbBottomY = useTransform(smoothProgress, [0, 1], [0, 100]);

  // Listener scroll murni berbasis ref (tanpa setState per frame)
  useEffect(() => {
    const updateScroll = () => {
      const trackEl = heroTrackRef.current;
      if (!trackEl) return;

      lastScrollTimeRef.current = performance.now();

      const rect = trackEl.getBoundingClientRect();
      // Gunakan tinggi stabil viewport (visualViewport / innerHeight) agar progress tidak melompat saat address bar menyusut.
      const vh = window.visualViewport?.height || window.innerHeight;
      const scrollable = Math.max(rect.height - vh, 1);
      const trackProgress = Math.min(Math.max(-rect.top / scrollable, 0), 1);

      // 0..0.32 diam di over-the-shoulder, 0.32..0.88 zoom melengkung masuk ke Laptop_Screen
      const zoomNorm = Math.min(Math.max((trackProgress - 0.32) / 0.56, 0), 1);
      zoomProgressRef.current = zoomNorm;
      isZoomedRef.current = zoomNorm > 0.45;

      // Grace zone 0..0.18 solid agar kartu hero tidak keburu hilang saat address bar menyusut; selesai pudar di 0.34.
      const heroOp = Math.min(Math.max(1 - (trackProgress - 0.18) / 0.16, 0), 1);
      if (heroOverlayRef.current) {
        heroOverlayRef.current.style.opacity = String(heroOp);
        heroOverlayRef.current.style.visibility = heroOp <= 0.01 ? 'hidden' : 'visible';
      }

      // Veil/scrim kontras lembut hanya aktif saat teks hero terlihat;
      // kembali jernih 0 sebelum & selama proses zoom masuk ke laptop.
      const scrimOp = Math.min(Math.max(1 - trackProgress / 0.28, 0), 1);
      if (heroScrimRef.current) {
        heroScrimRef.current.style.opacity = String(scrimOp);
        heroScrimRef.current.style.visibility = scrimOp <= 0.01 ? 'hidden' : 'visible';
      }

      // Saat Light Mode di posisi paling awal, redupkan sedikit agar teks menonjol,
      // lalu naikkan mulus ke 1.0 penuh begitu user mulai scroll/zoom.
      const lightIntroClarity = isDark ? 1 : 0.78 + (1 - scrimOp) * 0.22;
      const zoomFadeOut = Math.min(Math.max(1 - (trackProgress - 0.84) / 0.16, 0), 1);
      const canvasOp = lightIntroClarity * zoomFadeOut;
      const shouldPause = trackProgress >= 0.99;

      if (canvasWrapRef.current) {
        canvasWrapRef.current.style.opacity = String(canvasOp);
        canvasWrapRef.current.style.visibility = shouldPause ? 'hidden' : 'visible';
        canvasWrapRef.current.style.pointerEvents = shouldPause ? 'none' : 'auto';
      }

      // setState hanya dipanggil tepat saat melintasi batas pause/resume
      if (pausedStateRef.current !== shouldPause) {
        pausedStateRef.current = shouldPause;
        setIsCanvasPaused(shouldPause);
      }
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    window.visualViewport?.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
      window.visualViewport?.removeEventListener('resize', updateScroll);
    };
  }, [isDark]);

  const backdropStyle = isDark
    ? {
        background:
          'radial-gradient(circle at 72% 20%, rgba(37, 99, 235, 0.20), transparent 44%), radial-gradient(circle at 20% 78%, rgba(20, 43, 74, 0.58), transparent 54%), linear-gradient(180deg, #0B1220 0%, #142B4A 52%, #0B1220 100%)',
      }
    : {
        background:
          'radial-gradient(circle at 76% 18%, rgba(37, 99, 235, 0.09), transparent 45%), radial-gradient(circle at 18% 72%, rgba(20, 43, 74, 0.05), transparent 52%), linear-gradient(180deg, #F8FAFC 0%, #EEF2F7 54%, #E6EEF8 100%)',
      };

  const heroScrimStyle = isDark
    ? {
        background:
          'radial-gradient(ellipse 68% 60% at 22% 48%, rgba(11, 18, 32, 0.72), transparent 72%)',
      }
    : {
        background:
          'radial-gradient(ellipse 72% 62% at 24% 46%, rgba(248, 250, 252, 0.90), rgba(248, 250, 252, 0.55) 45%, transparent 74%)',
      };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen overflow-x-clip text-[var(--foreground)]">
        {/* Latar gradien penuh 100lvh (bebas celah bawah saat address bar tablet menyusut) */}
        <div
          aria-hidden="true"
          style={backdropStyle}
          className="ft-hero-bg fixed inset-x-0 top-0 -z-30 transition-colors duration-300"
        />

        {/* Lapisan Kanvas WebGL dipisah dari sticky box → selalu penuh 100lvh tanpa garis potong gelap */}
        <div ref={canvasWrapRef} className="ft-hero-bg fixed inset-x-0 top-0 z-0">
          <LandingCanvas
            isDark={isDark}
            reducedMotion={reducedMotion}
            zoomProgressRef={zoomProgressRef}
            isZoomedRef={isZoomedRef}
            isPaused={isCanvasPaused}
            isMobile={isMobile}
            lastScrollTimeRef={lastScrollTimeRef}
          />
        </div>

        {/* Scrim kontras lembut di belakang area teks hero (memudar habis saat mulai scroll) */}
        <div
          ref={heroScrimRef}
          aria-hidden="true"
          style={heroScrimStyle}
          className="ft-hero-bg pointer-events-none fixed inset-x-0 top-0 z-[5]"
        />

        {/* Header semi-solid tanpa backdrop-blur berat */}
        <LandingHeader />

        {/* Zona Sticky UI Hero (hanya kartu teks — 100dvh aman di atas nav sistem tablet) */}
        <section id="hero" ref={heroTrackRef} className="pointer-events-none relative z-10 h-[210vh]">
          <div className="ft-hero-sticky sticky top-0 w-full">
            {/* Overlay teks Hero: kiri-tengah di desktop, adaptif tinggi layar (tablet landscape & laptop pendek) */}
            <div
              ref={heroOverlayRef}
              className="ft-hero-overlay pointer-events-none relative z-10 mx-auto flex h-full max-w-6xl items-start px-4 sm:px-6 md:items-center"
            >
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="ft-hero-card pointer-events-auto w-full max-w-md rounded-2xl border border-[#142B4A]/12 bg-white/62 shadow-[0_12px_36px_-22px_rgba(20,43,74,0.28)] dark:border-white/15 dark:bg-[#0B1220]/62 md:max-w-lg"
              >
                <span className="ft-hero-badge inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--muted)]">
                  <span className="h-2 w-2 rounded-full bg-[#16A36A]" aria-hidden="true" />
                  Pengelola Keuangan Pribadi
                </span>

                <h1 className="ft-hero-title font-bold tracking-tight text-[var(--foreground)]">
                  Atur arus kas dengan tenang, dari kantong hingga laporan.
                </h1>

                <p className="ft-hero-desc leading-relaxed text-[var(--muted)]">
                  Alokasikan saldo ke kantong, catat pemasukan & pengeluaran harian, pantau target
                  tabungan, dan ekspor laporan PDF rapi.
                </p>

                <div className="ft-hero-actions flex flex-wrap items-center gap-2.5">
                  {/* CTA Utama dengan shimmer & panah halus berkala (~3.8s) */}
                  <Link
                    to={appTarget}
                    className="ft-hero-btn group relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-[#142B4A] px-5 text-sm font-semibold text-white shadow-[0_8px_22px_-10px_rgba(20,43,74,0.65)] transition-all duration-200 hover:scale-[1.015] hover:bg-[#1E3A5F] hover:shadow-[0_12px_26px_-10px_rgba(37,99,235,0.55)] active:scale-[0.99] dark:bg-[#2563EB] dark:shadow-[0_8px_22px_-10px_rgba(37,99,235,0.75)] dark:hover:bg-[#1D4ED8]"
                  >
                    {!reducedMotion && (
                      <motion.span
                        aria-hidden="true"
                        initial={{ x: '-140%' }}
                        animate={{ x: '240%' }}
                        transition={{ duration: 1.05, repeat: Infinity, repeatDelay: 2.75, ease: 'easeInOut' }}
                        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                      />
                    )}
                    <span className="relative z-10">{user ? 'Buka Dashboard' : 'Mulai Gunakan FinTrack'}</span>
                    <motion.span
                      className="relative z-10 inline-flex"
                      animate={reducedMotion ? undefined : { x: [0, 3.5, 0] }}
                      transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.7, ease: 'easeInOut' }}
                    >
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </motion.span>
                  </Link>

                  {/* Tombol Gulir ke bawah memicu smooth scroll melewati animasi zoom layar laptop */}
                  <button
                    type="button"
                    onClick={() => {
                      const target = document.getElementById('kantong');
                      if (target) {
                        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 24);
                        window.scrollTo({ top, behavior: 'smooth' });
                      }
                    }}
                    className="ft-hero-btn inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 px-4 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-secondary)]"
                  >
                    <span>Gulir ke bawah</span>
                    <motion.span
                      className="inline-flex"
                      animate={reducedMotion ? undefined : { y: [0, 3.5, 0] }}
                      transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </motion.span>
                  </button>
                </div>

                {!reducedMotion && (
                  <p className="ft-hero-tips hidden items-center gap-1.5 text-[var(--muted)] md:inline-flex">
                    <Coffee className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Tips: klik mug kopi di meja atau scroll untuk masuk ke layar laptop.</span>
                  </p>
                )}
              </motion.div>
            </div>
          </div>
        </section>

        {/* Panggung "Di Dalam Laptop FinTrack" dengan latar dot-grid CSS & paralaks ringan */}
        <main className="relative z-10 overflow-hidden pb-16 pt-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 opacity-35"
            style={{
              backgroundImage: isDark
                ? 'radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px)'
                : 'radial-gradient(rgba(20,43,74,0.16) 1px, transparent 1px)',
              backgroundSize: '26px 26px',
            }}
          />
          <motion.div
            aria-hidden="true"
            style={{ y: reducedMotion ? 0 : orbTopY }}
            className="pointer-events-none absolute -right-24 top-32 -z-10 h-80 w-80 rounded-full bg-blue-500/10"
          />
          <motion.div
            aria-hidden="true"
            style={{ y: reducedMotion ? 0 : orbBottomY }}
            className="pointer-events-none absolute -left-24 bottom-56 -z-10 h-72 w-72 rounded-full bg-amber-400/10"
          />

          <LaptopStageFrame
            id="kantong"
            stepLabel="01 · Kantong & Alokasi"
            title="Bagi saldo ke kantong sebelum terpakai."
            subtitle="Alokasikan dana ke Kebutuhan, Tabungan, dan Hiburan secara visual dan terukur."
            reducedMotion={reducedMotion}
          >
            <DemoPocketAllocation reducedMotion={reducedMotion} />
          </LaptopStageFrame>

          <LaptopStageFrame
            id="arus-kas"
            stepLabel="02 · Transaksi & Arus Kas"
            title="Pantau masuk, keluar, dan transfer internal."
            subtitle="Pemasukan dan pengeluaran memperbarui grafik real-time, sementara transfer antar kantong tetap netral."
            reducedMotion={reducedMotion}
          >
            <DemoCashflow reducedMotion={reducedMotion} />
          </LaptopStageFrame>

          <LaptopStageFrame
            id="target"
            stepLabel="03 · Target Tabungan"
            title="Setor bertahap sampai target tercapai."
            subtitle="Pantau setiap milestone hingga cincin menyala amber penuh saat mencapai 100%."
            reducedMotion={reducedMotion}
          >
            <DemoGoals reducedMotion={reducedMotion} />
          </LaptopStageFrame>

          <LaptopStageFrame
            id="laporan"
            stepLabel="04 · Pencatatan & Ekspor PDF"
            title="Dari catatan bulanan jadi laporan siap bagikan."
            subtitle="Setiap baris catatan terhitung otomatis dan dapat dicetak menjadi lembar PDF FinTrack yang rapi."
            reducedMotion={reducedMotion}
          >
            <DemoPdfReport reducedMotion={reducedMotion} />
          </LaptopStageFrame>

          <CreatorSection reducedMotion={reducedMotion} />
        </main>
      </div>
    </MotionConfig>
  );
}
