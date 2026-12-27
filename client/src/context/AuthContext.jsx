import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { TOKEN_KEY } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setAccounts([]);
      setUnreadCount(0);
      setLoading(false);
      return null;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setAccounts(data.accounts || []);
      setUnreadCount(data.unreadNotifications || 0);
      return data;
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
      setAccounts([]);
      setUnreadCount(0);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
    const handleUnauth = () => {
      setUser(null);
      setAccounts([]);
      setUnreadCount(0);
    };
    window.addEventListener('finova:unauthorized', handleUnauth);
    return () => window.removeEventListener('finova:unauthorized', handleUnauth);
  }, [refreshMe]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    setAccounts(data.accounts || []);
    await refreshMe();
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    setAccounts(data.accounts || []);
    setUnreadCount(1);
    return data;
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setAccounts([]);
    setUnreadCount(0);
  };

  const primaryAccount = accounts.find((a) => a.isPrimary) || accounts[0] || null;
  const totalBalance = accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        accounts,
        setAccounts,
        primaryAccount,
        totalBalance,
        unreadCount,
        setUnreadCount,
        loading,
        login,
        register,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
