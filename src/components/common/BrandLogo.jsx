// Komponen logo resmi FinTrack tunggal (1 desain & 1 warna asli di Light & Dark Mode).
const SIZE_CLASSES = {
  sm: {
    box: 'h-8 w-8 rounded-xl p-1',
    text: 'text-base',
  },
  md: {
    box: 'h-9 w-9 rounded-xl p-1',
    text: 'text-lg',
  },
  lg: {
    box: 'h-12 w-12 rounded-2xl p-1.5',
    text: 'text-2xl',
  },
};

export default function BrandLogo({
  size = 'md',
  inverted = false,
  showWordmark = true,
  className = '',
}) {
  const scale = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const finColor = inverted ? 'text-white' : 'text-[#142B4A] dark:text-white';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Wadah kotak membulat gelap (#0B1220) selaras Dark Vault & ikon PWA FinTrack */}
      <span
        className={`inline-flex shrink-0 items-center justify-center bg-[#0B1220] shadow-xs ring-1 ring-white/15 ${scale.box}`}
        aria-hidden="true"
      >
        <img
          src="/fintrack-logo.png"
          alt="Logo FinTrack"
          className="h-full w-full object-contain"
          draggable={false}
        />
      </span>

      {showWordmark && (
        <span className={`font-bold tracking-[-0.025em] leading-none ${scale.text}`}>
          <span className={finColor}>Fin</span>
          <span className="text-[#16A36A]">Track</span>
        </span>
      )}
    </div>
  );
}
