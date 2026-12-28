/**
 * First-launch onboarding flag (persisted in AsyncStorage).
 *
 * The onboarding carousel is shown exactly once per install. If storage is
 * unavailable we fail "closed" (treat onboarding as already seen) so a broken
 * storage layer can never trap the user in the onboarding loop.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export const ONBOARDING_SEEN_KEY = '@fryndo:onboarding:v1:seen';

export async function hasSeenOnboarding(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(ONBOARDING_SEEN_KEY);
    return value === 'true';
  } catch {
    return true;
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, 'true');
  } catch {
    // Non-fatal: worst case the user sees onboarding once more.
  }
}

/** Test/debug helper: show onboarding again on next launch. */
export async function resetOnboarding(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ONBOARDING_SEEN_KEY);
  } catch {
    // ignore
  }
}
