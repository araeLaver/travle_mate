import { API_BASE_URL } from './apiConfig';
import { authService } from './authService';

export interface BlockedAttemptSummary {
  id: number;
  userId: number;
  locationId: number | null;
  rarity: string | null;
  riskScore: number | null;
  riskThreshold: number | null;
  isMockLocation: boolean | null;
  gpsAccuracy: number | null;
  riskDetails: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface FraudReportResponse {
  locationId: number | null;
  totalAttempts: number;
  verifiedCount: number;
  blockedCount: number;
  blockRatePercent: number;
  recentBlocked: BlockedAttemptSummary[];
}

export const gpsReportService = {
  async getFraudReport(locationId?: number): Promise<FraudReportResponse> {
    const token = authService.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const query =
      typeof locationId === 'number' && Number.isFinite(locationId)
        ? `?locationId=${encodeURIComponent(String(locationId))}`
        : '';

    const response = await fetch(`${API_BASE_URL}/admin/gps-verification/report${query}`, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      throw new Error('GPS 부정방지 리포트를 불러오지 못했습니다. 관리자 권한을 확인해주세요.');
    }

    return (await response.json()) as FraudReportResponse;
  },
};
