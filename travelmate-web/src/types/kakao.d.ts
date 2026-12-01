interface KakaoAuth {
  authorize: (options: { redirectUri: string; state: string }) => void;
  logout: (callback?: () => void) => void;
  getAccessToken: () => string | null;
}

interface Kakao {
  init: (appKey: string) => void;
  isInitialized: () => boolean;
  Auth: KakaoAuth;
}

interface Window {
  Kakao?: Kakao;
}
