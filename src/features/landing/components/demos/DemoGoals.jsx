import { AnimatePresence, motion, useInView } from 'framer-motion';
import { Award, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatRupiah, useAnimatedNumber } from './demoUtils';

const GOALS = [
  { id: 'darurat', name: 'Dana Darurat', target: 10000000, initial: 7000000 },
  { id: 'laptop', name: 'Upgrade Laptop', target: 15000000, initial: 12000000 },
];

const SPARKS = [
  { x: -58, y: -42, delay: 0 },
  { x: 60, y: -38, delay: 0.08 },
  { x: -54, y: 40, delay: 0.14 },
  { x: 56, y: 42, delay: 0.18 },
];

/**
 * Demo 3 — Target / Goals (2 kolom: Kiri ilustrasi piala di cincin SVG besar
 * dengan milestone 25/50/75/100%, Kanan switcher 2 target + tombol setor/reset).
 */
export default function DemoGoals({ reducedMotion }) {
  const containerRef = useRef(null);
  const isInView = useInView(containerRef, { amount: 0.3 });

  const [activeId, setActiveId] = useState('darurat');
  const [progress, setProgress] = useState(
    reducedMotion
      ? { darurat: 10000000, laptop: 12000000 }
      : { darurat: 7000000, laptop: 12000000 }
  );
  const [chipKey, setChipKey] = useState(null);
  const manualPauseUntilRef = useRef(0);

  const activeGoal = GOALS.find((g) => g.id === activeId) || GOALS[0];
  const current = progress[activeGoal.id];
  const animCurrent = useAnimatedNumber(current, reducedMotion, 400);
  const remaining = Math.max(0, activeGoal.target - current);
  const animRemaining = useAnimatedNumber(remaining, reducedMotion, 400);
  const pct = Math.min(100, Math.round((current / activeGoal.target) * 100));
  const completed = pct >= 100;

  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);

  const deposit = useCallback((id) => {
    const meta = GOALS.find((g) => g.id === id);
    if (!meta) return;
    setChipKey(`${id}-${Date.now()}`);
    setProgress((prev) => ({
      ...prev,
      [id]: Math.min(meta.target, prev[id] + 1000000),
    }));
  }, []);

  useEffect(() => {
    if (reducedMotion || !isInView) return;
    let cancelled = false;
    const timers = [];
    const wait = (ms) =>
      new Promise((resolve) => {
        const id = setTimeout(resolve, ms);
        timers.push(id);
      });

    async function runLoop() {
      while (!cancelled) {
        if (Date.now() < manualPauseUntilRef.current) {
          await wait(700);
          continue;
        }
        setActiveId('darurat');
        setProgress({ darurat: 7000000, laptop: 12000000 });
        await wait(800);

        for (let i = 0; i < 3; i++) {
          if (cancelled || Date.now() < manualPauseUntilRef.current) break;
          deposit('darurat');
          await wait(850);
        }
        await wait(2400);
      }
    }

    runLoop();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [isInView, reducedMotion, deposit]);

  const handleManualDeposit = () => {
    manualPauseUntilRef.current = Date.now() + 9000;
    deposit(activeId);
  };

  const handleReset = () => {
    manualPauseUntilRef.current = Date.now() + 5000;
    setProgress((prev) => ({ ...prev, [activeId]: activeGoal.initial }));
  };

  return (
    <div ref={containerRef} className="grid gap-4 md:grid-cols-[1.05fr_0.95fr] md:items-center lg:gap-6">
      {/* KIRI: Panggung Cincin Progres Besar + Piala + Milestone */}
      <div className="relative flex min-h-[250px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[var(--border)] bg-gradient-to-br from-[#FFFBEB] via-white to-[#EFF6FF] p-4 shadow-inner dark:from-[#1B1912] dark:via-[#111C2E] dark:to-[#0F1B2D] sm:min-h-[290px]">
        <div className="relative flex h-[204px] w-[204px] items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 184 184">
            <circle cx="92" cy="92" r={radius} fill="none" stroke="currentColor" strokeWidth="14" className="text-[var(--border)]" />
            <motion.circle
              cx="92"
              cy="92"
              r={radius}
              fill="none"
              stroke={completed ? '#F59E0B' : '#2563EB'}
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={circumference}
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: reducedMotion ? 0 : 0.45, ease: 'easeOut' }}
            />
          </svg>

          {/* Titik milestone 25 / 50 / 75 / 100 */}
          <span className="tabular-nums absolute -top-2 rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--muted)] shadow-xs">100%</span>
          <span className="tabular-nums absolute -right-2 rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--muted)] shadow-xs">25%</span>
          <span className="tabular-nums absolute -bottom-2 rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--muted)] shadow-xs">50%</span>
          <span className="tabular-nums absolute -left-2 rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--muted)] shadow-xs">75%</span>

          {/* Konten Tengah Piala + Persen */}
          <div className="flex flex-col items-center">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm transition-colors ${
                completed ? 'bg-[#F59E0B] text-slate-950' : 'bg-[#142B4A] text-white'
              }`}
            >
              <Award className="h-6 w-6" aria-hidden="true" />
            </div>
            <span className="tabular-nums mt-2 text-2xl font-bold text-[var(--foreground)]">
              {pct}%
            </span>
          </div>

          {/* Koin +1 jt terbang masuk ke cincin */}
          <AnimatePresence>
            {chipKey && !reducedMotion && (
              <motion.span
                key={chipKey}
                initial={{ opacity: 0, y: 40, scale: 0.75 }}
                animate={{ opacity: [0, 1, 0], y: [40, 0, -18], scale: [0.75, 1.1, 0.8] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.52 }}
                className="tabular-nums pointer-events-none absolute -top-4 rounded-full bg-[#16A36A] px-2.5 py-0.5 text-xs font-bold text-white shadow-md"
              >
                +Rp 1 jt
              </motion.span>
            )}
          </AnimatePresence>

          {/* Kilau amber saat 100% */}
          {completed && !reducedMotion &&
            SPARKS.map((s, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                animate={{ opacity: [0, 1, 0], x: s.x, y: s.y, scale: [0.4, 1.1, 0.5] }}
                transition={{ duration: 0.78, delay: s.delay }}
                className="pointer-events-none absolute text-[#F59E0B]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </motion.span>
            ))}
        </div>

        {completed && (
          <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#F59E0B] px-3 py-1 text-xs font-bold text-slate-950 shadow-sm">
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            Target Tercapai
          </span>
        )}
      </div>

      {/* KANAN: Switcher 2 Target + Detail Angka + Tombol Setor/Reset */}
      <div className="space-y-3.5">
        <div className="grid grid-cols-2 gap-2">
          {GOALS.map((g) => {
            const isActive = g.id === activeId;
            const gPct = Math.round((progress[g.id] / g.target) * 100);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  manualPauseUntilRef.current = Date.now() + 9000;
                  setActiveId(g.id);
                }}
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  isActive
                    ? 'border-[#142B4A] bg-[#142B4A] text-white dark:border-[#2563EB] dark:bg-[#2563EB]'
                    : 'border-[var(--border)] bg-[var(--surface-secondary)]/60 text-[var(--foreground)] hover:bg-[var(--surface-secondary)]'
                }`}
              >
                <p className="text-xs font-bold">{g.name}</p>
                <p className={`tabular-nums mt-0.5 text-[11px] ${isActive ? 'text-blue-100' : 'text-[var(--muted)]'}`}>
                  {gPct}% · {formatRupiah(g.target)}
                </p>
              </button>
            );
          })}
        </div>

        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/45 p-4">
          <div className="flex justify-between text-xs">
            <span className="text-[var(--muted)]">Terkumpul</span>
            <span className="tabular-nums text-base font-bold text-[var(--foreground)]">
              {formatRupiah(animCurrent)}
            </span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-[var(--muted)]">Target Total</span>
            <span className="tabular-nums font-semibold text-[var(--foreground)]">
              {formatRupiah(activeGoal.target)}
            </span>
          </div>
          <div className="flex justify-between border-t border-[var(--border)] pt-2 text-xs">
            <span className="text-[var(--muted)]">Sisa Kekurangan</span>
            <span className={`tabular-nums font-bold ${completed ? 'text-[#16A36A]' : 'text-[#F59E0B]'}`}>
              {completed ? 'Lunas 100%' : formatRupiah(animRemaining)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleManualDeposit}
            disabled={completed}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#142B4A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E3A5F] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Setor Rp 1 jt</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-secondary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
