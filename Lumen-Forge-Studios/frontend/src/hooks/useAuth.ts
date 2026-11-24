import { useState, useEffect, useCallback } from 'react';
import { login as apiLogin, getMe } from '../api/endpoints';
import type { User } from '../types';

export function useAuth() {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem('lf_user');
      return stored ? JSON.parse(stored) : null;
    } catch { return null; }
  });
  const [loading, setLoading] = useState(false);

  const signIn = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      const res = await apiLogin(email, password);
      localStorage.setItem('lf_token', res.access_token);
      localStorage.setItem('lf_user', JSON.stringify(res.user));
      setUser(res.user);
      return res.user;
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem('lf_token');
    localStorage.removeItem('lf_user');
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const u = await getMe();
      localStorage.setItem('lf_user', JSON.stringify(u));
      setUser(u);
    } catch {
      signOut();
    }
  }, [signOut]);

  const isAuthenticated = !!user && !!localStorage.getItem('lf_token');

  return { user, loading, isAuthenticated, signIn, signOut, refreshUser };
}
