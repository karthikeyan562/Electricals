import { createContext, useContext, useState } from 'react';
import {
  getCurrentSessionUser,
  loginWorkshopAccount,
  logoutWorkshopAccount,
  registerWorkshopAccount,
} from '../services/workshopStore';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getCurrentSessionUser());

  const login = async (credentials) => {
    const loggedIn = await loginWorkshopAccount(credentials);
    setUser(loggedIn);
    return loggedIn;
  };

  const register = async (payload) => {
    const created = await registerWorkshopAccount(payload);
    setUser(created);
    return created;
  };

  const logout = () => {
    logoutWorkshopAccount();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading: false, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
