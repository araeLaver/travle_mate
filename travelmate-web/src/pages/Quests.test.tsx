import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Quests from './Quests';
import { questService } from '../services/questService';

jest.mock('../services/questService', () => ({
  questService: {
    generateWeekendQuests: jest.fn(),
  },
}));

jest.mock('../components/SEOHead', () => () => null);

const mockResponse = {
  generatedAt: '2026-12-01T12:00:00',
  region: '경기광주·남한산성',
  source: 'DB_VERIFIED_RULE',
  quests: [
    {
      id: 'quest-1-healing',
      title: '가볍게 떠나는 경기광주·남한산성 바람 쐬며 힐링 산책',
      subtitle: '자차 이동 · 스팟 2곳 · 약 2시간 · 최대 +1500P',
      region: '경기광주·남한산성',
      companion: 'SOLO',
      transport: 'CAR',
      theme: 'HEALING',
      totalEstimatedMinutes: 120,
      totalPoints: 1500,
      badgeCount: 2,
      constraintChecksPassed: true,
      replacedStopCount: 0,
      stops: [
        {
          order: 1,
          locationId: 1,
          name: '남한산성 수어장대',
          description: '유네스코 세계유산 핵심 전망 포인트',
          category: 'CULTURAL_HERITAGE',
          rarity: 'LEGENDARY',
          latitude: 37.4793,
          longitude: 127.1764,
          collectRadius: 120,
          estimatedStayMinutes: 60,
          travelMinutesFromPrevious: 0,
          pointReward: 1000,
          missionPrompt: '성곽·한옥을 배경으로 오늘의 방문 인증샷 남기고 배지 획득하기',
          alreadyCollected: false,
          replacedByConstraintCheck: false,
        },
      ],
    },
  ],
};

describe('Quests page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (questService.generateWeekendQuests as jest.Mock).mockResolvedValue(mockResponse);
  });

  it('loads and displays verified weekend play quests and on-site missions', async () => {
    render(
      <MemoryRouter>
        <Quests />
      </MemoryRouter>
    );

    expect(await screen.findByText(/남한산성 수어장대/)).toBeInTheDocument();
    expect(screen.getByText(/현장 미션:/)).toBeInTheDocument();
    expect(screen.getByText(/레전더리 배지/)).toBeInTheDocument();
  });

  it('regenerates quests when companion filter changes', async () => {
    render(
      <MemoryRouter>
        <Quests />
      </MemoryRouter>
    );

    await screen.findByText(/남한산성 수어장대/);
    fireEvent.click(screen.getByRole('button', { name: '아이·가족과' }));

    await waitFor(() => {
      expect(questService.generateWeekendQuests).toHaveBeenLastCalledWith(
        expect.objectContaining({ companion: 'FAMILY' })
      );
    });
  });
});
