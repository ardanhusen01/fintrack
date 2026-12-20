import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

async function queryUserProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('Gagal memuat profil user:', error.message);
    return null;
  }

  return data;
}

async function queryHasActivePocket(userId) {
  const { count, error } = await supabase
    .from('pockets')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_active', true);

  if (error) {
    console.error('Gagal memeriksa status kantong user:', error.message);
    return false;
  }

  return (count ?? 0) > 0;
}

/**
 * Menyediakan state autentikasi Supabase, data profil, dan status onboarding Pocket.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [authInitialized, setAuthInitialized] = useState(false);
  const [profile, setProfile] = useState(null);
  const [hasPocket, setHasPocket] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const user = session?.user ?? null;

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) {
        console.error('Gagal membaca sesi awal:', error.message);
      }
      setSession(data?.session ?? null);
      setAuthInitialized(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      setSession(nextSession ?? null);
      setAuthInitialized(true);

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        setIsPasswordRecovery(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authInitialized) return;

    if (!user?.id) {
      setProfile(null);
      setHasPocket(false);
      setLoadedUserId(null);
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    setDataLoading(true);

    Promise.all([queryUserProfile(user.id), queryHasActivePocket(user.id)])
      .then(([nextProfile, nextHasPocket]) => {
        if (cancelled) return;
        setProfile(nextProfile);
        setHasPocket(nextHasPocket);
        setLoadedUserId(user.id);
      })
      .finally(() => {
        if (!cancelled) {
          setDataLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authInitialized, user?.id]);

  const refreshProfile = useCallback(async () => {
    if (!user?.id) {
      setProfile(null);
      return null;
    }
    const nextProfile = await queryUserProfile(user.id);
    setProfile(nextProfile);
    return nextProfile;
  }, [user?.id]);

  const refreshOnboardingStatus = useCallback(async () => {
    if (!user?.id) {
      setHasPocket(false);
      return false;
    }
    const nextHasPocket = await queryHasActivePocket(user.id);
    setHasPocket(nextHasPocket);
    return nextHasPocket;
  }, [user?.id]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
    setSession(null);
    setProfile(null);
    setHasPocket(false);
    setLoadedUserId(null);
    setIsPasswordRecovery(false);
  }, []);

  const isUserDataPending = Boolean(user?.id) && loadedUserId !== user.id;
  const loading = !authInitialized || dataLoading || isUserDataPending;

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

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Hook untuk mengakses state autentikasi dan profil FinTrack.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam <AuthProvider>.');
  }
  return context;
}
