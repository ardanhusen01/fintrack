// Mengimpor hook React untuk menyimpan event beforeinstallprompt dan memantau mode tampilan.
import { useCallback, useEffect, useState } from 'react';
// Mengimpor helper deteksi platform native (Capacitor).
import { isNativeApp } from '../../utils/platform';

// Mengecek apakah aplikasi sedang berjalan dalam mode standalone (terpasang di layar utama).
function checkIsStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

// Mengecek apakah perangkat pengguna adalah iOS (iPhone/iPad/iPod) pada browser non-standalone.
function checkIsIos() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIosDevice = /iPhone|iPad|iPod/i.test(ua);
  // iPadOS modern melaporkan diri sebagai MacIntel dengan dukungan layar sentuh.
  const isIpadOs =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isIosDevice || isIpadOs;
}

/**
 * Hook ringan untuk menangani instalasi PWA di Android/Chrome/Edge (beforeinstallprompt)
 * dan deteksi petunjuk manual di iOS Safari.
 * Otomatis tersembunyi pada aplikasi native atau saat sudah berjalan standalone.
 */
export function usePwaInstall() {
  const native = isNativeApp();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(checkIsStandalone);
  const [isIos] = useState(checkIsIos);

  useEffect(() => {
    if (native || typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia('(display-mode: standalone)');

    const handleDisplayModeChange = (event) => {
      setIsStandalone(event.matches || window.navigator.standalone === true);
    };

    const handleBeforeInstallPrompt = (event) => {
      // Menahan prompt bawaan browser agar pengguna memasang hanya lewat tombol di Settings.
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', handleDisplayModeChange);
      }
    };
  }, [native]);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome === 'accepted';
  }, [deferredPrompt]);

  return {
    hidden: native || isStandalone,
    isStandalone,
    canInstall: Boolean(deferredPrompt),
    isIos,
    promptInstall,
  };
}
