// Overlay panduan interaktif FinTrack v2: SVG <mask> dinamis, border-radius presisi, 2 mode (mandatory vs replay).
import { useCallback, useEffect, useId, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@heroui/react';
import { ArrowLeft, ArrowRight, List, Sparkles, X } from 'lucide-react';
import { TOUR_REPLAY_TOPICS, TOUR_STEPS } from '../../constants/tourSteps';
import { useTour } from '../../context/TourContext';

// Resolver target tampak: aman saat desktop top dock & mobile bottom dock memakai data-tour sama.
function findVisibleTourTarget(selector) {
  if (!selector) return null;
  const nodes = document.querySelectorAll(selector);
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

// Pengaman #1: hitung border-radius aktual (mendukung px maupun persen seperti "50%"), fallback 14px.
function resolveBorderRadius(el, rect) {
  const minDim = Math.min(rect.width, rect.height);
  const raw = (window.getComputedStyle(el).borderTopLeftRadius || '').trim().split(/\s+/)[0] || '';
  let px = 0;
  if (raw.endsWith('%')) {
    const pct = parseFloat(raw);
    if (Number.isFinite(pct)) px = (pct / 100) * minDim;
  } else {
    const parsed = parseFloat(raw);
    if (Number.isFinite(parsed)) px = parsed;
  }
  if (px <= 0) px = 14;
  return Math.min(px, minDim / 2);
}

function getViewportSize() {
  const vv = window.visualViewport;
  return {
    width: vv ? vv.width : window.innerWidth,
    height: vv ? vv.height : window.innerHeight,
    offsetTop: vv ? vv.offsetTop : 0,
  };
}

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export default function InteractiveTourOverlay() {
  const maskId = useId().replace(/:/g, '');
  const {
    stepId,
    isMandatory,
    practiceTxId,
    hintMessage,
    skipPromptOpen,
    topicPickerOpen,
    cleaningUp,
    startFromWelcome,
    nextStep,
    prevStep,
    jumpToStep,
    triggerAutoFillSample,
    requestSkipTour,
    confirmSkipTour,
    setSkipPromptOpen,
    setTopicPickerOpen,
    completeTour,
  } = useTour();

  const step = stepId ? TOUR_STEPS[stepId] : null;
  const [cutout, setCutout] = useState(null);
  const [vp, setVp] = useState(getViewportSize);
  const [cleanupOnFinish, setCleanupOnFinish] = useState(true);
  const [scrolledForStep, setScrolledForStep] = useState(null);
  const [targetTimedOut, setTargetTimedOut] = useState(false);
  const [topicMenuOpen, setTopicMenuOpen] = useState(false);

  const measureTarget = useCallback(() => {
    setVp(getViewportSize());
    if (!step?.target) {
      setCutout(null);
      return false;
    }
    const el = findVisibleTourTarget(step.target);
    if (!el) {
      setCutout(null);
      return false;
    }
    const r = el.getBoundingClientRect();
    const pad = 4;
    const innerRadius = resolveBorderRadius(el, r);
    const w = r.width + pad * 2;
    const h = r.height + pad * 2;
    const highlightRadius = Math.min(innerRadius + pad, Math.min(w, h) / 2);

    setCutout({
      top: Math.max(2, r.top - pad),
      left: Math.max(2, r.left - pad),
      width: w,
      height: h,
      bottom: r.bottom + pad,
      right: r.right + pad,
      radius: highlightRadius,
    });
    return true;
  }, [step]);

  // Tutup dropdown topik setiap langkah berganti.
  useEffect(() => {
    setTopicMenuOpen(false);
    setTargetTimedOut(false);
  }, [stepId]);

  // Auto-scroll target + batas tunggu ±2,8 detik (aman untuk transisi halaman /settings di HP lambat).
  useLayoutEffect(() => {
    if (!step?.target) {
      setCutout(null);
      setScrolledForStep(null);
      return undefined;
    }

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 20; // 20 x 140ms ≈ 2,8 detik

    const tryFindAndScroll = () => {
      if (cancelled) return;
      const el = findVisibleTourTarget(step.target);
      if (el) {
        if (scrolledForStep !== stepId) {
          setScrolledForStep(stepId);
          el.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'center',
            inline: 'nearest',
          });
        }
        setTargetTimedOut(false);
        measureTarget();
        return;
      }
      attempts += 1;
      if (attempts < maxAttempts) {
        setTimeout(tryFindAndScroll, 140);
      } else {
        setCutout(null);
        setTargetTimedOut(true);
      }
    };

    tryFindAndScroll();

    const timers = [180, 450, 750, 1200].map((ms) => setTimeout(measureTarget, ms));
    const observer = new MutationObserver(measureTarget);
    observer.observe(document.body, { childList: true, subtree: true, attributes: false });
    const resizeObs = new ResizeObserver(measureTarget);
    resizeObs.observe(document.body);

    window.addEventListener('scroll', measureTarget, true);
    window.addEventListener('resize', measureTarget);
    window.visualViewport?.addEventListener('resize', measureTarget);
    window.visualViewport?.addEventListener('scroll', measureTarget);

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      observer.disconnect();
      resizeObs.disconnect();
      window.removeEventListener('scroll', measureTarget, true);
      window.removeEventListener('resize', measureTarget);
      window.visualViewport?.removeEventListener('resize', measureTarget);
      window.visualViewport?.removeEventListener('scroll', measureTarget);
    };
  }, [stepId, step, scrolledForStep, measureTarget]);

  // Modal Pilih Topik saat user menekan "Ulangi Panduan" di Settings (mode replay fleksibel).
  const topicPickerModal = topicPickerOpen
    ? createPortal(
        <div
          data-tour-ui="true"
          className="fixed inset-0 z-[100060] flex items-center justify-center bg-[#0B1220]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-border bg-surface p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-base font-bold text-foreground">Pilih Topik Panduan</h3>
                <p className="text-xs text-muted">
                  Mulai dari awal atau langsung lompat ke fitur yang ingin dipelajari.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTopicPickerOpen(false)}
                aria-label="Tutup pilih topik"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface-secondary hover:text-foreground"
              >
                <X size={15} />
              </button>
            </div>

            <Button
              variant="primary"
              className="w-full rounded-full font-semibold"
              onPress={() => jumpToStep('balance', true)}
            >
              Mulai Panduan Lengkap
            </Button>

            <div className="max-h-64 space-y-1 overflow-y-auto pr-0.5">
              {TOUR_REPLAY_TOPICS.map((topic) => (
                <button
                  key={topic.stepId}
                  type="button"
                  onClick={() => jumpToStep(topic.stepId, true)}
                  className="flex w-full items-center justify-between rounded-xl border border-border bg-surface-secondary/40 px-3.5 py-2.5 text-left text-xs font-semibold text-foreground transition-colors hover:border-accent/50 hover:bg-info-soft hover:text-accent"
                >
                  <span>{topic.label}</span>
                  <ArrowRight size={13} className="shrink-0 opacity-70" />
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  if (!step) return topicPickerModal;

  // Dialog konfirmasi cleanup saat user melewati di tengah mode replay sesudah membuat practiceTxId.
  const skipDialog = skipPromptOpen ? (
    <div
      data-tour-ui="true"
      className="pointer-events-auto fixed inset-0 z-[100060] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-border bg-surface p-5 shadow-2xl">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-foreground">Hapus Transaksi Latihan?</h3>
          <p className="text-xs leading-relaxed text-muted">
            Panduan masih punya 1 transaksi latihan (Rp 10.000). Hapus sekarang agar saldo asli tetap bersih?
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Button
            variant="danger"
            className="w-full rounded-xl font-semibold"
            isPending={cleaningUp}
            isDisabled={cleaningUp}
            onPress={() => confirmSkipTour(true)}
          >
            Hapus &amp; Lewati
          </Button>
          <Button
            variant="secondary"
            className="w-full rounded-xl font-semibold"
            isDisabled={cleaningUp}
            onPress={() => confirmSkipTour(false)}
          >
            Biarkan &amp; Lewati
          </Button>
          <button
            type="button"
            disabled={cleaningUp}
            onClick={() => setSkipPromptOpen(false)}
            className="pt-1 text-center text-xs font-medium text-muted hover:text-foreground"
          >
            Kembali ke Panduan
          </button>
        </div>
      </div>
    </div>
  ) : null;

  // Langkah 6: Floating Pill ultra-kompak di atas modal (tanpa Lewati pada mode mandatory).
  if (step.mode === 'pill') {
    return createPortal(
      <>
        <div
          className="pointer-events-none fixed inset-x-0 z-[100050] flex justify-center px-3"
          style={{ top: `calc(max(0.5rem, env(safe-area-inset-top, 0px)) + ${vp.offsetTop}px)` }}
        >
          <div
            data-tour-ui="true"
            className="pointer-events-auto flex max-w-lg items-center gap-2 rounded-full border border-amber-400/50 bg-[#142B4A] px-3 py-1.5 text-white shadow-xl"
          >
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[10px] font-bold text-[#142B4A]">
              {step.index}
            </span>
            <p className="min-w-0 truncate text-[11px] font-medium sm:text-xs">{step.title}</p>
            <button
              type="button"
              onClick={triggerAutoFillSample}
              className="shrink-0 whitespace-nowrap rounded-full bg-income px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-income/90"
            >
              Isi Contoh
            </button>
            {!isMandatory && (
              <button
                type="button"
                onClick={requestSkipTour}
                aria-label="Lewati panduan"
                className="shrink-0 rounded-full px-1.5 py-1 text-[11px] font-medium text-white/75 hover:text-white"
              >
                Lewati
              </button>
            )}
          </div>
        </div>
        {skipDialog}
      </>,
      document.body
    );
  }

  // Langkah 1: Welcome Mini-Card di tengah layar (tanpa Lewati di mode mandatory).
  if (step.mode === 'center') {
    return createPortal(
      <>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B1220]/58 p-4 backdrop-blur-[2px]">
          <div
            data-tour-ui="true"
            className="w-full max-w-sm space-y-4 rounded-3xl border border-border bg-surface p-6 text-center shadow-2xl"
          >
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#142B4A] text-amber-400 shadow-md">
              <Sparkles size={22} />
            </span>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                Langkah {step.index} dari {step.total}
              </p>
              <h2 className="text-lg font-bold text-foreground">{step.title}</h2>
              <p className="text-xs leading-relaxed text-muted">{step.body}</p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <Button
                variant="primary"
                className="w-full rounded-full font-semibold"
                onPress={startFromWelcome}
              >
                Mulai Panduan
              </Button>
              {!isMandatory && (
                <button
                  type="button"
                  onClick={requestSkipTour}
                  className="py-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground"
                >
                  Lewati
                </button>
              )}
            </div>
          </div>
        </div>
        {skipDialog}
      </>,
      document.body
    );
  }

  const isInteractive = step.mode === 'interactive';
  const spaceBelow = cutout ? vp.height - cutout.bottom : vp.height / 2;
  const placeBelow = cutout ? spaceBelow >= 210 || cutout.top < 210 : true;
  const cardWidth = Math.min(340, vp.width - 24);
  const cardLeft = cutout
    ? Math.max(12, Math.min(vp.width - cardWidth - 12, cutout.left + cutout.width / 2 - cardWidth / 2))
    : Math.max(12, (vp.width - cardWidth) / 2);

  // Jaga kartu coachmark selalu di dalam viewport aman (HP sempit maupun desktop).
  const cardStyle = cutout
    ? placeBelow
      ? {
          left: cardLeft,
          top: Math.max(12, Math.min(vp.height - 230, cutout.bottom + 40)),
          width: cardWidth,
        }
      : {
          left: cardLeft,
          bottom: Math.max(16, Math.min(vp.height - 160, vp.height - cutout.top + 40)),
          width: cardWidth,
        }
    : {
        left: cardLeft,
        top: '50%',
        transform: 'translateY(-50%)',
        width: cardWidth,
      };

  // Ujung panah SVG ditempatkan 8px tepat di luar garis kuning agar tidak menumpuk ke isi tombol.
  const arrowLeft = cutout
    ? Math.max(16, Math.min(vp.width - 44, cutout.left + cutout.width / 2 - 14))
    : vp.width / 2 - 14;
  const arrowTop = cutout ? (placeBelow ? cutout.bottom + 8 : cutout.top - 34) : 0;

  // Langkah penutup (13): Settings → Ulangi Panduan
  const isFinalStep = stepId === 'settings_replay';
  // Tombol Lanjut muncul untuk langkah info, ATAU fallback anti-terkunci jika target gagal ditemukan > 2,8 detik.
  const showNextButton = !isFinalStep && (!isInteractive || targetTimedOut);

  return createPortal(
    <>
      {/* Layer Blocker Klik: cutout HANYA click-through pada langkah interaktif (practice_open & practice_delete). */}
      {cutout && isInteractive ? (
        <div className="pointer-events-none fixed inset-0 z-[90]">
          <div className="pointer-events-auto fixed left-0 right-0 top-0" style={{ height: Math.max(0, cutout.top) }} />
          <div className="pointer-events-auto fixed bottom-0 left-0 right-0" style={{ top: Math.min(vp.height, cutout.bottom) }} />
          <div className="pointer-events-auto fixed left-0" style={{ top: cutout.top, height: cutout.height, width: Math.max(0, cutout.left) }} />
          <div className="pointer-events-auto fixed right-0" style={{ top: cutout.top, height: cutout.height, left: Math.min(vp.width, cutout.right) }} />
        </div>
      ) : (
        <div className="pointer-events-auto fixed inset-0 z-[90]" aria-hidden="true" />
      )}

      {/* Visual SVG <mask> Full-Viewport (inset-0 w-full h-full — bebas bug lebar scrollbar Windows). */}
      <svg
        className="pointer-events-none fixed inset-0 z-[91] h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <mask id={`ft-tour-mask-${maskId}`}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {cutout && (
              <rect
                x={cutout.left}
                y={cutout.top}
                width={cutout.width}
                height={cutout.height}
                rx={cutout.radius}
                ry={cutout.radius}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(11, 18, 32, 0.58)"
          mask={`url(#ft-tour-mask-${maskId})`}
        />
        {cutout && (
          <rect
            x={cutout.left}
            y={cutout.top}
            width={cutout.width}
            height={cutout.height}
            rx={cutout.radius}
            ry={cutout.radius}
            fill="none"
            stroke="#FBBF24"
            strokeWidth="2.5"
          />
        )}
      </svg>

      {/* Pulse Ring dengan sudut IDENTIK cutout (pointer-events-none) */}
      {cutout && (
        <div
          className={`pointer-events-none fixed z-[92] ${isInteractive ? 'ft-tour-pulse' : ''}`}
          style={{
            top: cutout.top,
            left: cutout.left,
            width: cutout.width,
            height: cutout.height,
            borderRadius: cutout.radius,
          }}
        />
      )}

      {/* Panah SVG Animasi menunjuk tepat ke tepi luar garis kuning */}
      {cutout && (
        <div
          className={`pointer-events-none fixed z-[92] flex flex-col items-center ${
            placeBelow ? 'ft-tour-arrow-up' : 'ft-tour-arrow-down'
          }`}
          style={{ left: arrowLeft, top: arrowTop }}
        >
          <svg
            width="28"
            height="26"
            viewBox="0 0 28 26"
            fill="none"
            className={placeBelow ? '' : 'rotate-180'}
            aria-hidden="true"
          >
            <path
              d="M14 2L24 14H18V24H10V14H4L14 2Z"
              fill="#F59E0B"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      {/* Kartu Coachmark Kompak */}
      <div
        data-tour-ui="true"
        style={cardStyle}
        className="pointer-events-auto fixed z-[95] space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-2xl transition-all duration-200"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-accent">
              Langkah {step.index} dari {step.total}
            </p>
            <h3 className="text-sm font-bold text-foreground">{step.title}</h3>
          </div>
          {!isMandatory && (
            <button
              type="button"
              onClick={requestSkipTour}
              aria-label="Lewati panduan"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-secondary hover:text-foreground"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <p className="text-xs leading-relaxed text-muted">{step.body}</p>

        {hintMessage && (
          <p className="rounded-xl bg-info-soft px-2.5 py-1.5 text-[11px] font-medium text-info-soft-text">
            {hintMessage}
          </p>
        )}

        {targetTimedOut && isInteractive && (
          <p className="rounded-xl bg-warning-soft px-2.5 py-1.5 text-[11px] font-medium text-warning-soft-text">
            Elemen belum termuat. Anda boleh langsung melanjutkan agar tidak tertahan.
          </p>
        )}

        {/* Opsi dropdown Pilih Topik khusus mode replay */}
        {!isMandatory && topicMenuOpen && (
          <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-border bg-surface-secondary/50 p-1.5">
            {TOUR_REPLAY_TOPICS.map((topic) => (
              <button
                key={topic.stepId}
                type="button"
                onClick={() => jumpToStep(topic.stepId, true)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] font-semibold text-foreground hover:bg-info-soft hover:text-accent"
              >
                <span>{topic.label}</span>
                <ArrowRight size={11} className="opacity-60" />
              </button>
            ))}
          </div>
        )}

        {/* Opsi bersihkan transaksi latihan pada langkah penutup */}
        {isFinalStep && practiceTxId && (
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface-secondary/60 px-2.5 py-2 text-[11px] text-foreground">
            <input
              type="checkbox"
              checked={cleanupOnFinish}
              onChange={(e) => setCleanupOnFinish(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#2563EB]"
            />
            <span>Bersihkan transaksi latihan dari Sampah</span>
          </label>
        )}

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2">
            {!isMandatory && (
              <>
                <button
                  type="button"
                  onClick={requestSkipTour}
                  className="text-[11px] font-medium text-muted hover:text-foreground"
                >
                  Lewati
                </button>
                <button
                  type="button"
                  onClick={() => setTopicMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-1 rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground hover:bg-info-soft hover:text-accent"
                >
                  <List size={11} />
                  <span>Topik</span>
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {step.index > 2 && stepId !== 'nav_trash' && (
              <Button
                size="sm"
                variant="secondary"
                className="h-8 rounded-full px-2.5 text-xs"
                onPress={prevStep}
              >
                <ArrowLeft size={13} />
              </Button>
            )}

            {isFinalStep ? (
              <Button
                size="sm"
                variant="primary"
                className="h-8 rounded-full px-3.5 text-xs font-semibold"
                isPending={cleaningUp}
                isDisabled={cleaningUp}
                onPress={() => completeTour(cleanupOnFinish)}
              >
                Selesai &amp; Mulai Pakai
              </Button>
            ) : showNextButton ? (
              <Button
                size="sm"
                variant="primary"
                className="h-8 rounded-full px-3.5 text-xs font-semibold"
                onPress={nextStep}
              >
                <span>Lanjut</span>
                <ArrowRight size={13} />
              </Button>
            ) : (
              <span className="rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-bold text-amber-600 dark:text-amber-300">
                {step.pointerHint || 'Ketuk target'}
              </span>
            )}
          </div>
        </div>
      </div>

      {skipDialog}
      {topicPickerModal}
    </>,
    document.body
  );
}
