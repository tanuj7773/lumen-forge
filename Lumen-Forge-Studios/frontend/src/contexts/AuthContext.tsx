import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User, AuthResponse, WorkspaceItem } from '../types';
import apiClient from '../api/client';
import { getMe, login as apiLogin, registerUser as apiRegister, loginWithGoogle as apiLoginGoogle, getMyRoleProfile } from '../api/endpoints';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isClient: boolean;
  roles: string[];
  hasRole: (role: string) => boolean;
  workspaces: WorkspaceItem[];
  activeWorkspace: WorkspaceItem | null;
  switchWorkspace: (workspace: WorkspaceItem) => void;
  saveAuth: (authRes: AuthResponse) => void;
  login: (email: string, pass: string) => Promise<User>;
  register: (data: { name: string; email: string; password: string; phone?: string }) => Promise<User>;
  loginGoogle: (credential: string) => Promise<User>;
  loginGuest: () => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  fetchWorkspaces: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem('lf_user') || localStorage.getItem('lumen_user');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('lf_token') || localStorage.getItem('lumen_token') || localStorage.getItem('pulsecast_token') || null;
  });

  const [loading, setLoading] = useState(true);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceItem | null>(() => {
    const stored = localStorage.getItem('lf_active_workspace');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return null;
      }
    }
    return null;
  });

  const roles = user?.roles || (user ? [user.role] : []);
  const hasRole = (targetRole: string) => {
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    return roles.includes(targetRole);
  };

  const fetchWorkspaces = useCallback(async () => {
    const t = localStorage.getItem('lf_token') || localStorage.getItem('lumen_token');
    if (!t) {
      setWorkspaces([]);
      setActiveWorkspace(null);
      return;
    }
    try {
      const profile = await getMyRoleProfile();
      setWorkspaces(profile.workspaces || []);
      if (profile.workspaces && profile.workspaces.length > 0) {
        setActiveWorkspace((prev) => {
          if (prev && profile.workspaces.some((w) => w.id === prev.id)) {
            return prev;
          }
          const defaultWs = profile.workspaces[0];
          localStorage.setItem('lf_active_workspace', JSON.stringify(defaultWs));
          return defaultWs;
        });
      }
    } catch {
      // Non-blocking workspace load
    }
  }, []);

  const switchWorkspace = (workspace: WorkspaceItem) => {
    setActiveWorkspace(workspace);
    localStorage.setItem('lf_active_workspace', JSON.stringify(workspace));
  };

  const saveAuth = (authRes: AuthResponse) => {
    const t = authRes.access_token;
    const u = authRes.user;
    localStorage.setItem('lf_token', t);
    localStorage.setItem('lumen_token', t);
    localStorage.setItem('pulsecast_token', t);
    localStorage.setItem('lf_user', JSON.stringify(u));
    localStorage.setItem('lumen_user', JSON.stringify(u));
    setToken(t);
    setUser(u);
  };

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === 'lf_token' ||
        e.key === 'lumen_token' ||
        e.key === 'lf_user' ||
        e.key === 'lumen_user'
      ) {
        const storedToken = localStorage.getItem('lf_token') || localStorage.getItem('lumen_token');
        const storedUser = localStorage.getItem('lf_user') || localStorage.getItem('lumen_user');
        setToken(storedToken);
        if (storedUser) {
          try {
            setUser(JSON.parse(storedUser));
          } catch {
            setUser(null);
          }
        } else {
          setUser(null);
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('lf_token');
    localStorage.removeItem('lumen_token');
    localStorage.removeItem('pulsecast_token');
    localStorage.removeItem('lf_user');
    localStorage.removeItem('lumen_user');
    localStorage.removeItem('lumen_ai_messages');
    localStorage.removeItem('lumen_ai_conv_id');
    localStorage.removeItem('lf_active_workspace');

    // Clean up any user-scoped chat sessions on logout
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith('lumen_ai_')) {
        localStorage.removeItem(key);
      }
    }

    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const t = localStorage.getItem('lf_token') || localStorage.getItem('lumen_token');
    if (!t) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await getMe();
      setUser(me);
      localStorage.setItem('lf_user', JSON.stringify(me));
      localStorage.setItem('lumen_user', JSON.stringify(me));
      fetchWorkspaces();
    } catch {
      logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, pass: string): Promise<User> => {
    const res = await apiLogin(email, pass);
    saveAuth(res);
    return res.user;
  };

  const register = async (data: { name: string; email: string; password: string; phone?: string }): Promise<User> => {
    const res = await apiRegister(data);
    saveAuth(res);
    return res.user;
  };

  const loginGoogle = async (credential: string): Promise<User> => {
    const res = await apiLoginGoogle(credential);
    saveAuth(res);
    return res.user;
  };

  const loginGuest = async (): Promise<User> => {
    throw new Error('Guest login has been removed.');
  };

  const isAdmin = !!user && (user.role === 'admin' || user.role === 'super_admin');
  const isClient = !!user && (user.role === 'client' || user.role === 'editor');

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!user && !!token,
        isAdmin,
        isClient,
        roles,
        hasRole,
        workspaces,
        activeWorkspace,
        switchWorkspace,
        saveAuth,
        login,
        register,
        loginGoogle,
        loginGuest,
        logout,
        refreshUser,
        fetchWorkspaces,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
