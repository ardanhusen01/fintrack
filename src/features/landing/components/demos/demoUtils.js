import { useEffect, useRef, useState } from 'react';

/**
 * Format angka Rupiah konsisten untuk demo interaktif (selalu dipakai bersama `tabular-nums`).
 */
export function formatRupiah(value) {
  const abs = Math.abs(Math.round(value));
  const formatted = abs.toLocaleString('id-ID');
  return value < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

/**
 * Hook penghitung angka halus agar perubahan nominal Rupiah terasa hidup
 * namun langsung loncat ke nilai akhir saat `prefers-reduced-motion: reduce`.
 */
export function useAnimatedNumber(target, reducedMotion = false, durationMs = 420) {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    if (reducedMotion) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const startVal = currentRef.current;
    if (startVal === target) return;

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - startTime) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, reducedMotion, durationMs]);

  return display;
}
