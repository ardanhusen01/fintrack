// Mengimpor hook React untuk membuat Context, menyimpan state, efek samping, dan memoization
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
// Mengimpor koneksi tunggal Supabase client
import { supabase } from '../lib/supabaseClient';

// Membuat objek Context global untuk menyimpan dan membagikan state autentikasi
const AuthContext = createContext(null);

// Fungsi bantu untuk mengambil satu baris data profil user dari tabel "profiles" di Supabase
async function queryUserProfile(userId) {
  // Mengambil semua kolom profil milik userId; maybeSingle mengembalikan null jika tidak ada baris
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  // Jika terjadi error saat query, catat di console dan kembalikan null
  if (error) {
    console.error('Gagal memuat profil user:', error.message);
    return null;
  }

  // Mengembalikan objek profil pengguna yang berhasil dimuat
  return data;
}

// Fungsi bantu untuk mengecek apakah user sudah memiliki minimal 1 kantong (pocket) aktif
async function queryHasActivePocket(userId) {
  // Menghitung jumlah kantong aktif milik userId tanpa mengunduh seluruh isi datanya (head: true)
  const { count, error } = await supabase
    .from('pockets')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_active', true)
    .is('deleted_at', null);

  // Jika query gagal, catat error ke console dan anggap belum punya kantong
  if (error) {
    console.error('Gagal memeriksa status kantong user:', error.message);
    return false;
  }

  // Mengembalikan true jika jumlah kantong aktif lebih dari 0
  return (count ?? 0) > 0;
}

/**
 * Menyediakan state autentikasi Supabase, data profil, dan status onboarding Pocket.
 */
// Komponen provider yang mengelola seluruh status login, profil, dan onboarding kantong pengguna
export function AuthProvider({ children }) {
  // Menyimpan objek sesi aktif dari Supabase (null jika belum login)
  const [session, setSession] = useState(null);
  // Menandai apakah pembacaan sesi awal dari browser/Supabase sudah selesai
  const [authInitialized, setAuthInitialized] = useState(false);
  // Menyimpan data profil lengkap user dari tabel "profiles"
  const [profile, setProfile] = useState(null);
  // Menandai apakah user sudah punya minimal 1 kantong aktif (untuk menentukan onboarding)
  const [hasPocket, setHasPocket] = useState(false);
  // Menyimpan ID user terakhir yang data profil dan kantongnya sudah selesai dimuat
  const [loadedUserId, setLoadedUserId] = useState(null);
  // Menandai proses pengambilan data profil/kantong yang sedang berjalan
  const [dataLoading, setDataLoading] = useState(false);
  // Menandai apakah user sedang membuka aplikasi dari tautan pemulihan kata sandi
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  // Mengambil objek user dari sesi aktif, atau null bila tidak ada sesi
  const user = session?.user ?? null;

  // Efek yang berjalan sekali saat komponen dipasang untuk memuat sesi awal dan memantau perubahan login
  useEffect(() => {
    // Penanda agar kita tidak memperbarui state setelah komponen sudah dilepas (unmount)
    let mounted = true;

    // Meminta sesi login yang tersimpan saat aplikasi pertama kali dibuka
    supabase.auth.getSession().then(({ data, error }) => {
      // Hentikan jika komponen sudah tidak aktif
      if (!mounted) return;
      // Catat error ke console jika pembacaan sesi gagal
      if (error) {
        console.error('Gagal membaca sesi awal:', error.message);
      }
      // Simpan sesi yang ditemukan (atau null) dan tandai inisialisasi selesai
      setSession(data?.session ?? null);
      setAuthInitialized(true);
    });

    // Berlangganan peristiwa autentikasi (login, logout, refresh token, reset password)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // Abaikan jika komponen sudah tidak aktif
      if (!mounted) return;

      // Perbarui state sesi setiap kali status autentikasi berubah
      setSession(nextSession ?? null);
      setAuthInitialized(true);

      // Jika user datang dari tautan lupa kata sandi, aktifkan flag recovery
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // Matikan flag recovery saat user logout atau selesai memperbarui kata sandi
        setIsPasswordRecovery(false);
      }
    });

    // Fungsi pembersih saat komponen dilepas agar tidak terjadi kebocoran memori/listener
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Efek untuk memuat data profil dan status kantong setiap kali sesi awal siap atau ID user berubah
  useEffect(() => {
    // Tunggu sampai pemeriksaan sesi awal selesai
    if (!authInitialized) return;

    // Jika tidak ada user yang login, kosongkan semua state data pengguna
    if (!user?.id) {
      setProfile(null);
      setHasPocket(false);
      setLoadedUserId(null);
      setDataLoading(false);
      return;
    }

    // Penanda pembatalan untuk menghindari race condition jika ID user berubah cepat
    let cancelled = false;
    // Tandai bahwa data profil dan kantong sedang dimuat
    setDataLoading(true);

    // Jalankan query profil dan query cek kantong secara bersamaan agar lebih cepat
    Promise.all([queryUserProfile(user.id), queryHasActivePocket(user.id)])
      .then(([nextProfile, nextHasPocket]) => {
        // Jangan update state jika efek sudah dibatalkan
        if (cancelled) return;
        // Simpan hasil profil, status kantong, dan ID user yang datanya sudah ter-load
        setProfile(nextProfile);
        setHasPocket(nextHasPocket);
        setLoadedUserId(user.id);
      })
      .finally(() => {
        // Matikan indikator loading setelah proses selesai (sukses maupun gagal)
        if (!cancelled) {
          setDataLoading(false);
        }
      });

    // Tandai efek sebelumnya dibatalkan jika user?.id berubah sebelum request selesai
    return () => {
      cancelled = true;
    };
  }, [authInitialized, user?.id]);

  // Fungsi untuk memuat ulang data profil user dari database (misalnya setelah edit profil)
  const refreshProfile = useCallback(async () => {
    // Jika belum ada user aktif, kosongkan profil dan kembalikan null
    if (!user?.id) {
      setProfile(null);
      return null;
    }
    // Ambil data profil terbaru dari Supabase lalu simpan ke state
    const nextProfile = await queryUserProfile(user.id);
    setProfile(nextProfile);
    return nextProfile;
  }, [user?.id]);

  // Fungsi untuk mengecek ulang apakah user sudah punya kantong aktif (misalnya setelah onboarding)
  const refreshOnboardingStatus = useCallback(async () => {
    // Jika tidak ada user aktif, set status kantong ke false
    if (!user?.id) {
      setHasPocket(false);
      return false;
    }
    // Ambil status kantong terbaru dari Supabase lalu simpan ke state
    const nextHasPocket = await queryHasActivePocket(user.id);
    setHasPocket(nextHasPocket);
    return nextHasPocket;
  }, [user?.id]);

  // Fungsi untuk mengeluarkan (logout) pengguna dari Supabase dan mereset seluruh state lokal
  const signOut = useCallback(async () => {
    // Meminta Supabase mengakhiri sesi autentikasi saat ini
    const { error } = await supabase.auth.signOut();
    // Lempar error agar komponen pemanggil bisa menampilkan pesan ke pengguna
    if (error) {
      throw error;
    }
    // Membersihkan semua data user dari state React
    setSession(null);
    setProfile(null);
    setHasPocket(false);
    setLoadedUserId(null);
    setIsPasswordRecovery(false);
  }, []);

  // Bernilai true jika user sudah login tetapi data profil/kantong untuk ID user tersebut belum selesai dimuat
  const isUserDataPending = Boolean(user?.id) && loadedUserId !== user.id;
  // Status loading gabungan: masih loading jika sesi belum siap, sedang fetch data, atau data user belum sinkron
  const loading = !authInitialized || dataLoading || isUserDataPending;

  // Membungkus nilai context dengan useMemo agar komponen anak tidak re-render berlebihan
  const value = useMemo(
    () => ({
      session,
      user,
      profile,
      hasPocket,
      loading,
      isPasswordRecovery,
      refreshProfile,
      refreshOnboardingStatus,
      signOut,
    }),
    [
      session,
      user,
      profile,
      hasPocket,
      loading,
      isPasswordRecovery,
      refreshProfile,
      refreshOnboardingStatus,
      signOut,
    ]
  );

  // Membagikan state dan fungsi autentikasi ke seluruh komponen anak (children)
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Hook untuk mengakses state autentikasi dan profil FinTrack.
 */
// Custom hook praktis agar komponen lain cukup memanggil useAuth() tanpa mengimpor AuthContext
export function useAuth() {
  // Membaca nilai AuthContext terdekat
  const context = useContext(AuthContext);
  // Beri pesan error jelas jika hook dipanggil di luar <AuthProvider>
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam <AuthProvider>.');
  }
  // Mengembalikan seluruh state dan fungsi autentikasi
  return context;
}
