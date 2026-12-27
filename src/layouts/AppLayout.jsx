// Mengambil komponen navigasi Link, NavLink, dan Outlet dari react-router-dom
import { Link, NavLink, Outlet } from 'react-router-dom';
// Mengambil ikon-ikon menu navigasi dan tombol aksi dari lucide-react
import {
  // Ikon panah bolak-balik untuk menu Transaksi
  ArrowLeftRight,
  // Ikon grid dashboard untuk menu Beranda
  LayoutDashboard,
  // Ikon keluar untuk tombol logout
  LogOut,
  // Ikon bulan untuk tombol mode gelap
  Moon,
  // Ikon buku catatan untuk menu Pencatatan
  NotebookPen,
  // Ikon roda gigi untuk menu Pengaturan
  Settings,
  // Ikon matahari untuk tombol mode terang
  Sun,
  // Ikon sasaran untuk menu Target Tabungan
  Target,
  // Ikon tempat sampah untuk menu Tempat Sampah
  Trash2,
  // Ikon dompet untuk menu Kantong & Alokasi
  Wallet,
} from 'lucide-react';
// Mengambil komponen logo FinTrack
import BrandLogo from '../components/ui/BrandLogo';
// Mengambil hook useAuth untuk mendapatkan data profil, user, dan fungsi keluar
import { useAuth } from '../context/AuthContext';
// Mengambil hook useTheme untuk membaca dan mengganti tema terang/gelap
import { useTheme } from '../context/ThemeContext';
// Mengambil provider & overlay panduan interaktif FinTrack (hanya aktif di area terautentikasi)
import { TourProvider } from '../context/TourContext';
import InteractiveTourOverlay from '../components/tour/InteractiveTourOverlay';

// Daftar menu utama yang dipakai di navigasi atas (desktop) dan dock bawah (mobile)
const NAV_ITEMS = [
  // Menu menuju halaman Beranda/Dashboard
  { to: '/dashboard', label: 'Beranda', shortLabel: 'Beranda', Icon: LayoutDashboard },
  // Menu menuju halaman daftar Transaksi
  { to: '/transactions', label: 'Transaksi', shortLabel: 'Transaksi', Icon: ArrowLeftRight },
  // Menu menuju halaman Kantong & Alokasi
  { to: '/pockets', label: 'Kantong & Alokasi', shortLabel: 'Kantong', Icon: Wallet },
  // Menu menuju halaman Pencatatan
  { to: '/notes', label: 'Pencatatan', shortLabel: 'Catatan', Icon: NotebookPen },
  // Menu menuju halaman Target Tabungan
  { to: '/goals', label: 'Target Tabungan', shortLabel: 'Target', Icon: Target },
];

// Fungsi bantuan untuk membuat 1-2 huruf inisial avatar dari nama lengkap atau username
function getInitials(fullName, username) {
  // Mengambil nama lengkap jika ada, jika tidak pakai username, atau default 'F'
  const source = (fullName || username || 'F').trim();
  // Memecah nama menjadi kata-kata terpisah dan membuang spasi kosong
  const parts = source.split(/\s+/).filter(Boolean);
  // Jika ada minimal 2 kata, ambil huruf pertama dari dua kata terdepan
  if (parts.length >= 2) {
    // Menggabungkan dua inisial dan mengubahnya jadi huruf kapital
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  // Jika hanya satu kata, ambil 2 huruf pertama dan kapitalisasi
  return source.slice(0, 2).toUpperCase();
}

/**
 * Kerangka navigasi utama FinTrack Opsi 1 (tanpa sidebar kiri):
 * - Desktop: Floating Top Pill Dock
 * - Mobile: Floating Bottom Dock ringkas
 */
// Komponen layout utama untuk seluruh halaman aplikasi setelah pengguna login
export default function AppLayout() {
  // Mengambil data profil, akun user, dan fungsi signOut dari AuthContext
  const { profile, user, signOut } = useAuth();
  // Mengambil tema aktif dan fungsi toggleTheme dari ThemeContext
  const { theme, toggleTheme } = useTheme();

  // Menentukan nama panggilan pendek untuk ditampilkan di tombol profil
  const displayName =
    profile?.full_name?.trim().split(/\s+/)[0] ||
    profile?.username ||
    user?.email?.split('@')[0] ||
    'Pengguna';
  // Menghitung huruf inisial jika pengguna belum memasang foto profil
  const initials = getInitials(profile?.full_name, profile?.username || user?.email);

  // Mengembalikan struktur halaman utama: header atas, konten (Outlet), dan dock bawah mobile
  return (
    <TourProvider>
      {/* Pembungkus utama minimal setinggi layar penuh dengan warna tema aktif */}
      <div className="min-h-screen bg-background text-foreground">
      {/* Desktop & Mobile Top Floating Pill Dock */}
      <div className="sticky top-0 z-40 mx-auto max-w-[1140px] px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:px-6 sm:pt-[calc(1rem+env(safe-area-inset-top))] lg:top-4 lg:pt-0">
        {/* Bar navigasi berbentuk kapsul mengambang */}
        <header className="ft-dock flex items-center justify-between gap-3 rounded-full px-3 py-2 sm:px-4">
          {/* Tautan logo yang mengarahkan kembali ke halaman Beranda */}
          <Link
            to="/dashboard"
            className="shrink-0 focus:outline-none"
            aria-label="Kembali ke Beranda FinTrack"
          >
            {/* Komponen logo FinTrack ukuran kecil */}
            <BrandLogo size="sm" />
          </Link>

          {/* Menu Utama Tengah (Desktop) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-1 rounded-full bg-surface-secondary p-1 lg:flex"
          >
            {/* Melakukan perulangan untuk setiap menu di NAV_ITEMS */}
            {NAV_ITEMS.map(({ to, label, Icon }) => (
              // NavLink otomatis mengetahui apakah halaman tersebut sedang aktif (isActive)
              <NavLink
                key={to}
                to={to}
                data-tour={to === '/pockets' ? 'nav-pockets' : undefined}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-accent text-white shadow-xs'
                      : 'text-muted hover:text-foreground'
                  }`
                }
              >
                {/* Ikon menu */}
                <Icon size={14} aria-hidden="true" />
                {/* Nama lengkap menu */}
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Aksi Kanan: Sampah, Pengaturan, Tema, Profil, Keluar */}
          <div className="flex shrink-0 items-center gap-1.5">
            {/* Tombol ikon menuju halaman Tempat Sampah */}
            <NavLink
              to="/trash"
              data-tour="nav-trash"
              aria-label="Tempat Sampah"
              title="Tempat Sampah"
              className={({ isActive }) =>
                `inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  isActive
                    ? 'border-accent bg-accent text-white'
                    : 'border-border bg-surface text-muted hover:border-accent/50 hover:text-foreground'
                }`
              }
            >
              <Trash2 size={15} />
            </NavLink>

            {/* Tombol ikon menuju halaman Pengaturan */}
            <NavLink
              to="/settings"
              data-tour="nav-settings"
              aria-label="Pengaturan"
              title="Pengaturan"
              className={({ isActive }) =>
                `inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  isActive
                    ? 'border-accent bg-accent text-white'
                    : 'border-border bg-surface text-muted hover:border-accent/50 hover:text-foreground'
                }`
              }
            >
              {/* Ikon roda gigi pengaturan */}
              <Settings size={15} />
            </NavLink>

            {/* Tombol ikon untuk mengganti tema terang/gelap */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-muted transition-colors hover:border-accent/50 hover:text-foreground"
            >
              {/* Menampilkan ikon matahari saat mode gelap atau bulan saat mode terang */}
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            {/* Tombol pil profil yang membuka halaman Pengaturan */}
            <Link
              to="/settings"
              title="Lihat profil dan pengaturan"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-2.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50"
            >
              {/* Jika ada foto profil tampilkan gambar, jika tidak tampilkan lingkaran inisial */}
              {profile?.avatar_url ? (
                // Foto profil pengguna
                <img
                  src={profile.avatar_url}
                  alt={displayName}
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                // Lingkaran avatar pengganti berisi huruf inisial nama
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-navy text-[10px] font-bold text-white">
                  {/* Menampilkan huruf inisial */}
                  {initials}
                </span>
              )}
              {/* Nama panggilan pengguna (disembunyikan di layar ponsel kecil) */}
              <span className="hidden max-w-[96px] truncate sm:inline">{displayName}</span>
            </Link>

            {/* Tombol ikon keluar dari akun */}
            <button
              type="button"
              onClick={signOut}
              aria-label="Keluar dari akun"
              title="Keluar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-muted transition-colors hover:border-expense/40 hover:bg-expense-soft hover:text-expense-soft-text"
            >
              {/* Ikon keluar */}
              <LogOut size={15} />
            </button>
          </div>
        </header>
      </div>

      {/* Konten Utama */}
      <main className="mx-auto w-full max-w-[1140px] px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:pb-12">
        {/* Tempat halaman anak (Dashboard, Transaksi, dll.) dirender oleh React Router */}
        <Outlet />
      </main>

      {/* Mobile Floating Bottom Dock */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 px-3 lg:hidden"
      >
        {/* Kapsul navigasi 5 kolom khusus layar ponsel/tablet kecil */}
        <div className="ft-dock mx-auto grid max-w-md grid-cols-5 items-center rounded-full px-2 py-1.5">
          {/* Melakukan perulangan menu menggunakan label singkat (shortLabel) */}
          {NAV_ITEMS.map(({ to, shortLabel, Icon }) => (
            // NavLink vertikal berisi ikon di atas dan nama pendek di bawah
            <NavLink
              key={to}
              to={to}
              data-tour={to === '/pockets' ? 'nav-pockets' : undefined}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold transition-colors ${
                  isActive ? 'bg-accent text-white' : 'text-muted hover:text-foreground'
                }`
              }
            >
              {/* Ikon menu */}
              <Icon size={16} aria-hidden="true" />
              {/* Label pendek agar muat di layar sempit */}
              <span className="truncate">{shortLabel}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
    <InteractiveTourOverlay />
    </TourProvider>
  );
}