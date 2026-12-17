import { Wallet } from 'lucide-react';

const SIZE_CLASSES = {
  sm: {
    badge: 'h-8 w-8 rounded-lg',
    icon: 16,
    text: 'text-base',
  },
  md: {
    badge: 'h-9 w-9 rounded-xl',
    icon: 18,
    text: 'text-lg',
  },
  lg: {
    badge: 'h-11 w-11 rounded-2xl',
    icon: 22,
    text: 'text-xl',
  },
};

/**
 * Logo FinTrack sementara menggunakan ikon dompet (dapat diganti ke logo custom di 1 file).
 */
export default function BrandLogo({
  size = 'md',
  inverted = false,
  showWordmark = true,
  className = '',
}) {
  const scale = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const badgeStyle = inverted
    ? 'bg-white/15 text-white border border-white/20'
    : 'bg-navy text-white shadow-xs';
  const wordmarkStyle = inverted ? 'text-white' : 'text-foreground';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`inline-flex shrink-0 items-center justify-center ${scale.badge} ${badgeStyle}`}
        aria-hidden="true"
      >
        <Wallet size={scale.icon} strokeWidth={2} />
      </span>

      {showWordmark && (
        <span className={`font-bold tracking-tight ${scale.text} ${wordmarkStyle}`}>
          FinTrack
        </span>
      )}
    </div>
  );
}
