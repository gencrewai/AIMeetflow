import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { UserResponse } from '@meetflow/shared-types';
import { api, setAccessToken, setUnauthorizedHandler } from '../lib/api';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthState {
  user: UserResponse | null;
  status: AuthStatus;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUserAfterSignup: (user: UserResponse) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }): JSX.Element {
  const [state, setState] = useState<AuthState>({ user: null, status: 'loading' });

  // Mount-time silent refresh — if the refreshToken cookie is still valid we
  // get a fresh access token; otherwise we land on /login.
  // FIXME(S3): add /auth/me to hydrate user details after silent refresh.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const ok = await api.auth.refresh();
      if (cancelled) return;
      if (ok) {
        setState({ user: null, status: 'authenticated' });
      } else {
        setState({ user: null, status: 'unauthenticated' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Wire the api module's "logged out" callback so 401s drop us back to /login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAccessToken(null);
      setState({ user: null, status: 'unauthenticated' });
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      login: async (email, password) => {
        const result = await api.auth.login({ email, password });
        setAccessToken(result.tokens.access_token);
        setState({ user: result.user, status: 'authenticated' });
      },
      logout: async () => {
        try {
          await api.auth.logout();
        } catch {
          // best-effort — clear local state regardless of server outcome
        } finally {
          setAccessToken(null);
          setState({ user: null, status: 'unauthenticated' });
        }
      },
      setUserAfterSignup: (user) => {
        // Signup does NOT auto-login in S2 — the user is redirected to /login.
        // We stash the user object for the LoginPage to optionally pre-fill,
        // but status stays whatever it was (typically 'unauthenticated').
        setState((prev) => ({ ...prev, user }));
      },
    }),
    [state],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
