/**
 * Auth Context for TravelMate Mobile
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authService, User, LoginRequest, RegisterRequest } from '../services/authService';
import { socialAuthService, SocialAuthResponse } from '../services/socialAuthService';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (request: LoginRequest) => Promise<void>;
  register: (request: RegisterRequest) => Promise<void>;
  loginWithGoogle: (idToken?: string, accessToken?: string) => Promise<void>;
  loginWithApple: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const isAuth = await authService.isAuthenticated();
      if (isAuth) {
        // 앱 실행 시 백엔드 콜드스타트로 스플래시 화면이 1~2분간 멈추는 것을 방지 (최대 6초 대기)
        const currentUser = await Promise.race([
          authService.getCurrentUser(),
          new Promise<null>(resolve => setTimeout(() => resolve(null), 6000)),
        ]);
        if (currentUser) {
          setUser(currentUser);
        }
      }
    } catch (error) {
      console.log('Auth check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (request: LoginRequest) => {
    const response = await authService.login(request);
    setUser(response.user);
  };

  const register = async (request: RegisterRequest) => {
    const response = await authService.register(request);
    setUser(response.user);
  };

  const loginWithGoogle = async (idToken?: string, accessToken?: string) => {
    let response: SocialAuthResponse;
    if (accessToken) {
      response = await socialAuthService.handleGoogleAccessToken(accessToken);
    } else if (idToken) {
      response = await socialAuthService.authenticateWithGoogle(idToken);
    } else {
      throw new Error('Google 인증 토큰이 없습니다.');
    }
    setUser(response.user);
  };

  const loginWithApple = async () => {
    const response = await socialAuthService.signInWithApple();
    setUser(response.user);
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
    } catch (error) {
      console.log('Failed to refresh user:', error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        loginWithGoogle,
        loginWithApple,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
