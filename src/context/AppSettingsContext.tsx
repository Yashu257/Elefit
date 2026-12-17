import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authAdapter } from '../services';
import {
  UNAUTHENTICATED_SESSION,
  type SignInCredentials,
} from '../services/firebase/authService';
import type { AuthSession, DisplayUnit } from '../types/challenge';

interface AppSettingsContextValue {
  displayUnit: DisplayUnit;
  setDisplayUnit: (unit: DisplayUnit) => void;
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

  const value = useMemo<AppSettingsContextValue>(
    () => ({
      displayUnit,
      setDisplayUnit,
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
    [displayUnit, session],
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
