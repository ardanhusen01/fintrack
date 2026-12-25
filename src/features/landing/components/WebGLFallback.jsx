/**
 * Fallback 2D ringan berbasis CSS/SVG saat WebGL tidak didukung,
 * terjadi `webglcontextlost`, atau model `.glb` gagal dimuat.
 */
export default function WebGLFallback({ isDark }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none flex h-full w-full items-center justify-center px-6 pt-16"
    >
      <div className="relative flex w-full max-w-2xl flex-col items-center">
        {/* Glow halus lampu saat dark mode */}
        {isDark && (
          <div className="absolute -top-8 right-10 h-44 w-44 rounded-full bg-amber-300/15 blur-3xl sm:right-20" />
        )}

        {/* Ilustrasi meja kerja minimalis SVG */}
        <svg
          viewBox="0 0 640 380"
          className="w-full max-w-xl drop-shadow-[0_24px_48px_rgba(20,43,74,0.18)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Bayangan lantai */}
          <ellipse
            cx="320"
            cy="336"
            rx="238"
            ry="18"
            fill={isDark ? 'rgba(2,6,23,0.45)' : 'rgba(20,43,74,0.12)'}
          />

          {/* Kaki meja */}
          <rect x="132" y="216" width="14" height="118" rx="4" fill={isDark ? '#334155' : '#475569'} />
          <rect x="494" y="216" width="14" height="118" rx="4" fill={isDark ? '#334155' : '#475569'} />
          <rect x="166" y="216" width="12" height="104" rx="4" fill={isDark ? '#1E293B' : '#64748B'} />
          <rect x="462" y="216" width="12" height="104" rx="4" fill={isDark ? '#1E293B' : '#64748B'} />

          {/* Rangka dan permukaan meja */}
          <rect x="108" y="206" width="424" height="16" rx="6" fill={isDark ? '#1E3A5F' : '#CBD5E1'} />
          <rect x="92" y="190" width="456" height="22" rx="8" fill={isDark ? '#274263' : '#E2E8F0'} />

          {/* Laptop */}
          <rect x="208" y="92" width="192" height="96" rx="10" fill={isDark ? '#0F172A' : '#1E293B'} />
          <rect x="216" y="100" width="176" height="80" rx="6" fill="#142B4A" />
          {/* Mini grafik layar laptop */}
          <rect x="230" y="114" width="66" height="10" rx="4" fill="#2563EB" fillOpacity="0.8" />
          <rect x="230" y="130" width="44" height="6" rx="3" fill="#94A3B8" fillOpacity="0.5" />
          <rect x="230" y="150" width="16" height="20" rx="3" fill="#16A36A" />
          <rect x="252" y="142" width="16" height="28" rx="3" fill="#DC5252" />
          <rect x="274" y="134" width="16" height="36" rx="3" fill="#16A36A" />
          <rect x="296" y="148" width="16" height="22" rx="3" fill="#F59E0B" />
          <rect x="330" y="114" width="48" height="24" rx="5" fill="#1E3A5F" />
          <rect x="330" y="146" width="48" height="24" rx="5" fill="#1E3A5F" />
          {/* Alas laptop */}
          <path d="M188 190H420L408 184H200L188 190Z" fill={isDark ? '#475569' : '#94A3B8'} />

          {/* Lampu meja */}
          <rect x="444" y="182" width="42" height="8" rx="4" fill={isDark ? '#334155' : '#475569'} />
          <path
            d="M465 182L472 118L438 104"
            stroke={isDark ? '#475569' : '#334155'}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M424 114L448 92L464 116L432 126Z" fill={isDark ? '#1E3A5F' : '#142B4A'} />
          <circle
            cx="434"
            cy="120"
            r="8"
            fill={isDark ? '#FDE68A' : '#FEF3C7'}
          />
          {isDark && (
            <path
              d="M424 126L382 190H468L444 124Z"
              fill="rgba(253, 224, 71, 0.10)"
            />
          )}

          {/* Mug kopi */}
          <rect x="134" y="156" width="32" height="34" rx="7" fill={isDark ? '#CBD5E1' : '#FFFFFF'} />
          <path
            d="M166 164H172C176 164 178 167 178 172C178 177 176 180 172 180H166"
            stroke={isDark ? '#CBD5E1' : '#FFFFFF'}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <rect x="138" y="160" width="24" height="5" rx="2.5" fill="#6B4226" />
          <path
            d="M144 148C141 142 147 136 144 130"
            stroke={isDark ? 'rgba(226,232,240,0.45)' : 'rgba(100,116,139,0.35)'}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M155 150C152 143 158 138 155 132"
            stroke={isDark ? 'rgba(226,232,240,0.35)' : 'rgba(100,116,139,0.28)'}
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Tanaman kecil */}
          <path d="M500 162H526L522 190H504L500 162Z" fill={isDark ? '#9A5B3E' : '#C2785C'} />
          <ellipse cx="508" cy="150" rx="10" ry="15" transform="rotate(-18 508 150)" fill="#16A36A" />
          <ellipse cx="520" cy="152" rx="9" ry="14" transform="rotate(20 520 152)" fill="#15803D" />
          <ellipse cx="513" cy="144" rx="7" ry="13" fill="#22C55E" />
        </svg>

        {/* Kartu ringkasan aksen FinTrack */}
        <div className="mt-4 flex flex-wrap justify-center gap-2.5 text-xs font-medium">
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-1 text-[var(--foreground)]">
            Kantong & Alokasi
          </span>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-1 text-[#16A36A]">
            + Arus Kas
          </span>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-1 text-[#F59E0B]">
            Target Tabungan
          </span>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-1 text-[var(--muted)]">
            Laporan PDF
          </span>
        </div>
      </div>
    </div>
  );
}
