/* eslint-env jest */
const mockStore: Record<string, string> = {};
let mockFail = false;

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => {
      if (mockFail) throw new Error('storage down');
      return k in mockStore ? mockStore[k] : null;
    }),
    setItem: jest.fn(async (k: string, v: string) => {
      if (mockFail) throw new Error('storage down');
      mockStore[k] = v;
    }),
    removeItem: jest.fn(async (k: string) => {
      delete mockStore[k];
    }),
  },
}));

import {
  ONBOARDING_SEEN_KEY,
  hasSeenOnboarding,
  markOnboardingSeen,
  resetOnboarding,
} from '../src/services/onboardingStorage';

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  mockFail = false;
});

describe('first-launch onboarding flag', () => {
  it('is not seen on a fresh install', async () => {
    await expect(hasSeenOnboarding()).resolves.toBe(false);
  });

  it('is seen after markOnboardingSeen and persists under a stable key', async () => {
    await markOnboardingSeen();
    expect(mockStore[ONBOARDING_SEEN_KEY]).toBe('true');
    await expect(hasSeenOnboarding()).resolves.toBe(true);
  });

  it('shows again after reset', async () => {
    await markOnboardingSeen();
    await resetOnboarding();
    await expect(hasSeenOnboarding()).resolves.toBe(false);
  });

  it('ignores unexpected stored values', async () => {
    mockStore[ONBOARDING_SEEN_KEY] = 'yes';
    await expect(hasSeenOnboarding()).resolves.toBe(false);
  });

  it('fails closed (treated as seen) when storage throws, so users are never trapped', async () => {
    mockFail = true;
    await expect(hasSeenOnboarding()).resolves.toBe(true);
    await expect(markOnboardingSeen()).resolves.toBeUndefined();
  });
});
