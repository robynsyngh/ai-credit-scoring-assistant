import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authApi } from '../lib/endpoints';
import * as auth from '../lib/auth';
import { toErrorMessage } from '../lib/api';

interface AuthState {
  userId: string | null;
  isAuthenticated: boolean;
  login: (userId: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(auth.getUserId());

  useEffect(() => {
    const handler = () => setUserId(auth.getUserId());
    window.addEventListener(auth.AUTH_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(auth.AUTH_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);

  const login = useCallback(async (nextUserId: string, password: string) => {
    const session = await authApi.login({ userId: nextUserId, password });
    auth.loginSession(session.token, session.userId);
    setUserId(session.userId);
  }, []);

  const logout = useCallback(() => {
    auth.logout();
    setUserId(null);
  }, []);

  const value = useMemo<AuthState>(() => {
    // Session lives in localStorage (updated synchronously on login). Do not
    // rely on React state alone — navigate() after login can run before
    // setUserId re-renders, which previously bounced users back to /login.
    const sessionUserId = userId ?? auth.getUserId();
    return {
      userId: sessionUserId,
      isAuthenticated: Boolean(auth.getToken() && sessionUserId),
      login,
      logout,
    };
  }, [userId, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export { toErrorMessage as authErrorMessage };
