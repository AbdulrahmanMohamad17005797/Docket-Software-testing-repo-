import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, session, setUnauthorizedHandler } from '../api/client';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => session.user());
  const [notice, setNotice] = useState('');

  const logout = useCallback(() => {
    session.clear();
    setUser(null);
  }, []);

  // The API rejected our token (expired or invalid): leave the app and say why.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      session.clear();
      setUser(null);
      setNotice('Your session expired. Please sign in again.');
    });
  }, []);

  const login = useCallback(async (credentials) => {
    const result = await api.login(credentials);
    session.save(result);
    setNotice('');
    setUser(result.user);
  }, []);

  const value = useMemo(() => ({ user, notice, login, logout }), [user, notice, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
