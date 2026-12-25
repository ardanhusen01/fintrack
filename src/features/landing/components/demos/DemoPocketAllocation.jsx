import { AnimatePresence, motion, useInView } from 'framer-motion';
import { ArrowRight, Plus, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatRupiah, useAnimatedNumber } from './demoUtils';

const INITIAL_POOL = 5000000;

const POCKETS = [
  {
    id: 'kebutuhan',
    name: 'Kebutuhan',
    fill: '#142B4A',
    accent: '#60A5FA',
    chipBg: '#142B4A',
    cx: 82,
    chipTarget: { x: -112, y: 122 },
  },
  {
    id: 'tabungan',
    name: 'Tabungan',
    fill: '#2563EB',
    accent: '#93C5FD',
    chipBg: '#2563EB',
    cx: 196,
    chipTarget: { x: 0, y: 122 },
  },
  {
    id: 'hiburan',
    name: 'Hiburan',
    fill: '#0D9488',
    accent: '#5EEAD4',
    chipBg: '#0D9488',
    cx: 310,
    chipTarget: { x: 112, y: 122 },
  },
];

const AUTO_SEQUENCE = [
  { id: 'kebutuhan', amount: 2500000, label: '+Rp 2,5jt' },
  { id: 'tabungan', amount: 1500000, label: '+Rp 1,5jt' },
  { id: 'hiburan', amount: 1000000, label: '+Rp 1jt' },
];

/**
 * Demo 1 — Kantong & Alokasi (2 kolom: Kiri ilustrasi dompet utama -> 3 kantong,
 * Kanan alur 3 langkah + saldo + kontrol manual).
 */
export default function DemoPocketAllocation({ reducedMotion }) {
  const containerRef = useRef(null);
  const isInView = useInView(containerRef, { amount: 0.3 });

  const [pool, setPool] = useState(reducedMotion ? 0 : INITIAL_POOL);
  const [balances, setBalances] = useState(
    reducedMotion
      ? { kebutuhan: 2500000, tabungan: 1500000, hiburan: 1000000 }
      : { kebutuhan: 0, tabungan: 0, hiburan: 0 }
  );
  const [flyingChip, setFlyingChip] = useState(null);
  const [bouncedId, setBouncedId] = useState(null);
  const manualPauseUntilRef = useRef(0);

  const animatedPool = useAnimatedNumber(pool, reducedMotion, 380);

  const triggerTransfer = useCallback(
    (pocketId, amount, label) => {
      const targetMeta = POCKETS.find((p) => p.id === pocketId);
      setFlyingChip({ id: pocketId, label, target: targetMeta?.chipTarget, color: targetMeta?.chipBg, key: `${pocketId}-${Date.now()}` });
      setPool((prev) => Math.max(0, prev - amount));

      setTimeout(() => {
        setBalances((prev) => ({ ...prev, [pocketId]: prev[pocketId] + amount }));
        setBouncedId(pocketId);
        setTimeout(() => setBouncedId(null), 400);
      }, reducedMotion ? 0 : 320);

      setTimeout(() => setFlyingChip(null), reducedMotion ? 0 : 580);
    },
    [reducedMotion]
  );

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
        setPool(INITIAL_POOL);
        setBalances({ kebutuhan: 0, tabungan: 0, hiburan: 0 });
        await wait(650);

        for (const step of AUTO_SEQUENCE) {
          if (cancelled || Date.now() < manualPauseUntilRef.current) break;
          triggerTransfer(step.id, step.amount, step.label);
          await wait(950);
        }
        await wait(2400);
      }
    }

    runLoop();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [isInView, reducedMotion, triggerTransfer]);

  const handleManualAdd = (pocketId) => {
    manualPauseUntilRef.current = Date.now() + 9000;
    const amt = Math.min(500000, pool);
    if (amt <= 0) return;
    triggerTransfer(pocketId, amt, `+Rp ${(amt / 1000).toLocaleString('id-ID')}rb`);
  };

  const handleReset = () => {
    manualPauseUntilRef.current = Date.now() + 3000;
    setPool(INITIAL_POOL);
    setBalances({ kebutuhan: 0, tabungan: 0, hiburan: 0 });
    setFlyingChip(null);
  };

  return (
    <div ref={containerRef} className="grid gap-4 md:grid-cols-[1.05fr_0.95fr] md:items-center lg:gap-6">
      {/* KIRI: Panggung Ilustrasi Dompet Utama -> 3 Kantong Berlapis */}
      <div className="relative flex min-h-[250px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[var(--border)] bg-gradient-to-br from-[#F1F5F9] via-white to-[#E0ECFF] p-4 shadow-inner dark:from-[#0F1B2D] dark:via-[#142B4A]/80 dark:to-[#0B1220] sm:min-h-[290px]">
        {/* Latar aksen titik lembut */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            backgroundImage: 'radial-gradient(rgba(100,116,139,0.28) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />

        {/* Chip koin Rp digambar di dalam SVG agar koordinat tepat ke kiri/tengah/kanan */}
        <svg viewBox="0 0 392 248" className="relative z-10 w-full max-w-[380px]" fill="none">
          {/* Jalur distribusi melengkung */}
          <path d="M196 86 C196 116, 82 104, 82 142" stroke="#94A3B8" strokeWidth="2" strokeDasharray="5 5" opacity="0.55" />
          <path d="M196 86 L196 142" stroke="#94A3B8" strokeWidth="2" strokeDasharray="5 5" opacity="0.55" />
          <path d="M196 86 C196 116, 310 104, 310 142" stroke="#94A3B8" strokeWidth="2" strokeDasharray="5 5" opacity="0.55" />

          {/* Brankas / Dompet Utama */}
          <g transform="translate(116, 14)">
            <rect width="160" height="72" rx="16" fill="#142B4A" />
            <rect x="10" y="10" width="140" height="52" rx="10" fill="#1E3A5F" />
            <text x="80" y="30" textAnchor="middle" fill="#BFDBFE" fontSize="10" fontWeight="600">
              SALDO UTAMA
            </text>
            <text x="80" y="51" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="700">
              {formatRupiah(animatedPool)}
            </text>
          </g>

          {/* 3 Ikon Kantong: pembungkus statis memisahkan posisi X/Y dari animasi bounce Framer Motion */}
          {POCKETS.map((p) => {
            const pct = Math.min(1, balances[p.id] / (p.id === 'kebutuhan' ? 2500000 : p.id === 'tabungan' ? 1500000 : 1000000));
            const fillHeight = Math.round(pct * 56);
            const isBounced = bouncedId === p.id && !reducedMotion;

            return (
              <g key={p.id} transform={`translate(${p.cx - 46}, 144)`}>
                <motion.g
                  animate={isBounced ? { y: [0, -10, 0] } : { y: 0 }}
                  transition={{ duration: 0.36, ease: [0.22, 1.35, 0.36, 1] }}
                >
                  {/* Tali / pegangan kantong */}
                  <path d="M26 12 C26 -4, 66 -4, 66 12" stroke={p.fill} strokeWidth="4" strokeLinecap="round" opacity="0.8" />
                  {/* Wadah kantong */}
                  <rect y="10" width="92" height="72" rx="14" fill="#FFFFFF" stroke={p.fill} strokeWidth="2.5" />
                  {/* Level isi cair */}
                  <clipPath id={`clip-${p.id}`}>
                    <rect x="4" y="14" width="84" height="64" rx="10" />
                  </clipPath>
                  <g clipPath={`url(#clip-${p.id})`}>
                    <motion.rect
                      x="4"
                      width="84"
                      fill={p.accent}
                      opacity="0.48"
                      animate={{ y: 78 - fillHeight, height: fillHeight }}
                      transition={{ duration: reducedMotion ? 0 : 0.45, ease: 'easeOut' }}
                    />
                  </g>
                  {/* Label nama & persen */}
                  <text x="46" y="42" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">
                    {p.name}
                  </text>
                  <text x="46" y="60" textAnchor="middle" fill={p.fill} fontSize="12" fontWeight="800">
                    {Math.round((balances[p.id] / INITIAL_POOL) * 100)}%
                  </text>
                </motion.g>
              </g>
            );
          })}

          {/* Chip koin Rp meluncur presisi dari Saldo Utama (196, 82) menuju tengah kantong (p.cx, 152) */}
          <AnimatePresence>
            {flyingChip && !reducedMotion && (() => {
              const targetMeta = POCKETS.find((item) => item.id === flyingChip.id);
              const endX = targetMeta ? targetMeta.cx : 196;
              const midX = (196 + endX) / 2;
              return (
                <motion.g
                  key={flyingChip.key}
                  initial={{ x: 196, y: 78, opacity: 0, scale: 0.7 }}
                  animate={{
                    x: [196, midX, endX],
                    y: [78, 106, 156],
                    opacity: [0, 1, 1, 0],
                    scale: [0.7, 1.05, 0.85],
                  }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.52, ease: 'easeInOut' }}
                >
                  <rect x="-34" y="-12" width="68" height="24" rx="12" fill={flyingChip.color || '#16A36A'} />
                  <text x="0" y="4" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
                    {flyingChip.label}
                  </text>
                </motion.g>
              );
            })()}
          </AnimatePresence>
        </svg>
      </div>

      {/* KANAN: Alur 3 Langkah + Counter + Tombol Interaktif */}
      <div className="space-y-3.5">
        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1 text-[11px] font-semibold text-[var(--foreground)]">
          <span>Saldo</span>
          <ArrowRight className="h-3 w-3 text-[var(--muted)]" aria-hidden="true" />
          <span>Bagi</span>
          <ArrowRight className="h-3 w-3 text-[var(--muted)]" aria-hidden="true" />
          <span className="text-[#16A36A]">Terpantau</span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/65 px-3.5 py-3">
          <div>
            <p className="text-[11px] font-medium text-[var(--muted)]">Saldo Belum Dialokasi</p>
            <p className="tabular-nums text-lg font-bold text-[var(--foreground)] sm:text-xl">
              {formatRupiah(animatedPool)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-secondary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ulangi Alokasi</span>
          </button>
        </div>

        <div className="space-y-2">
          {POCKETS.map((p) => {
            const pct = Math.round((balances[p.id] / INITIAL_POOL) * 100);
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.fill }} />
                    <span className="text-xs font-bold text-[var(--foreground)]">{p.name}</span>
                    <span className="tabular-nums rounded bg-[var(--surface-secondary)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                      {pct}%
                    </span>
                  </div>
                  <p className="tabular-nums mt-0.5 text-sm font-bold text-[var(--foreground)]">
                    {formatRupiah(balances[p.id])}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleManualAdd(p.id)}
                  disabled={pool <= 0}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#142B4A] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1E3A5F] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>Rp 500rb</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
