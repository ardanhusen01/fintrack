import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from './AuthContext';

const THEME_STORAGE_KEY = 'fintrack-theme';
const VALID_THEMES = new Set(['light', 'dark']);

const ThemeContext = createContext(null);

function readStoredTheme() {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_THEMES.has(stored) ? stored : 'light';
  } catch {
    return 'light';
  }
}

function saveStoredTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Abaikan jika akses localStorage dibatasi browser
  }
}

function applyThemeToDom(theme) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.classList.toggle('dark', theme === 'dark');
}

/**
 * Menyediakan pengaturan tema Light/Dark yang tersinkron ke DOM, localStorage, dan Supabase profile.
 */
export function ThemeProvider({ children }) {
  const { user, profile } = useAuth();
  const [theme, setThemeState] = useState(readStoredTheme);

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  useEffect(() => {
    if (profile?.theme && VALID_THEMES.has(profile.theme)) {
      setThemeState(profile.theme);
      saveStoredTheme(profile.theme);
    }
  }, [profile?.theme]);

  const setTheme = useCallback(
    async (nextTheme) => {
      if (!VALID_THEMES.has(nextTheme)) return;

      setThemeState(nextTheme);
      saveStoredTheme(nextTheme);

      if (user?.id) {
        const { error } = await supabase
          .from('profiles')
          .update({ theme: nextTheme })
          .eq('id', user.id);

        if (error) {
          console.error('Gagal menyimpan preferensi tema ke profil:', error.message);
        }
      }
    },
    [user?.id]
  );

  const toggleTheme = useCallback(() => {
    return setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Hook untuk membaca dan mengubah tema Light/Dark FinTrack.
 */
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme harus digunakan di dalam <ThemeProvider>.');
  }
  return context;
}
