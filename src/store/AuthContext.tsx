import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  AuthTokens,
  saveTokens,
  getTokens,
  clearTokens,
} from '@utils/tokenStorage';

interface AuthContextType {
  /** Current tokens held in memory (null = not authenticated). */
  tokens: AuthTokens | null;
  /** True while we are restoring tokens from storage on app start. */
  isLoading: boolean;
  /** True when a user is authenticated. */
  isAuthenticated: boolean;
  /** Persist tokens and update in-memory state after a successful login / register. */
  login: (tokens: AuthTokens) => Promise<void>;
  /** Clear tokens from storage and memory. */
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore tokens from persistent storage on app launch
  useEffect(() => {
    const restoreTokens = async () => {
      try {
        const storedTokens = await getTokens();
        if (storedTokens) {
          setTokens(storedTokens);
        }
      } catch (error) {
        console.error('Failed to restore tokens:', error);
      } finally {
        setIsLoading(false);
      }
    };

    restoreTokens();
  }, []);

  const login = useCallback(async (newTokens: AuthTokens) => {
    await saveTokens(newTokens);
    setTokens(newTokens);
  }, []);

  const logout = useCallback(async () => {
    await clearTokens();
    setTokens(null);
  }, []);

  const value: AuthContextType = {
    tokens,
    isLoading,
    isAuthenticated: tokens !== null,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * Hook to access the auth context from any component.
 */
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
