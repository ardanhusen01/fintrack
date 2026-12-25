import { motion } from 'framer-motion';
import { ArrowRight, Download, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { creatorProfile } from '../../../data/creatorProfile';
import { useAuth } from '../../../context/AuthContext';

function getInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

const EASE_CLASS = 'ease-[cubic-bezier(0.22,1,0.36,1)]';

/**
 * Bagian Portofolio Kreator & CTA akhir (Web / PWA / APK Android):
 * - Koreografi pure CSS GPU 3 tahap:
 *   1. Foto Kreator (0ms, 650ms) + layer offset belakang (120ms, 650ms)
 *   2. Spec Software / Tech Stack (260ms + index*45ms, 500ms)
 *   3. Tulisan / Deskripsi sisi kanan (500ms, 650ms)
 * - Reset instan (`duration-0`, `delay-0`) saat keluar viewport agar selalu replay mulus
 * - Light Mode: layer belakang foto abu-abu netral; Dark Mode: Navy/biru lembut
 */
export default function CreatorSection({ reducedMotion = false }) {
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(reducedMotion);

  const { user, hasPocket } = useAuth();
  const appTarget = user ? (hasPocket ? '/dashboard' : '/onboarding/pocket') : '/login';

  const { name, role, bio, photo, techStack, githubUrl, linkedinUrl, androidApkUrl } =
    creatorProfile;
  const initials = getInitials(name || 'AH');
  const hasSocialLinks = Boolean(githubUrl || linkedinUrl);

  useEffect(() => {
    if (reducedMotion) {
      setIsVisible(true);
      return undefined;
    }

    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }

    const enterThreshold = window.innerWidth < 768 ? 0.15 : 0.22;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (!entry.isIntersecting || entry.intersectionRatio === 0) {
          setIsVisible(false);
        } else if (entry.intersectionRatio >= enterThreshold) {
          setIsVisible(true);
        }
      },
      {
        rootMargin: '0px 0px -4% 0px',
        threshold: [0, enterThreshold],
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const show = reducedMotion || isVisible;

  const animClass = (durationClass, hiddenClasses, visibleClasses) =>
    reducedMotion
      ? visibleClasses
      : `transition-[transform,opacity] ${EASE_CLASS} ${
          show ? `${durationClass} ${visibleClasses}` : `duration-0 ${hiddenClasses}`
        }`;

  return (
    <section
      id="kreator"
      ref={sectionRef}
      className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pb-28"
    >
      <div className="ft-ledger-sheet overflow-hidden border-[var(--border)] bg-[var(--surface)]/95 p-6 shadow-sm sm:p-10">
        <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
          {/* Profil Kreator */}
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            {/* Tahap 1: Foto Kreator (0ms, 650ms) + layer offset belakang (120ms, 650ms) */}
            <div className="relative shrink-0">
              <div
                aria-hidden="true"
                style={{ transitionDelay: !reducedMotion && show ? '120ms' : '0ms' }}
                className={`absolute inset-0 rounded-2xl border border-slate-300/70 bg-slate-200/80 dark:border-blue-400/20 dark:bg-gradient-to-br dark:from-[#1E3A5F] dark:via-[#142B4A] dark:to-[#2563EB]/55 ${animClass(
                  'duration-[650ms]',
                  'opacity-0 translate-x-0 translate-y-0',
                  'opacity-100 translate-x-2.5 translate-y-2.5'
                )}`}
              />

              <div
                style={{ transitionDelay: '0ms' }}
                className={`relative ${animClass(
                  'duration-[650ms]',
                  'opacity-0 translate-y-6 scale-[0.97]',
                  'opacity-100 translate-y-0 scale-100'
                )}`}
              >
                {photo ? (
                  <div className="h-60 w-52 overflow-hidden rounded-2xl border-2 border-[var(--surface)] bg-[var(--surface-secondary)] shadow-sm sm:h-64 sm:w-56">
                    <img
                      src={photo}
                      alt={`Foto profil ${name}`}
                      loading="eager"
                      decoding="async"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                ) : (
                  <div
                    aria-label={`Avatar inisial ${name}`}
                    className="flex h-60 w-52 items-center justify-center rounded-2xl border-2 border-[var(--surface)] bg-[#142B4A] text-5xl font-bold text-white shadow-sm sm:h-64 sm:w-56"
                  >
                    {initials}
                  </div>
                )}
              </div>
            </div>

            {/* Info Kreator: Tahap 3 (judul/bio/tautan 500ms) & Tahap 2 (tech stack 260ms + index*45ms) */}
            <div className="min-w-0 space-y-4 text-center sm:text-left">
              <div
                style={{ transitionDelay: !reducedMotion && show ? '500ms' : '0ms' }}
                className={`space-y-4 ${animClass(
                  'duration-[650ms]',
                  'opacity-0 translate-y-5 md:translate-y-0 md:translate-x-4',
                  'opacity-100 translate-y-0 md:translate-x-0'
                )}`}
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
                    Dibangun oleh
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
                    {name}
                  </h2>
                  {role ? <p className="mt-0.5 text-sm text-[var(--muted)]">{role}</p> : null}

                  <div
                    aria-hidden="true"
                    className="mx-auto mt-3 h-[2px] w-14 rounded-full bg-slate-300 dark:bg-blue-400/55 sm:mx-0"
                  />
                </div>

                {bio ? (
                  <p className="max-w-xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                    {bio}
                  </p>
                ) : null}
              </div>

              {/* Tahap 2: Spec Software / Tech Stack */}
              <div>
                <p
                  style={{ transitionDelay: !reducedMotion && show ? '240ms' : '0ms' }}
                  className={`mb-2.5 text-xs font-medium uppercase tracking-[0.12em] text-[var(--muted)] ${animClass(
                    'duration-[500ms]',
                    'opacity-0 translate-y-3',
                    'opacity-100 translate-y-0'
                  )}`}
                >
                  Teknologi Utama
                </p>
                <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                  {techStack.map((tech, index) => (
                    <span
                      key={tech}
                      style={{
                        transitionDelay: !reducedMotion && show ? `${260 + index * 45}ms` : '0ms',
                      }}
                      className={`rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1 text-xs font-medium text-[var(--foreground)] ${animClass(
                        'duration-[500ms]',
                        'opacity-0 translate-y-4',
                        'opacity-100 translate-y-0'
                      )} hover:border-slate-400/60 hover:bg-[var(--surface)] dark:hover:border-blue-400/40`}
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              {hasSocialLinks && (
                <div
                  style={{ transitionDelay: !reducedMotion && show ? '520ms' : '0ms' }}
                  className={`flex flex-wrap items-center justify-center gap-2.5 pt-1 sm:justify-start ${animClass(
                    'duration-[650ms]',
                    'opacity-0 translate-y-4 md:translate-y-0 md:translate-x-4',
                    'opacity-100 translate-y-0 md:translate-x-0'
                  )}`}
                >
                  {githubUrl && (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--foreground)] transition-colors hover:border-slate-400/60 hover:bg-[var(--surface-secondary)] dark:hover:border-blue-400/40"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.27-.01-1.17-.02-2.12-3.2.69-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.06 11.06 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                      </svg>
                      <span>GitHub</span>
                    </a>
                  )}
                  {linkedinUrl && (
                    <a
                      href={linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--foreground)] transition-colors hover:border-slate-400/60 hover:bg-[var(--surface-secondary)] dark:hover:border-blue-400/40"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14Zm-11 6H5.5v9H8V9Zm-1.25-4a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9ZM18.5 13.1c0-2.42-1.29-3.55-3.02-3.55-1.39 0-2.01.77-2.36 1.31V9H10.6c.03.65 0 9 0 9h2.52v-5.03c0-.27.02-.54.1-.73.22-.54.71-1.1 1.55-1.1 1.09 0 1.53.83 1.53 2.05V18h2.52l-.32-4.9Z" />
                      </svg>
                      <span>LinkedIn</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* CTA Aplikasi, PWA & APK Android (dipertahankan sesuai aslinya) */}
          <div className="ft-navy-vault rounded-2xl p-6 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-200/80">
              Mulai Gunakan FinTrack
            </p>
            <h3 className="mt-2 text-xl font-bold leading-snug text-white sm:text-2xl">
              Kelola arus kas harian dengan tenang dan terstruktur.
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200/85">
              Akses langsung lewat browser atau tambahkan ke layar utama sebagai PWA agar
              serasa aplikasi native di ponsel.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <Link
                to={appTarget}
                className="group relative inline-flex h-11 items-center justify-center gap-2 overflow-hidden rounded-xl bg-white px-5 text-sm font-semibold text-[#142B4A] shadow-[0_6px_22px_-8px_rgba(255,255,255,0.45)] transition-all duration-200 hover:scale-[1.015] hover:bg-slate-50 hover:shadow-[0_10px_28px_-8px_rgba(255,255,255,0.6)] active:scale-[0.99]"
              >
                {!reducedMotion && (
                  <motion.span
                    aria-hidden="true"
                    initial={{ x: '-140%' }}
                    animate={{ x: '240%' }}
                    transition={{ duration: 1.05, repeat: Infinity, repeatDelay: 2.75, ease: 'easeInOut' }}
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#2563EB]/20 to-transparent"
                  />
                )}
                <span className="relative z-10">{user ? 'Masuk ke Dashboard' : 'Buka FinTrack'}</span>
                <motion.span
                  className="relative z-10 inline-flex"
                  animate={reducedMotion ? undefined : { x: [0, 3.5, 0] }}
                  transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.7, ease: 'easeInOut' }}
                >
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </motion.span>
              </Link>

              {androidApkUrl ? (
                <a
                  href={androidApkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-medium text-white transition-colors hover:bg-white/20"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Unduh APK Android</span>
                </a>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs leading-relaxed text-slate-200/80">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-blue-200" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-white">Instalasi PWA:</strong> buka menu
                    browser lalu pilih <em>Tambahkan ke Layar Utama</em>. Slot APK Android akan aktif
                    otomatis saat tautan rilis diisi.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <footer className="mt-8 flex flex-col items-center justify-between gap-2 text-xs text-[var(--muted)] sm:flex-row">
        <p>© {new Date().getFullYear()} FinTrack · Dibuat oleh {name}.</p>
        <p>Ringkas, privat, dan siap dipakai di desktop maupun ponsel.</p>
      </footer>
    </section>
  );
}
