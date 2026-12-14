import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch, setUnauthorizedHandler, tokenStore } from '../api/client';
import type { AuthResponse } from '../api/types';

interface AuthState {
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

/** Keeps the access token in localStorage and exposes login/signup/logout. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState(() => tokenStore.get());

  const logout = useCallback(() => {
    tokenStore.clear();
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  const authenticate = useCallback(
    async (path: string, email: string, password: string) => {
      const result = await apiFetch<AuthResponse>(path, {
        method: 'POST',
        body: { email, password },
        auth: false,
      });
      tokenStore.set(result.accessToken);
      queryClient.clear();
      setToken(result.accessToken);
    },
    [queryClient],
  );

  const value = useMemo<AuthState>(
    () => ({
      isAuthenticated: Boolean(token),
      login: (email, password) => authenticate('/auth/login', email, password),
      signup: (email, password) =>
        authenticate('/auth/signup', email, password),
      logout,
    }),
    [token, authenticate, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
