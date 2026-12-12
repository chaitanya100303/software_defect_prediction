import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export const DEFAULT_RISK_BANDS = [
  { name: 'Low', maxRisk: 0.3, color: 'emerald' },
  { name: 'Moderate', maxRisk: 0.6, color: 'amber' },
  { name: 'High', maxRisk: 1.01, color: 'rose' },
];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('defectlens_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const data = await authApi.me();
        if (active) setUser(data.user);
      } catch {
        localStorage.removeItem('defectlens_token');
        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [token]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    localStorage.setItem('defectlens_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    localStorage.setItem('defectlens_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('defectlens_token');
    setToken(null);
    setUser(null);
  };

  const updatePreferences = async (payload) => {
    const data = await authApi.updatePreferences(payload);
    setUser(data.user);
    return data.user;
  };

  const resolveRiskBand = (risk) => {
    const bands = [...(user?.riskBands?.length ? user.riskBands : DEFAULT_RISK_BANDS)].sort(
      (a, b) => a.maxRisk - b.maxRisk
    );
    for (const band of bands) {
      if (risk <= band.maxRisk) return band;
    }
    return bands[bands.length - 1];
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        updatePreferences,
        resolveRiskBand,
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
