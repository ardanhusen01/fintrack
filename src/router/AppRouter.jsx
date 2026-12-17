import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Button } from '@heroui/react';
import { Moon, Sun } from 'lucide-react';
import { GuestRoute, OnboardingGuard, ProtectedRoute } from '../components/guards/RouteGuards';
import BrandLogo from '../components/ui/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const QUICK_LINKS = [
  { to: '/login', label: 'Masuk' },
  { to: '/register', label: 'Daftar' },
  { to: '/forgot-password', label: 'Lupa Kata Sandi' },
  { to: '/reset-password', label: 'Atur Ulang Kata Sandi' },
  { to: '/dashboard', label: 'Beranda' },
];

/**
 * Halaman placeholder sementara untuk memverifikasi alur router, theme toggle, dan route guards.
 */
function RoutePlaceholder({ title, description, area }) {
  const { theme, toggleTheme } = useTheme();
  const { user, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-background px-6 py-10 text-foreground">
      <div className="mx-auto max-w-2xl">
        <div className="ft-ledger-sheet p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
            <BrandLogo size="md" />

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onPress={toggleTheme}
                aria-label="Ubah tema tampilan"
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
              </Button>

              {user && (
                <Button variant="danger-soft" size="sm" onPress={signOut}>
                  Keluar
                </Button>
              )}
            </div>
          </div>

          <div className="py-6">
            <span className="inline-flex rounded-full bg-info-soft px-3 py-1 text-xs font-semibold text-info-soft-text">
              {area}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight">{title}</h1>
            <p className="mt-2 text-sm text-muted">{description}</p>
          </div>

          <div className="border-t border-border pt-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
              Navigasi Uji Rute
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="rounded-full border border-border bg-surface-secondary px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-accent hover:text-accent"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Konfigurasi seluruh rute halaman FinTrack beserta pembungkus guard masing-masing.
 */
export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Area Tamu (hanya untuk user yang belum login) */}
        <Route element={<GuestRoute />}>
          <Route
            path="/login"
            element={
              <RoutePlaceholder
                area="Akun · Tamu"
                title="Masuk — FinTrack"
                description="Halaman masuk akun untuk mulai mengelola keuangan pribadi Anda."
              />
            }
          />
          <Route
            path="/register"
            element={
              <RoutePlaceholder
                area="Akun · Tamu"
                title="Daftar Akun — FinTrack"
                description="Halaman pendaftaran akun baru dengan pengecekan ketersediaan nama pengguna secara langsung."
              />
            }
          />
          <Route
            path="/forgot-password"
            element={
              <RoutePlaceholder
                area="Akun · Tamu"
                title="Lupa Kata Sandi — FinTrack"
                description="Halaman permintaan tautan pengaturan ulang kata sandi ke alamat email terdaftar."
              />
            }
          />
        </Route>

        {/* Rute Pemulihan Password (dibuka dari tautan email Supabase) */}
        <Route
          path="/reset-password"
          element={
            <RoutePlaceholder
              area="Akun · Pemulihan"
              title="Atur Ulang Kata Sandi — FinTrack"
              description="Halaman pembuatan kata sandi baru setelah membuka tautan pemulihan dari email."
            />
          }
        />

        {/* Area Terproteksi (wajib login) */}
        <Route element={<ProtectedRoute />}>
          {/* Pengaturan Awal 2 Langkah */}
          <Route
            path="/onboarding/pocket"
            element={
              <RoutePlaceholder
                area="Pengaturan Awal · Langkah 1"
                title="Buat Kantong Pertama"
                description="Langkah awal membuat kantong utama sebelum masuk ke Beranda."
              />
            }
          />
          <Route
            path="/onboarding/allocation/:pocketId"
            element={
              <RoutePlaceholder
                area="Pengaturan Awal · Langkah 2"
                title="Bagi Alokasi Awal"
                description="Langkah membagi saldo kantong pertama ke beberapa pos alokasi hingga sisa Rp 0."
              />
            }
          />

          {/* Area Aplikasi Utama (wajib sudah punya minimal 1 Kantong aktif) */}
          <Route element={<OnboardingGuard />}>
            <Route
              path="/dashboard"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Beranda — FinTrack"
                  description="Ringkasan total saldo, arus kas bulanan, daftar kantong, dan transaksi terbaru."
                />
              }
            />
            <Route
              path="/transactions"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Transaksi — FinTrack"
                  description="Riwayat pemasukan, pengeluaran, pindah saldo antar kantong, serta ekspor PDF/Excel."
                />
              }
            />
            <Route
              path="/transactions/:id"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Rincian Transaksi — FinTrack"
                  description="Rincian lengkap transaksi beserta pembagian pos alokasinya."
                />
              }
            />
            <Route
              path="/transactions/:id/edit"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Ubah Transaksi — FinTrack"
                  description="Ubah data transaksi dengan penghitungan ulang saldo secara otomatis."
                />
              }
            />
            <Route
              path="/pockets"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Kantong & Alokasi — FinTrack"
                  description="Daftar kantong keuangan beserta total dana yang tersimpan."
                />
              }
            />
            <Route
              path="/pockets/:id"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Rincian Kantong — FinTrack"
                  description="Ringkasan saldo kantong, daftar pos alokasi, dan riwayat transaksi terkait."
                />
              }
            />
            <Route
              path="/pockets/:id/allocations"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Kelola Alokasi — FinTrack"
                  description="Pengaturan pembagian saldo ke beberapa pos alokasi di dalam kantong."
                />
              }
            />
            <Route
              path="/notes"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Pencatatan — FinTrack"
                  description="Catatan anggaran terpisah yang tidak memengaruhi saldo kantong."
                />
              }
            />
            <Route
              path="/notes/new"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Buat Catatan — FinTrack"
                  description="Buat catatan keuangan baru beserta daftar pemasukan dan pengeluaran terpisah."
                />
              }
            />
            <Route
              path="/notes/:id"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Rincian Catatan — FinTrack"
                  description="Ringkasan dan daftar pos pada catatan keuangan."
                />
              }
            />
            <Route
              path="/goals"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Target Tabungan — FinTrack"
                  description="Target tabungan yang terhubung langsung ke wadah pos alokasi khusus."
                />
              }
            />
            <Route
              path="/goals/:id"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Rincian Target Tabungan — FinTrack"
                  description="Progres target tabungan dan riwayat setoran dana."
                />
              }
            />
            <Route
              path="/settings"
              element={
                <RoutePlaceholder
                  area="Aplikasi Utama"
                  title="Pengaturan — FinTrack"
                  description="Pengaturan profil, foto profil, kategori, bahasa, mata uang, dan tema tampilan."
                />
              }
            />
          </Route>
        </Route>

        {/* Root & Fallback */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
