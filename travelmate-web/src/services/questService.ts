import { API_BASE_URL } from './apiConfig';
import { authService } from './authService';

export type QuestCompanion = 'SOLO' | 'COUPLE' | 'FAMILY' | 'FRIENDS';
export type QuestTransport = 'WALK' | 'TRANSIT' | 'CAR';
export type QuestTheme = 'ANY' | 'HEALING' | 'CULTURE' | 'FOOD' | 'ADVENTURE';

export interface WeekendQuestRequest {
  region?: string;
  companion?: QuestCompanion;
  transport?: QuestTransport;
  availableHours?: number;
  theme?: QuestTheme;
  startLatitude?: number;
  startLongitude?: number;
}

export interface QuestStop {
  order: number;
  locationId: number;
  name: string;
  description: string;
  category: string;
  rarity: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | string;
  latitude: number;
  longitude: number;
  collectRadius: number;
  estimatedStayMinutes: number;
  travelMinutesFromPrevious: number;
  pointReward: number;
  missionPrompt: string;
  alreadyCollected: boolean;
  replacedByConstraintCheck: boolean;
}

export interface QuestOption {
  id: string;
  title: string;
  subtitle: string;
  region: string;
  companion: string;
  transport: string;
  theme: string;
  totalEstimatedMinutes: number;
  totalPoints: number;
  badgeCount: number;
  stops: QuestStop[];
  constraintChecksPassed: boolean;
  replacedStopCount: number;
}

export interface WeekendQuestResponse {
  generatedAt: string;
  region: string;
  source: string;
  quests: QuestOption[];
}

export const questService = {
  async generateWeekendQuests(request: WeekendQuestRequest): Promise<WeekendQuestResponse> {
    const token = authService.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}/quests/weekend`, {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error('주말 퀘스트를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
    }

    return (await response.json()) as WeekendQuestResponse;
  },
};
