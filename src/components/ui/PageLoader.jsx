import BrandLogo from './BrandLogo';

/**
 * Layar loading minimalis saat aplikasi memeriksa sesi autentikasi atau menyiapkan workspace.
 */
export default function PageLoader({ label = 'Memuat FinTrack...' }) {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-6 text-foreground"
      role="status"
      aria-live="polite"
    >
      <BrandLogo size="lg" />

      <div className="flex items-center gap-3">
        <span
          className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-muted">{label}</p>
      </div>
    </div>
  );
}
