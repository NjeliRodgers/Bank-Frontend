import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { User } from '../types/index.js';
import { api, UNAUTHORIZED_EVENT } from '../services/api.js';
import { WebAuthnService } from '../services/webauthn.js';

interface TwoFactorChallenge {
  userId: string;
  email: string;
  destinationMasked: string;
  purpose: 'two_factor' | 'email_verification';
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  sessionError: string | null;
  twoFactorChallenge: TwoFactorChallenge | null;
  login: (email: string, password: string) => Promise<{ success: boolean; require2FA?: boolean; requireEmailVerification?: boolean; error?: string }>;
  verify2FA: (code: string) => Promise<{ success: boolean; error?: string; challengeUpdated?: boolean }>;
  biometricLogin: (email: string) => Promise<{ success: boolean; require2FA?: boolean; requireEmailVerification?: boolean; error?: string }>;
  register: (payload: { name: string; email: string; password: string; phone: string; initialDepositCurrency?: string }) => Promise<{ success: boolean; requireEmailVerification?: boolean; error?: string }>;
  refreshUser: () => Promise<void>;
  logout: () => void;
  isManager: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<TwoFactorChallenge | null>(null);

  const startSession = (newUser: User) => {
    setToken('cookie');
    setUser(newUser);
    setSessionError(null);
    setTwoFactorChallenge(null);
  };

  const logout = useCallback(() => {
    void api.logout();
    setToken(null);
    setUser(null);
    setSessionError(null);
    setTwoFactorChallenge(null);
  }, []);

  // Restore the session after a page refresh
  useEffect(() => {
    let cancelled = false;
    (async () => {
      localStorage.removeItem('wmt_auth_token');
      const result = await api.getCurrentUser();
      if (cancelled) return;
      if (result.user) {
        setToken('cookie');
        setUser(result.user);
        setSessionError(null);
      } else if (result.status === 401) {
        setToken(null);
        setUser(null);
      } else {
        setSessionError(result.error ?? 'Could not verify your saved session.');
      }
      setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [logout]);

  // Any API call answered with 401 signs the user out
  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  const login: AuthContextType['login'] = async (email, password) => {
    const res = await api.login(email, password);
    if (res.error) return { success: false, error: res.error };
    if (res.requireEmailVerification && res.userId && res.email && res.destinationMasked) {
      setTwoFactorChallenge({
        userId: res.userId,
        email: res.email,
        destinationMasked: res.destinationMasked,
        purpose: 'email_verification',
      });
      return { success: true, requireEmailVerification: true };
    }
    if (res.require2FA) {
      setTwoFactorChallenge({ userId: res.userId, email: res.email, destinationMasked: res.destinationMasked, purpose: 'two_factor' });
      return { success: true, require2FA: true };
    }
    if (res.user) {
      startSession(res.user);
      return { success: true };
    }
    return { success: false, error: 'Unexpected server response' };
  };

  const verify2FA: AuthContextType['verify2FA'] = async (code) => {
    if (!twoFactorChallenge) return { success: false, error: 'Sign in again to get a new code' };
    const res = twoFactorChallenge.purpose === 'email_verification'
      ? await api.verifyEmailAddress(twoFactorChallenge.userId, code)
      : await api.verify2FA(twoFactorChallenge.userId, code);
    if (res.error) return { success: false, error: res.error };
    if (
      twoFactorChallenge.purpose === 'email_verification' &&
      res.require2FA &&
      typeof res.userId === 'string' &&
      typeof res.email === 'string' &&
      typeof res.destinationMasked === 'string'
    ) {
      setTwoFactorChallenge({
        userId: res.userId,
        email: res.email,
        destinationMasked: res.destinationMasked,
        purpose: 'two_factor',
      });
      return { success: true, challengeUpdated: true };
    }
    if (res.user) {
      startSession(res.user);
      return { success: true };
    }
    return { success: false, error: 'Verification failed' };
  };

  const biometricLogin: AuthContextType['biometricLogin'] = async (email) => {
    const res = await WebAuthnService.login(email);
    if (res.success && res.require2FA && res.userId && res.email && res.destinationMasked) {
      setTwoFactorChallenge({
        userId: res.userId,
        email: res.email,
        destinationMasked: res.destinationMasked,
        purpose: 'two_factor',
      });
      return { success: true, require2FA: true };
    }
    if (!res.success || !res.user) return { success: false, error: res.error || 'Biometric sign-in failed' };
    startSession(res.user);
    return { success: true };
  };

  const register: AuthContextType['register'] = async (payload) => {
    const res = await api.register(payload);
    if (res.error) return { success: false, error: res.error };
    if (res.requireEmailVerification && res.userId && res.email && res.destinationMasked) {
      setTwoFactorChallenge({
        userId: res.userId,
        email: res.email,
        destinationMasked: res.destinationMasked,
        purpose: 'email_verification',
      });
      return { success: true, requireEmailVerification: true };
    }
    if (res.user) {
      startSession(res.user);
      return { success: true };
    }
    return { success: false, error: 'Registration failed' };
  };

  const refreshUser = useCallback(async () => {
    const result = await api.getCurrentUser();
    if (result.user) {
      setToken('cookie');
      setUser(result.user);
      setSessionError(null);
    } else if (result.status === 401) {
      logout();
    } else {
      setSessionError(result.error ?? 'Could not verify your saved session.');
    }
  }, [logout]);

  const isManager = user?.role === 'manager' || user?.role === 'admin' || user?.role === 'compliance' || user?.role === 'super_admin';

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, sessionError, twoFactorChallenge, login, verify2FA, biometricLogin, register, refreshUser, logout, isManager }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
