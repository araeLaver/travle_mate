import { API_BASE_URL } from './apiConfig';

let readinessPromise: Promise<void> | null = null;

// 동시에 시작한 중복 확인/세션 복원은 같은 준비 요청을 공유한다.
export function waitForAuthServer(): Promise<void> {
  if (!readinessPromise) {
    readinessPromise = checkReadiness().finally(() => {
      readinessPromise = null;
    });
  }
  return readinessPromise;
}

async function checkReadiness(): Promise<void> {
  const deadline = Date.now() + 150000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${API_BASE_URL}/health/ready`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(Math.min(15000, deadline - Date.now())),
      });
      if (response.ok) return;
      if (response.status < 500)
        throw new Error('서버 연결을 확인할 수 없습니다. 잠시 후 다시 시도해주세요.');
    } catch (error) {
      if (error instanceof Error && error.message.includes('서버 연결')) throw error;
    }
    const remaining = deadline - Date.now();
    if (remaining > 0) await new Promise(resolve => setTimeout(resolve, Math.min(3000, remaining)));
  }
  throw new Error('서버를 준비하는 데 시간이 걸리고 있습니다. 잠시 후 다시 시도해주세요.');
}
