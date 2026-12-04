/**
 * Weekend Play Quest Service for Doorimate Mobile
 */

import { apiClient } from './apiClient';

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
  description?: string;
  category: string;
  rarity: string;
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

class QuestService {
  async generateWeekendQuests(request: WeekendQuestRequest): Promise<WeekendQuestResponse> {
    return apiClient.post<WeekendQuestResponse, WeekendQuestRequest>('/quests/weekend', request);
  }
}

export const questService = new QuestService();
export default questService;
