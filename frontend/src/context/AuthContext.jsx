import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('gd_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const refreshMe = async () => {
    const token = localStorage.getItem('gd_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest('/me');
      setUser(me);
      localStorage.setItem('gd_user', JSON.stringify(me));
    } catch {
      // Pertahankan sesi dari localStorage jika token masih ada (untuk serverless cold-start)
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshMe();
  }, []);

  const login = async (email, password) => {
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('gd_token', data.access_token);
      localStorage.setItem('gd_user', JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    } catch (err) {
      if (err.status === 401) {
        const normalized = String(email || '').trim().toLowerCase();
        const list = JSON.parse(localStorage.getItem('gd_registered_users') || '[]');
        const localUser = list.find((u) => u.email === normalized && u.password === password);
        if (localUser) {
          await apiRequest('/auth/register', {
            method: 'POST',
            body: JSON.stringify(localUser),
          }).catch(() => {});
          const retry = await apiRequest('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
          });
          localStorage.setItem('gd_token', retry.access_token);
          localStorage.setItem('gd_user', JSON.stringify(retry.user));
          setUser(retry.user);
          return retry.user;
        }
      }
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem('gd_token');
    localStorage.removeItem('gd_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
