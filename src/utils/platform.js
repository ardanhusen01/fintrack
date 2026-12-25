/**
 * Helper deteksi platform runtime.
 * Saat Capacitor Android dipasang nanti, ganti implementasi menjadi:
 *   import { Capacitor } from '@capacitor/core';
 *   return Capacitor.isNativePlatform();
 * agar route `/` pada aplikasi APK otomatis mengarah ke Login / Dashboard.
 */
export function isNativeApp() {
  return false;
}
