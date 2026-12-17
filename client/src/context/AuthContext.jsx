import { useCallback, useEffect, useMemo, useState } from 'react';
import { ADVISOR_STORAGE_KEY, TOKEN_STORAGE_KEY } from '../services/api';
import {
  fetchCurrentAdvisor,
  loginAdvisor,
  logoutAdvisor,
  registerAdvisor,
} from '../services/authService';
import { AuthContext } from './useAuth';

function readStoredAdvisor() {
  try {
    const raw = localStorage.getItem(ADVISOR_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [advisor, setAdvisor] = useState(() => readStoredAdvisor());
  const [initializing, setInitializing] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const persistSession = useCallback((nextToken, nextAdvisor) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    localStorage.setItem(ADVISOR_STORAGE_KEY, JSON.stringify(nextAdvisor));
    setToken(nextToken);
    setAdvisor(nextAdvisor);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(ADVISOR_STORAGE_KEY);
    setToken(null);
    setAdvisor(null);
  }, []);

  useEffect(() => {
    let active = true;

    async function verifyStoredToken() {
      if (!token) {
        if (active) setInitializing(false);
        return;
      }

      try {
        const data = await fetchCurrentAdvisor();
        if (active && data?.advisor) {
          localStorage.setItem(ADVISOR_STORAGE_KEY, JSON.stringify(data.advisor));
          setAdvisor(data.advisor);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    }

    verifyStoredToken();

    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);

    return () => {
      active = false;
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, [clearSession, token]);

  const login = useCallback(
    async (credentials) => {
      const data = await loginAdvisor(credentials);
      persistSession(data.token, data.advisor);
      return data.advisor;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload) => {
      const data = await registerAdvisor(payload);
      persistSession(data.token, data.advisor);
      return data.advisor;
    },
    [persistSession]
  );

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(TOKEN_STORAGE_KEY)) {
        await logoutAdvisor();
      }
    } catch {
      // Ignore network/401 errors during logout; local session still clears.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      token,
      advisor,
      initializing,
      isAuthenticated: Boolean(token && advisor),
      login,
      register,
      logout,
    }),
    [token, advisor, initializing, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
