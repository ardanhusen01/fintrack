import { AnimatePresence, motion, useInView } from 'framer-motion';
import { CheckCircle2, FileDown } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatRupiah, useAnimatedNumber } from './demoUtils';

const LEDGER_ROWS = [
  { id: 'r1', date: '02 Des', category: 'Gaji Bulanan', type: 'income', amount: 6500000 },
  { id: 'r2', date: '05 Des', category: 'Listrik & Air', type: 'expense', amount: 420000 },
  { id: 'r3', date: '11 Des', category: 'Belanja Dapur', type: 'expense', amount: 860000 },
  { id: 'r4', date: '18 Des', category: 'Proyek Desain', type: 'income', amount: 1800000 },
  { id: 'r5', date: '24 Des', category: 'Internet', type: 'expense', amount: 350000 },
];

/**
 * Demo 4 — Pencatatan & Ekspor PDF (2 kolom: Kiri ilustrasi catatan -> printer -> lembar PDF A4,
 * Kanan mini tabel + Jumlah Baris & Saldo Akhir + tombol Ekspor PDF).
 */
export default function DemoPdfReport({ reducedMotion }) {
  const containerRef = useRef(null);
  const isInView = useInView(containerRef, { amount: 0.3 });

  const [visibleCount, setVisibleCount] = useState(reducedMotion ? LEDGER_ROWS.length : 0);
  const [exportProgress, setExportProgress] = useState(reducedMotion ? 100 : 0);
  const [showPdfSheet, setShowPdfSheet] = useState(reducedMotion);
  const [pdfKey, setPdfKey] = useState(1);
  const manualPauseUntilRef = useRef(0);

  const visibleRows = LEDGER_ROWS.slice(0, visibleCount);
  const totalIn = visibleRows.filter((r) => r.type === 'income').reduce((a, b) => a + b.amount, 0);
  const totalOut = visibleRows.filter((r) => r.type === 'expense').reduce((a, b) => a + b.amount, 0);
  const finalBalance = totalIn - totalOut;
  const animBalance = useAnimatedNumber(finalBalance, reducedMotion, 360);

  const runExportAnimation = useCallback(async () => {
    setShowPdfSheet(false);
    setExportProgress(25);
    await new Promise((r) => setTimeout(r, 170));
    setExportProgress(70);
    await new Promise((r) => setTimeout(r, 170));
    setExportProgress(100);
    setPdfKey((k) => k + 1);
    setShowPdfSheet(true);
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
        setVisibleCount(0);
        setExportProgress(0);
        setShowPdfSheet(false);
        await wait(500);

        for (let i = 1; i <= LEDGER_ROWS.length; i++) {
          if (cancelled || Date.now() < manualPauseUntilRef.current) break;
          setVisibleCount(i);
          await wait(340);
        }
        if (cancelled || Date.now() < manualPauseUntilRef.current) continue;
        await wait(240);
        setExportProgress(35);
        await wait(200);
        setExportProgress(80);
        await wait(200);
        setExportProgress(100);
        setPdfKey((k) => k + 1);
        setShowPdfSheet(true);
        await wait(2800);
      }
    }

    runLoop();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [isInView, reducedMotion]);

  const handleManualExport = () => {
    manualPauseUntilRef.current = Date.now() + 9000;
    setVisibleCount(LEDGER_ROWS.length);
    runExportAnimation();
  };

  return (
    <div ref={containerRef} className="grid gap-4 md:grid-cols-[1.05fr_0.95fr] md:items-center lg:gap-6">
      {/* KIRI: Ilustrasi Buku Catatan -> Printer -> Lembar Laporan PDF */}
      <div className="relative flex min-h-[250px] items-center justify-center gap-4 overflow-hidden rounded-2xl border border-[var(--border)] bg-gradient-to-br from-[#F1F5F9] via-white to-[#EFF6FF] p-4 shadow-inner dark:from-[#0F1B2D] dark:via-[#111C2E] dark:to-[#142B4A]/70 sm:min-h-[290px]">
        {/* Buku catatan mini dengan baris menyala berurutan */}
        <div className="hidden w-28 shrink-0 flex-col gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 shadow-sm sm:flex">
          <div className="mb-1 h-2.5 w-14 rounded bg-[#142B4A]" />
          {LEDGER_ROWS.map((row, idx) => (
            <div
              key={row.id}
              className={`h-2 w-full rounded transition-colors duration-300 ${
                idx < visibleCount
                  ? row.type === 'income'
                    ? 'bg-[#16A36A]'
                    : 'bg-[#DC5252]'
                  : 'bg-[var(--surface-secondary)]'
              }`}
            />
          ))}
        </div>

        {/* Lembar A4 PDF meluncur keluar dari slot printer */}
        <div className="flex flex-col items-center">
          {/* Slot printer mini */}
          <div className="relative z-20 flex h-8 w-52 items-center justify-between rounded-t-xl bg-[#1E293B] px-3 shadow-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-[10px] font-semibold tracking-wider text-slate-200">
              FINTRACK PDF
            </span>
            <span className="h-1.5 w-12 rounded-full bg-slate-600" />
          </div>

          <div className="relative flex h-[176px] w-[202px] items-start justify-center overflow-hidden rounded-b-xl border border-t-0 border-[var(--border)] bg-[var(--surface-secondary)]/70 pt-1">
            <AnimatePresence mode="wait">
              {showPdfSheet ? (
                <motion.div
                  key={pdfKey}
                  initial={reducedMotion ? false : { y: -120, opacity: 0.4 }}
                  animate={{ y: 8, opacity: 1 }}
                  exit={{ opacity: 0, y: 24 }}
                  transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                  className="w-[184px] overflow-hidden rounded-md border border-slate-200 bg-white text-slate-900 shadow-lg"
                >
                  <div className="flex items-center justify-between bg-[#142B4A] px-2.5 py-1.5 text-white">
                    <span className="text-[10px] font-bold">FinTrack · PDF</span>
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5 p-2.5 text-[9px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Masuk</span>
                      <span className="tabular-nums font-bold text-[#16A36A]">{formatRupiah(totalIn)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Keluar</span>
                      <span className="tabular-nums font-bold text-[#DC5252]">{formatRupiah(totalOut)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-1">
                      <span className="font-semibold text-slate-700">Bersih</span>
                      <span className="tabular-nums font-bold text-[#142B4A]">{formatRupiah(finalBalance)}</span>
                    </div>
                    <div className="flex items-end gap-1 pt-1">
                      <span className="h-3 flex-1 rounded-sm bg-[#16A36A]/80" />
                      <span className="h-2 flex-1 rounded-sm bg-[#DC5252]/80" />
                      <span className="h-5 flex-1 rounded-sm bg-[#16A36A]" />
                      <span className="h-2.5 flex-1 rounded-sm bg-[#DC5252]" />
                    </div>
                  </div>
                </motion.div>
              ) : (
                <p className="pt-16 text-[11px] text-[var(--muted)]">Menyusun dokumen...</p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* KANAN: Mini Tabel Catatan + Progress + Tombol Ekspor PDF */}
      <div className="space-y-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/40 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--foreground)]">Catatan Desember</span>
            <span className="tabular-nums rounded bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--muted)]">
              {visibleCount} Baris
            </span>
          </div>

          <div className="space-y-1.5">
            {visibleRows.map((row) => (
              <motion.div
                key={row.id}
                initial={reducedMotion ? false : { opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
              >
                <span className="truncate font-medium text-[var(--foreground)]">
                  <span className="tabular-nums mr-1.5 text-[10px] text-[var(--muted)]">{row.date}</span>
                  {row.category}
                </span>
                <span className={`tabular-nums shrink-0 font-bold ${row.type === 'income' ? 'text-[#16A36A]' : 'text-[#DC5252]'}`}>
                  {row.type === 'income' ? '+' : '-'}
                  {formatRupiah(row.amount)}
                </span>
              </motion.div>
            ))}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border)] pt-2 text-xs">
            <span className="text-[var(--muted)]">Saldo Akhir</span>
            <span className="tabular-nums text-sm font-bold text-[var(--foreground)]">
              {formatRupiah(animBalance)}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleManualExport}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#142B4A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E3A5F] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              <span>Ekspor PDF</span>
            </button>
            <span className="tabular-nums w-11 text-right text-xs font-bold text-[var(--muted)]">
              {exportProgress}%
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
            <motion.div
              className="h-full rounded-full bg-[#16A36A]"
              animate={{ width: `${exportProgress}%` }}
              transition={{ duration: reducedMotion ? 0 : 0.2 }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
