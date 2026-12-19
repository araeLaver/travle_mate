import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockApiClient = {
  post: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};

const loadQuestService = () => {
  jest.resetModules();
  jest.doMock('./apiClient', () => ({
    __esModule: true,
    apiClient: mockApiClient,
    default: mockApiClient,
  }));

  return require('./questService') as typeof import('./questService');
};

describe('mobile questService', () => {
  beforeEach(() => {
    mockApiClient.post.mockReset();
  });

  it('requests verified weekend quests from /quests/weekend with filter payload', async () => {
    const { questService } = loadQuestService();
    const mockResponse = {
      generatedAt: '2026-12-04T12:00:00',
      region: '경기광주·남한산성',
      source: 'DB_VERIFIED_RULE',
      quests: [
        {
          id: 'quest-1-healing',
          title: '아이와 함께하는 경기광주·남한산성 바람 쐬며 힐링 산책',
          subtitle: '자차 이동 · 스팟 3곳 · 약 4시간 · 최대 +1800P',
          region: '경기광주·남한산성',
          companion: 'FAMILY',
          transport: 'CAR',
          theme: 'HEALING',
          totalEstimatedMinutes: 210,
          totalPoints: 1800,
          badgeCount: 3,
          stops: [],
          constraintChecksPassed: true,
          replacedStopCount: 0,
        },
      ],
    };
    mockApiClient.post.mockResolvedValueOnce(mockResponse);

    const payload = {
      region: '경기광주·남한산성',
      companion: 'FAMILY' as const,
      transport: 'CAR' as const,
      availableHours: 4,
      theme: 'HEALING' as const,
    };

    const result = await questService.generateWeekendQuests(payload);

    expect(mockApiClient.post).toHaveBeenCalledWith('/quests/weekend', payload);
    expect(result).toEqual(mockResponse);
  });
});
