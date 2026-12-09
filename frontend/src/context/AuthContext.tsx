import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import api from '../services/api';

export interface User {
  _id: string;
  name: string;
  email: string;
  timezone?: string;
}

interface AuthContextType {
  user: User | null;
  workspaceId: string | null;
  token: string | null;
  login: (token: string, user: User, workspaceId: string) => void;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    const w = localStorage.getItem('workspaceId');
    if (!t || !u) {
      setLoading(false);
      return;
    }
    try {
      setUser(JSON.parse(u));
    } catch {
      localStorage.clear();
      setLoading(false);
      return;
    }
    setToken(t);
    setWorkspaceId(w);
    // Validate the stored token and refresh workspace from the server
    api
      .get('/auth/me')
      .then((res) => {
        if (res.data.workspaceId) {
          setWorkspaceId(res.data.workspaceId);
          localStorage.setItem('workspaceId', res.data.workspaceId);
        }
        if (res.data.user) setUser(res.data.user);
      })
      .catch(() => {
        localStorage.clear();
        setToken(null);
        setUser(null);
        setWorkspaceId(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = (t: string, u: User, w: string) => {
    localStorage.setItem('token', t);
    localStorage.setItem('user', JSON.stringify(u));
    localStorage.setItem('workspaceId', w);
    setToken(t);
    setUser(u);
    setWorkspaceId(w);
  };

  const logout = () => {
    localStorage.clear();
    setToken(null);
    setUser(null);
    setWorkspaceId(null);
  };

  return (
    <AuthContext.Provider value={{ user, workspaceId, token, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
