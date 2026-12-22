/**
 * Social Authentication Service for TravelMate Mobile
 * Supports Google OAuth and Apple Sign In
 */

import * as AuthSession from 'expo-auth-session';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { apiClient } from './apiClient';

// Google OAuth Config (Expo public environment variables)
const GOOGLE_CLIENT_ID_IOS = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '').trim();
const GOOGLE_CLIENT_ID_ANDROID = (process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '').trim();
const GOOGLE_CLIENT_ID_WEB = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '').trim();

const PLACEHOLDER_PREFIXES = ['YOUR_', 'REPLACE_', 'CHANGE_ME', 'PLACEHOLDER'];

function isValidOAuthClientId(clientId: string | undefined): boolean {
  if (!clientId) return false;
  const trimmed = clientId.trim();
  if (!trimmed) return false;

  const upper = trimmed.toUpperCase();
  return !PLACEHOLDER_PREFIXES.some(
    prefix => upper.startsWith(prefix) || upper.includes('YOUR_GOOGLE')
  );
}

export type SocialAuthProvider = 'google' | 'apple';

/**
 * Convert OAuth / network / server errors into user-friendly Korean messages
 */
export function getAuthErrorMessage(error: unknown, provider: SocialAuthProvider): string {
  const providerLabel = provider === 'google' ? 'Google' : 'Apple';

  if (!error) {
    return `${providerLabel} 로그인 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.`;
  }

  const errObj = error as {
    code?: string;
    type?: string;
    message?: string;
    response?: {
      status?: number;
      data?: {
        message?: string;
        error?: string;
      };
    };
  };

  const code = (errObj.code ?? '').toString();
  const type = (errObj.type ?? '').toString().toLowerCase();
  const rawMessage = (errObj.message ?? '').toString();
  const lowerMessage = rawMessage.toLowerCase();

  // 1. User cancellation
  if (
    code === 'ERR_CANCELED' ||
    code === 'ERR_REQUEST_CANCELED' ||
    type === 'cancel' ||
    type === 'dismiss' ||
    lowerMessage.includes('cancel') ||
    lowerMessage.includes('dismiss')
  ) {
    return `${providerLabel} 로그인이 취소되었습니다.`;
  }

  // 2. Network / timeout errors
  if (
    code === 'ERR_NETWORK' ||
    code === 'ECONNABORTED' ||
    code === 'ETIMEDOUT' ||
    lowerMessage.includes('network error') ||
    lowerMessage.includes('network request failed') ||
    lowerMessage.includes('timeout') ||
    lowerMessage.includes('econnrefused')
  ) {
    return '네트워크 연결을 확인한 후 다시 시도해주세요.';
  }

  // 3. HTTP response errors from backend
  const status = errObj.response?.status;
  const serverMessage = errObj.response?.data?.message || errObj.response?.data?.error;

  if (typeof status === 'number') {
    if (status === 400) {
      return serverMessage && /[가-힣]/.test(serverMessage)
        ? serverMessage
        : `${providerLabel} 인증 정보가 올바르지 않습니다. 다시 시도해주세요.`;
    }
    if (status === 401 || status === 403) {
      return `${providerLabel} 인증이 만료되었거나 권한이 없습니다. 다시 시도해주세요.`;
    }
    if (status === 404 || status === 501 || status === 503) {
      return `${providerLabel} 로그인 서비스를 현재 이용할 수 없습니다. 이메일로 계속 이용해주세요.`;
    }
    if (status === 429) {
      return '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.';
    }
    if (status >= 500) {
      return '서버에 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';
    }
  }

  // 4. Preserve clear Korean error messages thrown internally
  if (rawMessage && /[가-힣]/.test(rawMessage)) {
    return rawMessage;
  }

  return `${providerLabel} 로그인 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.`;
}

export interface SocialAuthResponse {
  accessToken: string;
  refreshToken: string;
  token?: string;
  user: {
    id: number;
    email: string;
    nickname: string;
    profileImageUrl?: string;
    bio?: string;
    role: string;
    totalPoints: number;
    totalNftsCollected: number;
    createdAt: string;
  };
  isNewUser: boolean;
}

export interface GoogleUserInfo {
  id: string;
  email: string;
  name: string;
  picture?: string;
  given_name?: string;
  family_name?: string;
}

class SocialAuthService {
  /**
   * Check whether Google OAuth is configured with valid (non-placeholder) client IDs
   */
  isGoogleAuthConfigured(): boolean {
    const platformClientId = Platform.select({
      ios: GOOGLE_CLIENT_ID_IOS,
      android: GOOGLE_CLIENT_ID_ANDROID,
      default: GOOGLE_CLIENT_ID_WEB,
    });

    return isValidOAuthClientId(platformClientId) || isValidOAuthClientId(GOOGLE_CLIENT_ID_WEB);
  }

  /**
   * Convert OAuth / network / server errors into user-friendly Korean messages
   */
  getAuthErrorMessage(error: unknown, provider: SocialAuthProvider): string {
    return getAuthErrorMessage(error, provider);
  }

  /**
   * Get Google OAuth discovery document
   */
  getGoogleDiscovery() {
    return AuthSession.useAutoDiscovery('https://accounts.google.com');
  }

  /**
   * Get Google auth request config (uses empty string fallback so expo-auth-session does not throw on mount)
   */
  getGoogleAuthConfig() {
    const webClientId = isValidOAuthClientId(GOOGLE_CLIENT_ID_WEB) ? GOOGLE_CLIENT_ID_WEB : '';
    const iosClientId = isValidOAuthClientId(GOOGLE_CLIENT_ID_IOS)
      ? GOOGLE_CLIENT_ID_IOS
      : webClientId;
    const androidClientId = isValidOAuthClientId(GOOGLE_CLIENT_ID_ANDROID)
      ? GOOGLE_CLIENT_ID_ANDROID
      : webClientId;

    return {
      iosClientId,
      androidClientId,
      webClientId,
      scopes: ['openid', 'profile', 'email'],
    };
  }

  /**
   * Send Google OAuth token to backend for authentication
   */
  async authenticateWithGoogle(idToken: string): Promise<SocialAuthResponse> {
    const response = await apiClient.post<SocialAuthResponse>('/auth/oauth/google', {
      idToken,
      provider: 'google',
    });
    const accessToken = response.accessToken || response.token || '';
    const refreshToken = response.refreshToken || '';
    if (accessToken) {
      await apiClient.setTokens(accessToken, refreshToken);
    }
    return {
      ...response,
      accessToken,
      refreshToken,
    };
  }

  /**
   * Fetch Google user info using access token
   */
  async getGoogleUserInfo(accessToken: string): Promise<GoogleUserInfo> {
    const response = await fetch('https://www.googleapis.com/userinfo/v2/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) {
      throw new Error('Google 계정 정보를 가져오지 못했습니다. 다시 시도해주세요.');
    }
    return response.json();
  }

  /**
   * Handle Google sign-in with access token (fallback if no idToken)
   */
  async handleGoogleAccessToken(accessToken: string): Promise<SocialAuthResponse> {
    const userInfo = await this.getGoogleUserInfo(accessToken);
    const response = await apiClient.post<SocialAuthResponse>('/auth/oauth/google', {
      accessToken,
      email: userInfo.email,
      name: userInfo.name,
      profileImageUrl: userInfo.picture,
      provider: 'google',
    });
    const resolvedAccessToken = response.accessToken || response.token || '';
    const refreshToken = response.refreshToken || '';
    if (resolvedAccessToken) {
      await apiClient.setTokens(resolvedAccessToken, refreshToken);
    }
    return {
      ...response,
      accessToken: resolvedAccessToken,
      refreshToken,
    };
  }

  /**
   * Apple Sign In
   */
  async signInWithApple(): Promise<SocialAuthResponse> {
    const nonce = await this.generateNonce();
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      nonce,
    );

    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      ],
      nonce: hashedNonce,
    });

    if (!credential.identityToken) {
      throw new Error('Apple 인증 토큰을 받지 못했습니다. 다시 시도해주세요.');
    }

    const response = await apiClient.post<SocialAuthResponse>('/auth/oauth/apple', {
      identityToken: credential.identityToken,
      authorizationCode: credential.authorizationCode,
      fullName: credential.fullName
        ? `${credential.fullName.givenName || ''} ${credential.fullName.familyName || ''}`.trim()
        : undefined,
      email: credential.email,
      nonce,
      provider: 'apple',
    });

    const accessToken = response.accessToken || response.token || '';
    const refreshToken = response.refreshToken || '';
    if (accessToken) {
      await apiClient.setTokens(accessToken, refreshToken);
    }
    return {
      ...response,
      accessToken,
      refreshToken,
    };
  }

  /**
   * Check if Apple Sign In is available
   */
  async isAppleSignInAvailable(): Promise<boolean> {
    if (Platform.OS !== 'ios') return false;
    return AppleAuthentication.isAvailableAsync();
  }

  /**
   * Generate random nonce for Apple Sign In
   */
  private async generateNonce(length: number = 32): Promise<string> {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const randomBytes = await Crypto.getRandomBytesAsync(length);
    return Array.from(randomBytes)
      .map(byte => chars[byte % chars.length])
      .join('');
  }
}

export const socialAuthService = new SocialAuthService();
export default socialAuthService;
