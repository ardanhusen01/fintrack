// Mengimpor tombol dari HeroUI v3 agar seragam dengan halaman Pengaturan.
import { Button } from '@heroui/react';
// Mengimpor ikon ringkas untuk aksi pasang PWA.
import { Download, Share, Smartphone } from 'lucide-react';
// Mengimpor hook deteksi dan trigger instalasi PWA.
import { usePwaInstall } from './usePwaInstall';

/**
 * Kartu instalasi PWA di halaman Pengaturan.
 * - Android/Chrome/Edge: menampilkan tombol "Pasang FinTrack" bila browser mendukung.
 * - iOS Safari: menampilkan petunjuk singkat 1–2 baris cara menambahkan ke Layar Utama.
 * - Native app / standalone / browser tanpa dukungan: disembunyikan otomatis.
 */
export default function PwaInstallCard() {
  const { hidden, canInstall, isIos, promptInstall } = usePwaInstall();

  // Tidak menampilkan kartu jika sudah terpasang (standalone), native app, atau belum didukung.
  if (hidden || (!canInstall && !isIos)) {
    return null;
  }

  return (
    <section className="ft-ledger-sheet p-6 sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-info-soft text-accent">
            <Smartphone size={18} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-foreground">Pasang Aplikasi FinTrack</h2>
            {canInstall ? (
              <p className="text-xs leading-relaxed text-muted">
                Tambahkan FinTrack ke layar utama agar lebih cepat dibuka dan tampil tanpa bilah
                browser.
              </p>
            ) : (
              <p className="text-xs leading-relaxed text-muted">
                Di iOS Safari, ketuk ikon{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                  <Share size={12} aria-hidden="true" />
                  Bagikan (Share)
                </span>{' '}
                lalu pilih <strong className="text-foreground">Tambah ke Layar Utama</strong>.
              </p>
            )}
          </div>
        </div>

        {canInstall && (
          <Button
            type="button"
            variant="primary"
            className="shrink-0 rounded-full px-5 font-semibold"
            onPress={promptInstall}
          >
            <Download size={15} aria-hidden="true" />
            <span>Pasang FinTrack</span>
          </Button>
        )}
      </div>
    </section>
  );
}
