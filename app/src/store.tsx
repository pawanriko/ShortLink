/**
 * App-wide state: theme (persisted), signed-in user, link list, toasts,
 * and user preferences. Screens consume this; they never touch
 * AsyncStorage or the API client for shared state directly.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, type AuthUser, type CreateLinkInput, type UpdateLinkInput } from './api/client';
import { DATA_SOURCE } from './config';
import type { LinkItem } from './data/mock';
import { darkPalette, lightPalette, type Palette } from './theme';

const THEME_KEY = 'shortlink.theme';
const PREFS_KEY = 'shortlink.prefs';

// ---------------------------------------------------------------- theme ---
interface ThemeCtx {
  mode: 'light' | 'dark';
  colors: Palette;
  toggleTheme: () => void;
  setMode: (m: 'light' | 'dark') => void;
}
const ThemeContext = createContext<ThemeCtx>({
  mode: 'light',
  colors: lightPalette,
  toggleTheme: () => undefined,
  setMode: () => undefined,
});
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<'light' | 'dark'>('light');
  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((v) => {
      if (v === 'dark' || v === 'light') setModeState(v);
    }).catch(() => undefined);
  }, []);
  const setMode = useCallback((m: 'light' | 'dark') => {
    setModeState(m);
    AsyncStorage.setItem(THEME_KEY, m).catch(() => undefined);
  }, []);
  const toggleTheme = useCallback(() => {
    setModeState((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      AsyncStorage.setItem(THEME_KEY, next).catch(() => undefined);
      return next;
    });
  }, []);
  const value = useMemo<ThemeCtx>(
    () => ({ mode, colors: mode === 'dark' ? darkPalette : lightPalette, toggleTheme, setMode }),
    [mode, toggleTheme, setMode],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// -------------------------------------------------------------- toasts ---
export interface ToastItem {
  id: number;
  message: string;
}
interface ToastCtx {
  toasts: ToastItem[];
  pushToast: (message: string) => void;
  dismissToast: (id: number) => void;
}
const ToastContext = createContext<ToastCtx>({ toasts: [], pushToast: () => undefined, dismissToast: () => undefined });
export const useToast = () => useContext(ToastContext);

// ---------------------------------------------------------------- prefs ---
/** Only settings that actually change app behaviour live here. */
export interface Prefs {
  defaultExpiry: string;
}
const DEFAULT_PREFS: Prefs = {
  defaultExpiry: '30 days',
};

// ----------------------------------------------------------------- app ---
interface AppCtx extends ToastCtx {
  user: AuthUser | null;
  /** False until a saved API token has been checked on first load. */
  sessionReady: boolean;
  signIn: (user: AuthUser) => void;
  signOut: () => void;
  deleteAccount: () => Promise<void>;
  links: LinkItem[];
  linksLoading: boolean;
  refreshLinks: () => Promise<void>;
  createLink: (input: CreateLinkInput) => Promise<LinkItem>;
  updateLink: (code: string, input: UpdateLinkInput) => Promise<LinkItem>;
  deleteLink: (code: string) => Promise<void>;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
}
const AppContext = createContext<AppCtx | null>(null);
export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sessionReady, setSessionReady] = useState(DATA_SOURCE !== 'api');
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [linksLoading, setLinksLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const toastId = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY).then((v) => {
      if (v) {
        try {
          setPrefsState({ ...DEFAULT_PREFS, ...(JSON.parse(v) as Partial<Prefs>) });
        } catch {
          /* keep defaults */
        }
      }
    }).catch(() => undefined);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const pushToast = useCallback((message: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, message }]);
    setTimeout(() => dismissToast(id), 4000);
  }, [dismissToast]);

  const refreshLinks = useCallback(async () => {
    setLinksLoading(true);
    try {
      setLinks(await api.getLinks());
    } finally {
      setLinksLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    api.getLinks().then((l) => {
      if (!alive) return;
      setLinks(l);
      setLinksLoading(false);
    }).catch(() => {
      if (alive) setLinksLoading(false);
    });
    // API mode: a saved token should also restore the signed-in user, so a
    // page reload does not look like a signed-out session.
    if (DATA_SOURCE === 'api') {
      api.getCurrentUser().then((u) => {
        if (alive && u.email) setUser(u);
      }).catch(() => undefined).finally(() => {
        if (alive) setSessionReady(true);
      });
    }
    return () => {
      alive = false;
    };
  }, []);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...p };
      AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);

  const value = useMemo<AppCtx>(() => ({
    toasts,
    pushToast,
    dismissToast,
    user,
    sessionReady,
    // Signing in also pulls the account's links: in API mode the initial
    // mount fetch ran before a token existed, so without this the dashboard
    // would stay empty until a reload.
    signIn: (u: AuthUser) => {
      setUser(u);
      void refreshLinks();
    },
    signOut: () => {
      setUser(null);
      if (DATA_SOURCE === 'api') setLinks([]);
      void api.logout();
    },
    deleteAccount: async () => {
      await api.deleteAccount();
      setLinks([]);
      setUser(null);
    },
    links,
    linksLoading,
    refreshLinks,
    createLink: async (input) => {
      const link = await api.createLink(input);
      setLinks((prev) => [link, ...prev]);
      return link;
    },
    updateLink: async (code, input) => {
      const link = await api.updateLink(code, input);
      setLinks((prev) => prev.map((l) => (l.shortCode === code ? link : l)));
      return link;
    },
    deleteLink: async (code) => {
      await api.deleteLink(code);
      setLinks((prev) => prev.filter((l) => l.shortCode !== code));
    },
    prefs,
    setPrefs,
  }), [toasts, pushToast, dismissToast, user, sessionReady, links, linksLoading, refreshLinks, prefs, setPrefs]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// ------------------------------------------------------- reduced motion ---
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (mounted) setReduced(v);
    }).catch(() => undefined);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia) {
      queueMicrotask(() => {
        if (mounted && window.matchMedia('(prefers-reduced-motion: reduce)').matches) setReduced(true);
      });
    }
    return () => {
      mounted = false;
    };
  }, []);
  return reduced;
}
