// Mengimpor hook React untuk memantau status koneksi internet.
import { useEffect, useState } from 'react';
// Mengimpor hook registrasi Service Worker mode prompt dari vite-plugin-pwa.
import { useRegisterSW } from 'virtual:pwa-register/react';
// Mengimpor ikon indikator update dan offline.
import { RefreshCw, WifiOff } from 'lucide-react';
// Mengimpor helper deteksi platform native (Capacitor).
import { isNativeApp } from '../../utils/platform';

// Komponen internal khusus web/PWA agar tidak mendaftarkan SW pada aplikasi native.
function WebPwaStatusBanner() {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline && !needRefresh) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6"
      aria-live="polite"
    >
      {/* Indikator koneksi offline jujur (tidak mengklaim penyimpanan lokal otomatis). */}
      {isOffline && (
        <div
          role="status"
          className="pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-2xl border border-amber-400/40 bg-[#142B4A] px-4 py-2.5 text-xs text-white shadow-lg"
        >
          <WifiOff size={15} className="shrink-0 text-amber-300" aria-hidden="true" />
          <p className="leading-snug">
            Koneksi internet terputus. Penyimpanan &amp; sinkronisasi data menunggu koneksi kembali.
          </p>
        </div>
      )}

      {/* Notifikasi versi baru (registerType: 'prompt') agar input pengguna tidak hilang mendadak. */}
      {needRefresh && (
        <div
          role="status"
          className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#142B4A] px-4 py-3 text-xs text-white shadow-xl"
        >
          <div className="flex items-center gap-2.5">
            <RefreshCw size={15} className="shrink-0 text-blue-300" aria-hidden="true" />
            <p className="font-medium leading-snug">Versi baru FinTrack tersedia</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              className="rounded-full border border-white/25 px-3 py-1.5 text-[11px] font-semibold text-white/85 transition-colors hover:bg-white/10"
            >
              Nanti
            </button>
            <button
              type="button"
              onClick={() => updateServiceWorker(true)}
              className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-[#142B4A] transition-colors hover:bg-slate-100"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Wrapper banner status PWA (offline + update). Otomatis nonaktif pada app native.
 */
export default function PwaStatusBanner() {
  if (isNativeApp()) {
    return null;
  }
  return <WebPwaStatusBanner />;
}
