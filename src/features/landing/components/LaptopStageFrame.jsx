import { motion } from 'framer-motion';
import { Wallet } from 'lucide-react';

/**
 * Bingkai kompak "Di Dalam Laptop FinTrack" (`max-w-5xl mx-auto`)
 * dengan transisi masuk lembut (`viewport={{ once: true, amount: 'some' }}`)
 * agar 2 kolom (ilustrasi kiri + flow interaktif kanan) muat utuh di layar 1366×768.
 */
export default function LaptopStageFrame({
  id,
  stepLabel,
  title,
  subtitle,
  reducedMotion,
  children,
}) {
  return (
    <section
      id={id}
      className="mx-auto flex min-h-[82vh] max-w-6xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-12"
    >
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 'some' }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_20px_56px_-28px_rgba(20,43,74,0.28)]"
      >
        {/* Bilah atas mini ala jendela aplikasi */}
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-secondary)]/85 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-md bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--foreground)]">
              <Wallet className="h-3 w-3 text-[#142B4A] dark:text-blue-400" aria-hidden="true" />
              FinTrack App
            </span>
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
            {stepLabel}
          </span>
        </div>

        {/* Konten 2 kolom: kiri panggung ilustrasi hidup, kanan penjelasan & kontrol */}
        <div className="p-4 sm:p-5 lg:p-6">
          <div className="mb-4 flex flex-col gap-0.5 sm:mb-5">
            <h2 className="text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl">
              {title}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
              {subtitle}
            </p>
          </div>
          {children}
        </div>
      </motion.div>
    </section>
  );
}
