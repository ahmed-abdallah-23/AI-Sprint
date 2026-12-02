import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '../api/services';
import { setUnauthorizedHandler } from '../api/client';
import { clearSession, loadSession, saveSession, updateStoredUser } from '../api/storage';
import { store } from '../store';
import { resetAll } from '../store/actions';
import type { AuthUser, Session } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string, remember: boolean) => Promise<void>;
  register: (name: string, email: string, password: string, remember: boolean) => Promise<void>;
  logout: () => void;
  updateUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => loadSession());

  const logout = useCallback(() => {
    clearSession();
    store.dispatch(resetAll());
    setSession(null);
  }, []);

  const updateUser = useCallback((user: AuthUser) => {
    updateStoredUser(user);
    setSession((s) => (s ? { ...s, user } : s));
  }, []);

  // لو أي طلب رجع 401 (توكن منتهي) نخرّج المستخدم تلقائي
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async (email: string, password: string, remember: boolean) => {
    const result = await authApi.login(email, password);
    saveSession(result, remember);
    store.dispatch(resetAll());
    setSession(result);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string, remember: boolean) => {
    const result = await authApi.register(name, email, password);
    saveSession(result, remember);
    store.dispatch(resetAll());
    setSession(result);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isAuthenticated: session !== null,
      login,
      register,
      logout,
      updateUser,
    }),
    [session, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
