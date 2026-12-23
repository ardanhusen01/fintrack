// Mengimpor hook React untuk state intip nominal dan efek reset saat modal dibuka.
import { useEffect, useState } from 'react';
// Mengimpor komponen tombol dan modal dari HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon perayaan dan tombol intip nominal dari lucide-react.
import { CheckCircle2, Eye, EyeOff, Sparkles, Trophy } from 'lucide-react';
// Mengimpor pemformat mata uang Rupiah Indonesia.
import { formatCurrency } from '../../utils/formatters';

// Kunci localStorage preferensi privasi sembunyikan saldo (sama dengan Beranda & Toast).
const HIDE_BALANCE_KEY = 'fintrack-hide-balance';

// Konfigurasi partikel confetti ringan (CSS-only, tanpa library berat).
const CONFETTI_PIECES = [
  { left: '8%', color: '#16A36A', delay: '0s', duration: '2.1s', spin: '220deg' },
  { left: '18%', color: '#F59E0B', delay: '0.15s', duration: '2.4s', spin: '-260deg' },
  { left: '29%', color: '#2563EB', delay: '0.08s', duration: '2.2s', spin: '190deg' },
  { left: '41%', color: '#16A36A', delay: '0.22s', duration: '2.5s', spin: '-210deg' },
  { left: '54%', color: '#F59E0B', delay: '0.05s', duration: '2.3s', spin: '280deg' },
  { left: '66%', color: '#3B82F6', delay: '0.18s', duration: '2.1s', spin: '-240deg' },
  { left: '78%', color: '#16A36A', delay: '0.12s', duration: '2.4s', spin: '200deg' },
  { left: '89%', color: '#F59E0B', delay: '0.26s', duration: '2.2s', spin: '-190deg' },
  { left: '24%', color: '#38BDF8', delay: '0.32s', duration: '2.5s', spin: '240deg' },
  { left: '72%', color: '#4ADE80', delay: '0.28s', duration: '2.3s', spin: '-270deg' },
];

// Membaca preferensi mode sembunyi saldo secara aman dari browser.
function readPrivacyPref() {
  try {
    return window.localStorage.getItem(HIDE_BALANCE_KEY) === 'true';
  } catch {
    return false;
  }
}

// Modal Selebrasi khusus saat Target Tabungan berhasil diselesaikan (100% Selesai).
export default function GoalCelebrationModal({ isOpen, onClose, goal }) {
  // State lokal agar pengguna tetap bisa mengintip nominal target walau mode privasi aktif.
  const [hideAmount, setHideAmount] = useState(false);

  // Sinkronkan status privasi setiap kali modal selebrasi baru dibuka.
  useEffect(() => {
    if (isOpen) {
      setHideAmount(readPrivacyPref());
    }
  }, [isOpen]);

  // Merender overlay modal selebrasi dengan confetti halus dan aksen Navy Vault / Hijau / Emas.
  return (
    <Modal.Backdrop
      isOpen={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
    >
      <Modal.Container>
        <Modal.Dialog className="ft-celebration-card relative overflow-hidden rounded-3xl border border-border bg-surface p-0 shadow-2xl sm:max-w-md">
          {/* Tombol silang penutup di sudut kanan atas dengan kontras jelas sebelum hover. */}
          <Modal.CloseTrigger className="z-20 border border-white/25 bg-[#0B1220]/45 text-white hover:bg-[#0B1220]/70 hover:text-white" />

          {/* Lapisan partikel confetti ringan (tidak menangkap klik). */}
          {isOpen && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-full overflow-hidden">
              {CONFETTI_PIECES.map((piece, idx) => (
                <span
                  key={idx}
                  className="ft-confetti-piece absolute top-0 h-2.5 w-1.5 rounded-full"
                  style={{
                    left: piece.left,
                    backgroundColor: piece.color,
                    '--ft-fall-duration': piece.duration,
                    '--ft-fall-delay': piece.delay,
                    '--ft-spin': piece.spin,
                  }}
                />
              ))}
            </div>
          )}

          {/* Header Signature Navy Vault (#142B4A) dengan glow lembut dan ikon piala. */}
          <div className="ft-navy-vault relative px-6 pb-7 pt-9 text-center">
            {/* Cahaya radial amber tipis di belakang ikon piala. */}
            <div className="pointer-events-none mx-auto flex h-18 w-18 items-center justify-center rounded-full bg-amber-400/15 ring-1 ring-amber-300/30">
              {/* Badge ikon piala dengan animasi spring lembut. */}
              <span className="ft-celebration-badge inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-[#142B4A] shadow-lg">
                <Trophy size={28} />
              </span>
            </div>

            {/* Lencana status 100% Selesai. */}
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#16A36A]/25 px-3 py-1 text-xs font-semibold text-[#86EFAC] ring-1 ring-[#16A36A]/40">
              <CheckCircle2 size={13} />
              <span>100% Selesai</span>
            </div>

            {/* Judul perayaan Bahasa Indonesia. */}
            <Modal.Heading className="mt-3 text-2xl font-bold tracking-tight text-white">
              Target Tercapai!
            </Modal.Heading>
            <p className="mt-1 text-xs text-white/80">
              Selamat, impian keuanganmu berhasil diwujudkan.
            </p>
          </div>

          {/* Isi modal berisi nama target, nominal tercapai (hormat privasi), dan apresiasi. */}
          <Modal.Body className="space-y-4 px-6 py-5 text-center">
            {/* Kartu ringkasan target dan nominal pencapaian. */}
            <div className="rounded-2xl border border-border bg-surface-secondary/60 px-4 py-4">
              <p className="inline-flex items-center gap-1 text-xs font-medium text-muted">
                <Sparkles size={13} className="text-amber-500" />
                <span>{goal?.name || 'Target Tabungan'}</span>
              </p>

              {/* Nominal target dengan tombol intip bila pengguna memakai mode privasi. */}
              <div className="mt-1.5 flex items-center justify-center gap-2">
                <p className="tabular-nums text-2xl font-bold text-foreground">
                  {hideAmount ? 'Rp ••••••••' : formatCurrency(goal?.target_amount || 0)}
                </p>
                <button
                  type="button"
                  onClick={() => setHideAmount((prev) => !prev)}
                  aria-label={hideAmount ? 'Tampilkan nominal target' : 'Sembunyikan nominal target'}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-foreground"
                >
                  {hideAmount ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
              </div>
            </div>

            {/* Pesan apresiasi hangat dan ringkas. */}
            <p className="text-sm leading-relaxed text-muted">
              Konsistensi menabungmu luar biasa! Tetap lanjutkan kebiasaan finansial yang sehat ini
              untuk rencana berikutnya.
            </p>
          </Modal.Body>

          {/* Footer satu tombol utama jelas. */}
          <Modal.Footer className="px-6 pb-6 pt-0">
            <Button
              variant="primary"
              className="h-11 w-full rounded-full bg-[#16A36A] font-semibold text-white hover:bg-[#15803D]"
              onPress={onClose}
            >
              Selesai
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
