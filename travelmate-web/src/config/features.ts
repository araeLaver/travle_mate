/**
 * 백엔드가 아직 준비되지 않은 기능의 UI 진입점을 가리기 위한 플래그.
 *
 * 코드는 삭제하지 않고 진입점(메뉴/버튼/라우트)만 "준비 중" 상태로 표시한다.
 * 백엔드 API 가 배포되면 해당 플래그를 true 로 바꾸거나
 * `REACT_APP_FEATURE_<NAME>=true` 환경변수로 켤 수 있다.
 */
export type FeatureKey = 'payment' | 'wallet' | 'marketplace' | 'pointShop' | 'admin';

// CRA 는 process.env.REACT_APP_* 를 정적으로만 치환하므로 동적 키 접근을 쓰지 않는다.
export const FEATURE_FLAGS: Record<FeatureKey, boolean> = {
  payment: process.env.REACT_APP_FEATURE_PAYMENT === 'true',
  wallet: process.env.REACT_APP_FEATURE_WALLET === 'true',
  marketplace: process.env.REACT_APP_FEATURE_MARKETPLACE === 'true',
  pointShop: process.env.REACT_APP_FEATURE_POINT_SHOP === 'true',
  admin: process.env.REACT_APP_FEATURE_ADMIN === 'true',
};

export const COMING_SOON_LABEL = '준비 중';

export const isFeatureEnabled = (feature: FeatureKey): boolean => FEATURE_FLAGS[feature];
