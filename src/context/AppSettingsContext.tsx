import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authAdapter } from '../services';
import {
  UNAUTHENTICATED_SESSION,
  type SignInCredentials,
} from '../services/firebase/authService';
import type { StoreRegion } from '../data/elefitProducts';
import type { AuthSession, DisplayUnit } from '../types/challenge';

const REGION_STORAGE_KEY = 'elefit_store_region_v1';

function readInitialRegion(): StoreRegion {
  try {
    const saved = window.localStorage.getItem(REGION_STORAGE_KEY);
    if (saved === 'india' || saved === 'international') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'india';
}

interface AppSettingsContextValue {
  displayUnit: DisplayUnit;
  setDisplayUnit: (unit: DisplayUnit) => void;
  storeRegion: StoreRegion;
  setStoreRegion: (region: StoreRegion) => void;
  session: AuthSession;
  canAccessAdmin: boolean;
  isFirebaseAuthConfigured: boolean;
  signIn: (credentials: SignInCredentials) => Promise<AuthSession>;
  sendPasswordReset: (identifier: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const [displayUnit, setDisplayUnit] = useState<DisplayUnit>('kg');
  const [storeRegion, setStoreRegionState] = useState<StoreRegion>(() => readInitialRegion());
  const [session, setSession] = useState<AuthSession>({
    ...UNAUTHENTICATED_SESSION,
    isAuthLoading: authAdapter.isConfigured(),
  });

  useEffect(() => {
    const unsubscribe = authAdapter.subscribe((nextSession) => {
      setSession(nextSession);
    });
    return unsubscribe;
  }, []);

  const setStoreRegion = (region: StoreRegion) => {
    setStoreRegionState(region);
    try {
      window.localStorage.setItem(REGION_STORAGE_KEY, region);
    } catch {
      // Ignore storage errors
    }
  };

  const value = useMemo<AppSettingsContextValue>(
    () => ({
      displayUnit,
      setDisplayUnit,
      storeRegion,
      setStoreRegion,
      session,
      canAccessAdmin: authAdapter.canAccessAdmin(session),
      isFirebaseAuthConfigured: authAdapter.isConfigured(),
      signIn: async (credentials: SignInCredentials) => {
        const nextSession = await authAdapter.signIn(credentials);
        setSession(nextSession);
        return nextSession;
      },
      sendPasswordReset: (identifier: string) => authAdapter.sendPasswordReset(identifier),
      signOut: async () => {
        await authAdapter.signOut();
        setSession(UNAUTHENTICATED_SESSION);
      },
    }),
    [displayUnit, storeRegion, session],
  );

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings(): AppSettingsContextValue {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error('useAppSettings must be used inside AppSettingsProvider');
  }
  return ctx;
}
