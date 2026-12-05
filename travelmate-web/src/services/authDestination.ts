// 모집글에서 시작한 가입/로그인은 그 글로 돌아간다. 외부 주소는 허용하지 않는다.
export function getAuthDestination(search: string): string {
  const next = new URLSearchParams(search).get('next') || '';
  return /^\/groups(?:\/create|\/[0-9]+)?$/.test(next) ? next : '/dashboard';
}

export function authLink(path: '/login' | '/register', destination: string): string {
  return `${path}?next=${encodeURIComponent(destination)}`;
}
