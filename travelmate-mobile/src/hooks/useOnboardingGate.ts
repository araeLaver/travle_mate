/**
 * Decides whether the first-launch onboarding overlay should be visible.
 * status: 'checking' (storage read pending) | 'show' | 'hidden'
 */

import { useCallback, useEffect, useState } from 'react';
import { hasSeenOnboarding, markOnboardingSeen } from '../services/onboardingStorage';

export type OnboardingStatus = 'checking' | 'show' | 'hidden';

export function useOnboardingGate() {
  const [status, setStatus] = useState<OnboardingStatus>('checking');

  useEffect(() => {
    let cancelled = false;
    hasSeenOnboarding().then((seen) => {
      if (!cancelled) setStatus(seen ? 'hidden' : 'show');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const complete = useCallback(() => {
    setStatus('hidden');
    void markOnboardingSeen();
  }, []);

  return { status, complete };
}
