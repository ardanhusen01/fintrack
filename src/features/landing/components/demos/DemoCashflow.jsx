import { AnimatePresence, motion, useInView } from 'framer-motion';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatRupiah, useAnimatedNumber } from './demoUtils';

const AUTO_TX_STEPS = [
  { id: 't1', type: 'income', title: 'Gaji / Proyek', amount: 4500000 },
  { id: 't2', type: 'expense', title: 'Makan Siang', amount: 85000 },
  { id: 't3', type: 'expense', title: 'Transport', amount: 150000 },
  { id: 't4', type: 'income', title: 'Freelance', amount: 750000 },
  { id: 't5', type: 'transfer', title: 'Kebutuhan → Tabungan', amount: 500000 },
];

/**
 * Demo 2 — Transaksi & Arus Kas (2 kolom: Kiri ilustrasi aliran masuk hijau /
 * keluar merah / transfer netral antar 2 dompet, Kanan 3 counter + feed + 3 tombol cepat).
 */
export default function DemoCashflow({ reducedMotion }) {
  const containerRef = useRef(null);

  const [items, setItems] = useState(reducedMotion ? [...AUTO_TX_STEPS].reverse() : []);
  const [pulseType, setPulseType] = useState(null);
  const manualInteractedRef = useRef(false);
  const timersRef = useRef([]);
  const pulseTimerRef = useRef(null);
  const isInView = useInView(containerRef, { once: false, amount: 'some' });

  const totalIncome = items.filter((tx) => tx.type === 'income').reduce((a, b) => a + b.amount, 0);
  const totalExpense = items.filter((tx) => tx.type === 'expense').reduce((a, b) => a + b.amount, 0);
  const netCashflow = totalIncome - totalExpense;

  const animIncome = useAnimatedNumber(totalIncome, reducedMotion, 360);
  const animExpense = useAnimatedNumber(totalExpense, reducedMotion, 360);
  const animNet = useAnimatedNumber(netCashflow, reducedMotion, 360);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    if (pulseTimerRef.current) {
      clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
  }, []);

  const pushTx = useCallback((tx) => {
    setItems((prev) => [{ ...tx, uid: `${tx.id}-${Date.now()}-${Math.random()}` }, ...prev]);
    setPulseType(tx.type);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => setPulseType(null), 900);
  }, []);

  // Putar ulang urutan 5 transaksi setiap kali section masuk viewport lagi (once: false)
  // Saat keluar viewport: bersihkan semua timer & reset bersih; saat di dalam: tahan penuh di akhir
  useEffect(() => {
    if (reducedMotion) {
      setItems([...AUTO_TX_STEPS].reverse());
      return undefined;
    }

    if (!isInView) {
      clearAllTimers();
      manualInteractedRef.current = false;
      setPulseType(null);
      setItems([]);
      return undefined;
    }

    let cancelled = false;
    manualInteractedRef.current = false;
    clearAllTimers();
    setPulseType(null);
    setItems([]);

    const wait = (ms) =>
      new Promise((resolve) => {
        const id = setTimeout(resolve, ms);
        timersRef.current.push(id);
      });

    async function runSequence() {
      await wait(280);
      for (const step of AUTO_TX_STEPS) {
        if (cancelled || manualInteractedRef.current) return;
        pushTx(step);
        await wait(step.type === 'transfer' ? 920 : 620);
      }
    }

    runSequence();

    return () => {
      cancelled = true;
      clearAllTimers();
    };
  }, [isInView, reducedMotion, pushTx, clearAllTimers]);

  const handleManual = (type) => {
    manualInteractedRef.current = true;
    clearAllTimers();
    if (type === 'income') pushTx({ id: 'm-in', type: 'income', title: 'Pemasukan Cepat', amount: 500000 });
    else if (type === 'expense') pushTx({ id: 'm-out', type: 'expense', title: 'Belanja Harian', amount: 120000 });
    else pushTx({ id: 'm-tr', type: 'transfer', title: 'Kebutuhan → Tabungan', amount: 500000 });
  };

  const maxBar = Math.max(totalIncome, totalExpense, 1000000);
  const incH = Math.max(12, Math.round((totalIncome / maxBar) * 66));
  const expH = Math.max(12, Math.round((totalExpense / maxBar) * 66));

  return (
    <div ref={containerRef} className="grid gap-4 md:grid-cols-[1.05fr_0.95fr] md:items-center lg:gap-6">
      {/* KIRI: Ilustrasi Aliran Arus Kas Visual */}
      <div className="relative flex min-h-[250px] items-center justify-center overflow-hidden rounded-2xl border border-[var(--border)] bg-gradient-to-br from-[#F0FDF4]/80 via-white to-[#FEF2F2]/70 p-4 shadow-inner dark:from-[#0B1D1B] dark:via-[#111C2E] dark:to-[#1F1218] sm:min-h-[290px]">
        <svg viewBox="0 0 380 248" className="w-full max-w-[370px]" fill="none">
          {/* Jalur Masuk Hijau */}
          <path d="M58 64 L146 64" stroke="#16A36A" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 6" opacity="0.55" />
          <motion.circle
            r="6"
            fill="#16A36A"
            animate={
              pulseType === 'income' && !reducedMotion
                ? { cx: [62, 142], cy: [64, 64], opacity: [0, 1, 0] }
                : { cx: 102, cy: 64, opacity: 0.7 }
            }
            transition={{ duration: 0.65, ease: 'easeInOut' }}
          />
          <rect x="12" y="40" width="54" height="48" rx="12" fill="#16A36A" fillOpacity="0.16" stroke="#16A36A" strokeWidth="2" />
          <text x="39" y="61" textAnchor="middle" fill="#15803D" fontSize="9" fontWeight="700">MASUK</text>
          <text x="39" y="75" textAnchor="middle" fill="#16A36A" fontSize="12" fontWeight="800">+Rp</text>

          {/* Dompet Utama Tengah */}
          <rect x="144" y="34" width="92" height="62" rx="14" fill="#142B4A" />
          <text x="190" y="57" textAnchor="middle" fill="#BFDBFE" fontSize="9" fontWeight="600">DOMPET</text>
          <text x="190" y="75" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">
            {totalIncome > totalExpense ? 'Surplus' : 'Aktif'}
          </text>

          {/* Jalur Keluar Merah */}
          <path d="M236 64 L322 64" stroke="#DC5252" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 6" opacity="0.55" />
          <motion.circle
            r="6"
            fill="#DC5252"
            animate={
              pulseType === 'expense' && !reducedMotion
                ? { cx: [238, 316], cy: [64, 64], opacity: [0, 1, 0] }
                : { cx: 278, cy: 64, opacity: 0.7 }
            }
            transition={{ duration: 0.65, ease: 'easeInOut' }}
          />
          <rect x="314" y="40" width="54" height="48" rx="12" fill="#DC5252" fillOpacity="0.14" stroke="#DC5252" strokeWidth="2" />
          <text x="341" y="61" textAnchor="middle" fill="#B91C1C" fontSize="9" fontWeight="700">KELUAR</text>
          <text x="341" y="75" textAnchor="middle" fill="#DC5252" fontSize="12" fontWeight="800">-Rp</text>

          {/* Grafik Batang Skala Tengah */}
          <rect x="44" y="114" width="292" height="82" rx="12" className="fill-white/90 stroke-slate-300 dark:fill-slate-900/75 dark:stroke-slate-700" strokeWidth="1.5" />
          <text x="60" y="133" className="fill-slate-600 dark:fill-slate-300" fontSize="10" fontWeight="700">Skala Arus Kas</text>
          <motion.rect
            x="148"
            width="42"
            rx="8"
            fill="#16A36A"
            animate={{ y: 186 - incH, height: incH }}
            transition={{ duration: reducedMotion ? 0 : 0.4 }}
          />
          <motion.rect
            x="210"
            width="42"
            rx="8"
            fill="#DC5252"
            animate={{ y: 186 - expH, height: expH }}
            transition={{ duration: reducedMotion ? 0 : 0.4 }}
          />
          <text x="169" y="182" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700">IN</text>
          <text x="231" y="182" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700">OUT</text>

          {/* Transfer Internal Netral antar 2 dompet (bawah) */}
          <g transform="translate(56, 206)">
            <rect x="0" y="0" width="76" height="28" rx="14" className="fill-slate-500/15 stroke-slate-400 dark:fill-slate-400/15 dark:stroke-slate-500" strokeWidth="1.2" />
            <text x="38" y="18" textAnchor="middle" className="fill-slate-700 dark:fill-slate-200" fontSize="9" fontWeight="700">Kebutuhan</text>
            <line x1="82" y1="14" x2="186" y2="14" stroke="#94A3B8" strokeWidth="2.5" strokeDasharray="4 4" />
            <motion.circle
              cy="14"
              r="7"
              fill="#64748B"
              animate={
                pulseType === 'transfer' && !reducedMotion
                  ? { cx: [86, 182], opacity: [0.3, 1, 0.3] }
                  : { cx: 134, opacity: 0.85 }
              }
              transition={{ duration: 0.8, ease: 'easeInOut' }}
            />
            <rect x="192" y="0" width="76" height="28" rx="14" className="fill-slate-500/15 stroke-slate-400 dark:fill-slate-400/15 dark:stroke-slate-500" strokeWidth="1.2" />
            <text x="230" y="18" textAnchor="middle" className="fill-slate-700 dark:fill-slate-200" fontSize="9" fontWeight="700">Tabungan</text>
          </g>
        </svg>
      </div>

      {/* KANAN: 3 Counter + Feed + Tombol Manual */}
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/70 p-2.5">
            <p className="truncate text-[10px] font-medium text-[var(--muted)]">Pemasukan</p>
            <p className="tabular-nums mt-0.5 truncate whitespace-nowrap text-[11px] font-bold text-[#16A36A] sm:text-sm">
              {formatRupiah(animIncome)}
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/70 p-2.5">
            <p className="truncate text-[10px] font-medium text-[var(--muted)]">Pengeluaran</p>
            <p className="tabular-nums mt-0.5 truncate whitespace-nowrap text-[11px] font-bold text-[#DC5252] sm:text-sm">
              {formatRupiah(animExpense)}
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-[#142B4A] p-2.5 text-white">
            <p className="truncate text-[10px] font-medium text-blue-200/80">Bersih</p>
            <p className="tabular-nums mt-0.5 truncate whitespace-nowrap text-[11px] font-bold sm:text-sm">
              {formatRupiah(animNet)}
            </p>
          </div>
        </div>

        {/* Mini Feed Transaksi dengan tinggi terkunci penuh 5 baris (overflow-y-auto saat manual) */}
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="grid h-[32px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-[var(--border)] bg-[var(--surface-secondary)]/70 px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            <span>Transaksi</span>
            <span className="text-right">Nominal</span>
          </div>

          <div className="h-[210px] overflow-y-auto divide-y divide-[var(--border)]">
            <AnimatePresence initial={false}>
              {items.map((tx) => {
                const isInc = tx.type === 'income';
                const isTr = tx.type === 'transfer';
                return (
                  <motion.div
                    key={tx.uid || tx.id}
                    initial={reducedMotion ? false : { opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="grid h-[42px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          isInc ? 'bg-[#16A36A]' : isTr ? 'bg-slate-400' : 'bg-[#DC5252]'
                        }`}
                      />
                      <span className="truncate font-medium text-[var(--foreground)]">
                        {tx.title}
                      </span>
                      {isTr && (
                        <span className="shrink-0 rounded bg-slate-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--muted)]">
                          Netral
                        </span>
                      )}
                    </div>
                    <span
                      className={`tabular-nums shrink-0 whitespace-nowrap text-right font-bold ${
                        isInc
                          ? 'text-[#16A36A]'
                          : isTr
                            ? 'text-[var(--muted)]'
                            : 'text-[#DC5252]'
                      }`}
                    >
                      {isInc ? '+' : isTr ? '⇄ ' : '-'}
                      {formatRupiah(tx.amount)}
                    </span>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {items.length < 5 &&
              Array.from({ length: 5 - items.length }).map((_, idx) => (
                <div
                  key={`slot-${idx}`}
                  aria-hidden="true"
                  className="grid h-[42px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[var(--border)]/70" />
                    <span className="h-2.5 w-24 rounded bg-[var(--surface-secondary)]/80" />
                  </div>
                  <span className="h-2.5 w-16 rounded bg-[var(--surface-secondary)]/80" />
                </div>
              ))}
          </div>
        </div>

        {/* 3 Tombol Interaktif */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => handleManual('income')}
            className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#16A36A]/14 text-[11px] font-semibold text-[#15803D] transition-colors hover:bg-[#16A36A]/22 dark:text-[#4ADE80]"
          >
            <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>+ Masuk</span>
          </button>
          <button
            type="button"
            onClick={() => handleManual('expense')}
            className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#DC5252]/14 text-[11px] font-semibold text-[#B91C1C] transition-colors hover:bg-[#DC5252]/22 dark:text-[#FCA5A5]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>- Keluar</span>
          </button>
          <button
            type="button"
            onClick={() => handleManual('transfer')}
            className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[11px] font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-secondary)]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>⇄ Transfer</span>
          </button>
        </div>
      </div>
    </div>
  );
}
