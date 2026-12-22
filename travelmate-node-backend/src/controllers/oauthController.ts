import { Response } from 'express';
import crypto from 'crypto';
import axios from 'axios';
import jwt, { JwtHeader, JwtPayload } from 'jsonwebtoken';
import { query } from '../config/db';
import { generateToken, AuthRequest } from '../middleware/auth';

type SupportedProvider = 'google' | 'apple' | 'kakao' | 'naver';

interface OAuthUserInfo {
  id: string;
  email: string;
  nickname?: string;
  name?: string;
  profileImageUrl?: string;
}

class OAuthError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'OAuthError';
  }
}

const SUPPORTED_PROVIDERS: SupportedProvider[] = ['google', 'apple', 'kakao', 'naver'];

function normalizeProvider(raw: unknown, fallback?: SupportedProvider): SupportedProvider {
  const value = (typeof raw === 'string' ? raw : fallback || '').trim().toLowerCase();
  if (SUPPORTED_PROVIDERS.includes(value as SupportedProvider)) {
    return value as SupportedProvider;
  }
  throw new OAuthError(400, `지원하지 않는 소셜 로그인 제공자입니다: ${raw || '(비어 있음)'}`);
}

/**
 * Shared OAuth login handler supporting:
 * - Web: POST /oauth-login, /oauth/login, /oauth/code-login (google, kakao, naver)
 * - Mobile: POST /oauth/google (idToken or accessToken), POST /oauth/apple (identityToken)
 */
const processOAuthLogin = async (
  req: AuthRequest,
  res: Response,
  defaultProvider?: SupportedProvider
) => {
  try {
    const provider = normalizeProvider(req.body?.provider, defaultProvider);
    const {
      code,
      accessToken,
      idToken,
      identityToken,
      redirectUri,
      state,
      nonce,
      email: clientEmail,
      fullName,
      name: clientName,
      profileImageUrl: clientProfileImageUrl,
    } = req.body ?? {};

    let userInfo: OAuthUserInfo;

    if (provider === 'apple') {
      if (!identityToken || typeof identityToken !== 'string') {
        throw new OAuthError(400, 'Apple 인증 토큰(identityToken)이 필요합니다.');
      }
      userInfo = await verifyAppleIdentityToken(identityToken, {
        nonce: typeof nonce === 'string' ? nonce : undefined,
        email: typeof clientEmail === 'string' ? clientEmail : undefined,
        fullName: typeof fullName === 'string' ? fullName : undefined,
      });
    } else if (provider === 'google') {
      if (idToken && typeof idToken === 'string') {
        userInfo = await verifyGoogleIdToken(idToken);
      } else if (accessToken && typeof accessToken === 'string') {
        userInfo = await getGoogleUserInfoFromAccessToken(accessToken);
      } else {
        throw new OAuthError(400, 'Google 인증 토큰(idToken 또는 accessToken)이 필요합니다.');
      }

      if (!userInfo.name && typeof clientName === 'string') {
        userInfo.name = clientName;
      }
      if (!userInfo.profileImageUrl && typeof clientProfileImageUrl === 'string') {
        userInfo.profileImageUrl = clientProfileImageUrl;
      }
    } else {
      // kakao or naver
      let token = typeof accessToken === 'string' ? accessToken : '';

      if (code && typeof code === 'string') {
        token = await exchangeCodeForToken(
          provider,
          code,
          typeof redirectUri === 'string' ? redirectUri : '',
          typeof state === 'string' ? state : undefined
        );
      }

      if (!token) {
        throw new OAuthError(400, `${provider} 인증 토큰(accessToken 또는 code)이 필요합니다.`);
      }

      userInfo = await getProviderUserInfo(provider, token);
    }

    const providerUpper = provider.toUpperCase();

    // Find existing user by (provider, provider_id) first, then fallback to email
    let userResult = await query(
      'SELECT * FROM users WHERE (provider = $1 AND provider_id = $2) OR ($3 <> \'\' AND email = $3) LIMIT 1',
      [providerUpper, userInfo.id, userInfo.email || '']
    );
    let user = userResult.rows[0];
    let isNewUser = false;

    if (!user) {
      if (!userInfo.email) {
        throw new OAuthError(
          400,
          '소셜 계정에서 이메일 정보를 확인할 수 없습니다. 이메일 제공 동의 후 다시 시도해주세요.'
        );
      }

      isNewUser = true;
      const defaultNickname = (
        userInfo.nickname ||
        userInfo.name ||
        userInfo.email.split('@')[0] ||
        'traveler'
      ).slice(0, 20);

      const newUser = await query(
        `INSERT INTO users (email, password, nickname, role, provider, provider_id, full_name, profile_image_url, is_active, is_location_enabled, is_matching_enabled, is_email_verified, phone_verified, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, false, false, true, false, NOW(), NOW())
         RETURNING id, email, nickname, role, full_name, profile_image_url, bio, total_nfts_collected, created_at`,
        [
          userInfo.email,
          'OAUTH_USER',
          defaultNickname,
          'USER',
          providerUpper,
          userInfo.id,
          userInfo.name || defaultNickname,
          userInfo.profileImageUrl || null,
        ]
      );
      user = newUser.rows[0];
    } else {
      await query('UPDATE users SET last_activity_at = NOW() WHERE id = $1', [user.id]);
    }

    // Generate JWT
    const jwtToken = generateToken({ id: user.id, email: user.email, role: user.role });

    // Return response compatible with legacy Node clients, Web, and Mobile
    res.json({
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        fullName: user.full_name ?? undefined,
        profileImageUrl: user.profile_image_url ?? undefined,
        bio: user.bio ?? undefined,
        role: user.role,
        totalPoints: user.total_points ?? 0,
        totalNftsCollected: user.total_nfts_collected ?? 0,
        isEmailVerified: user.is_email_verified ?? true,
        createdAt: user.created_at ?? new Date().toISOString(),
      },
      token: jwtToken,
      accessToken: jwtToken,
      refreshToken: '',
      expiresIn: 3600,
      tokenType: 'Bearer',
      isNewUser,
    });
  } catch (error: unknown) {
    if (error instanceof OAuthError) {
      res.status(error.statusCode).json({
        error: error.message,
        message: error.message,
      });
      return;
    }

    const axiosErr = error as { response?: { status?: number; data?: unknown }; message?: string };
    console.error('OAuth login error:', axiosErr.response?.data || axiosErr.message || error);

    if (axiosErr.response?.status && axiosErr.response.status >= 400 && axiosErr.response.status < 500) {
      res.status(401).json({
        error: '소셜 인증 토큰 검증에 실패했습니다. 다시 로그인해주세요.',
        message: '소셜 인증 토큰 검증에 실패했습니다. 다시 로그인해주세요.',
      });
      return;
    }

    res.status(500).json({
      error: 'OAuth authentication failed',
      message: '소셜 로그인 처리 중 서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
    });
  }
};

export const handleOAuthLogin = async (req: AuthRequest, res: Response): Promise<void> => {
  await processOAuthLogin(req, res);
};

export const handleGoogleOAuthLogin = async (req: AuthRequest, res: Response): Promise<void> => {
  await processOAuthLogin(req, res, 'google');
};

export const handleAppleOAuthLogin = async (req: AuthRequest, res: Response): Promise<void> => {
  await processOAuthLogin(req, res, 'apple');
};

async function exchangeCodeForToken(
  provider: 'naver' | 'kakao',
  code: string,
  redirectUri: string,
  state?: string
): Promise<string> {
  if (provider === 'naver') {
    const clientId = process.env.NAVER_CLIENT_ID;
    const clientSecret = process.env.NAVER_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      throw new OAuthError(503, '서버에 네이버 OAuth 설정(NAVER_CLIENT_ID/SECRET)이 누락되었습니다.');
    }

    const response = await axios.get('https://nid.naver.com/oauth2.0/token', {
      params: {
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        state: state || 'naver',
      },
      timeout: 10000,
    });

    if (!response.data?.access_token) {
      throw new OAuthError(
        401,
        response.data?.error_description || '네이버 인가 코드 교환에 실패했습니다.'
      );
    }
    return response.data.access_token;
  }

  if (provider === 'kakao') {
    const clientId = process.env.KAKAO_CLIENT_ID;
    const clientSecret = process.env.KAKAO_CLIENT_SECRET;
    if (!clientId) {
      throw new OAuthError(503, '서버에 카카오 OAuth 설정(KAKAO_CLIENT_ID)이 누락되었습니다.');
    }

    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      redirect_uri: redirectUri,
      code,
    });
    if (clientSecret) {
      params.append('client_secret', clientSecret);
    }

    const response = await axios.post('https://kauth.kakao.com/oauth/token', params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 10000,
    });

    if (!response.data?.access_token) {
      throw new OAuthError(
        401,
        response.data?.error_description || '카카오 인가 코드 교환에 실패했습니다.'
      );
    }
    return response.data.access_token;
  }

  throw new OAuthError(400, `Unsupported provider for code exchange: ${provider}`);
}

async function verifyGoogleIdToken(idToken: string): Promise<OAuthUserInfo> {
  const response = await axios.get('https://oauth2.googleapis.com/tokeninfo', {
    params: { id_token: idToken },
    timeout: 10000,
  });

  const payload = response.data;
  if (!payload?.sub || !payload?.email) {
    throw new OAuthError(401, '유효하지 않은 Google ID 토큰입니다.');
  }

  // Validate audience when Google Client IDs are configured in backend env
  const allowedAudiences = [
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_IOS_CLIENT_ID,
    process.env.GOOGLE_ANDROID_CLIENT_ID,
    process.env.GOOGLE_WEB_CLIENT_ID,
  ].filter((v): v is string => Boolean(v && v.trim()));

  if (allowedAudiences.length > 0 && !allowedAudiences.includes(payload.aud)) {
    throw new OAuthError(401, 'Google 토큰의 대상 앱(audience)이 일치하지 않습니다.');
  }

  return {
    id: String(payload.sub),
    email: String(payload.email),
    name: payload.name ? String(payload.name) : undefined,
    nickname: payload.given_name ? String(payload.given_name) : undefined,
    profileImageUrl: payload.picture ? String(payload.picture) : undefined,
  };
}

async function getGoogleUserInfoFromAccessToken(accessToken: string): Promise<OAuthUserInfo> {
  const response = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 10000,
  });

  if (!response.data?.id || !response.data?.email) {
    throw new OAuthError(401, 'Google 사용자 정보를 확인할 수 없습니다.');
  }

  return {
    id: String(response.data.id),
    email: String(response.data.email),
    name: response.data.name,
    nickname: response.data.given_name || response.data.name,
    profileImageUrl: response.data.picture,
  };
}

interface AppleJwk {
  kty: string;
  kid: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
  [key: string]: unknown;
}

async function verifyAppleIdentityToken(
  identityToken: string,
  options: { nonce?: string; email?: string; fullName?: string }
): Promise<OAuthUserInfo> {
  const decodedComplete = jwt.decode(identityToken, { complete: true }) as {
    header?: JwtHeader;
    payload?: JwtPayload;
  } | null;

  const kid = decodedComplete?.header?.kid;
  if (!kid) {
    throw new OAuthError(401, '유효하지 않은 Apple 인증 토큰 형식입니다.');
  }

  const jwksResponse = await axios.get<{ keys: AppleJwk[] }>('https://appleid.apple.com/auth/keys', {
    timeout: 10000,
  });
  const matchingKey = jwksResponse.data?.keys?.find(key => key.kid === kid);
  if (!matchingKey) {
    throw new OAuthError(401, 'Apple 공개키를 확인할 수 없습니다. 다시 시도해주세요.');
  }

  const publicKey = crypto.createPublicKey({ key: matchingKey, format: 'jwk' });
  const allowedAudiences = [
    process.env.APPLE_CLIENT_ID,
    process.env.APPLE_BUNDLE_ID,
  ].filter((v): v is string => Boolean(v && v.trim()));

  let verified: JwtPayload;
  try {
    verified = jwt.verify(identityToken, publicKey, {
      algorithms: ['RS256'],
      issuer: 'https://appleid.apple.com',
      ...(allowedAudiences.length > 0 ? { audience: allowedAudiences as [string, ...string[]] } : {}),
    }) as JwtPayload;
  } catch {
    throw new OAuthError(401, 'Apple 인증 토큰 검증에 실패했습니다. 다시 로그인해주세요.');
  }

  if (options.nonce && verified.nonce) {
    const expectedNonceHash = crypto.createHash('sha256').update(options.nonce).digest('hex');
    if (verified.nonce !== expectedNonceHash && verified.nonce !== options.nonce) {
      throw new OAuthError(401, 'Apple 인증 nonce 검증에 실패했습니다.');
    }
  }

  if (!verified.sub) {
    throw new OAuthError(401, 'Apple 사용자 식별자(sub)가 누락되었습니다.');
  }

  const email =
    (typeof verified.email === 'string' && verified.email) ||
    options.email ||
    '';

  return {
    id: String(verified.sub),
    email,
    name: options.fullName,
    nickname: options.fullName,
  };
}

async function getProviderUserInfo(
  provider: 'kakao' | 'naver',
  token: string
): Promise<OAuthUserInfo> {
  if (provider === 'kakao') {
    const response = await axios.get('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 10000,
    });

    const kakaoId = response.data?.id;
    const kakaoAccount = response.data?.kakao_account;
    const profile = kakaoAccount?.profile;
    const properties = response.data?.properties;

    if (!kakaoId) {
      throw new OAuthError(401, '카카오 사용자 정보를 확인할 수 없습니다.');
    }

    const email = kakaoAccount?.email;
    if (!email) {
      throw new OAuthError(
        400,
        '카카오 계정 이메일 제공 동의가 필요합니다. 카카오 로그인 시 이메일 항목에 동의해주세요.'
      );
    }

    return {
      id: String(kakaoId),
      email: String(email),
      nickname: profile?.nickname || properties?.nickname,
      name: profile?.nickname || properties?.nickname,
      profileImageUrl: profile?.profile_image_url || properties?.profile_image,
    };
  }

  if (provider === 'naver') {
    const response = await axios.get('https://openapi.naver.com/v1/nid/me', {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 10000,
    });

    const naverUser = response.data?.response;
    if (!naverUser?.id) {
      throw new OAuthError(401, '네이버 사용자 정보를 확인할 수 없습니다.');
    }
    if (!naverUser.email) {
      throw new OAuthError(
        400,
        '네이버 계정 이메일 제공 동의가 필요합니다. 네이버 로그인 시 이메일 항목에 동의해주세요.'
      );
    }

    return {
      id: String(naverUser.id),
      email: String(naverUser.email),
      nickname: naverUser.nickname || naverUser.name,
      name: naverUser.name || naverUser.nickname,
      profileImageUrl: naverUser.profile_image,
    };
  }

  throw new OAuthError(400, `Unsupported OAuth provider: ${provider}`);
}
