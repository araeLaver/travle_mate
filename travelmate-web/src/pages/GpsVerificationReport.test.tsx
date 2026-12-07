import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GpsVerificationReport from './GpsVerificationReport';
import { gpsReportService, FraudReportResponse } from '../services/gpsReportService';

jest.mock('../services/gpsReportService', () => ({
  gpsReportService: {
    getFraudReport: jest.fn(),
  },
}));

const mockedGetFraudReport = gpsReportService.getFraudReport as jest.MockedFunction<
  typeof gpsReportService.getFraudReport
>;

const sampleReport: FraudReportResponse = {
  locationId: null,
  totalAttempts: 100,
  verifiedCount: 82,
  blockedCount: 18,
  blockRatePercent: 18.0,
  recentBlocked: [
    {
      id: 101,
      userId: 7,
      locationId: 12,
      rarity: 'LEGENDARY',
      riskScore: 100,
      riskThreshold: 40,
      isMockLocation: true,
      gpsAccuracy: 15.5,
      riskDetails: 'Mock Location 감지;',
      failureReason: '위치 위조가 감지되었습니다',
      createdAt: '2026-12-06T09:00:00',
    },
  ],
};

describe('GpsVerificationReport', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders KPI summary and blocked attempts table', async () => {
    mockedGetFraudReport.mockResolvedValueOnce(sampleReport);

    render(
      <MemoryRouter>
        <GpsVerificationReport />
      </MemoryRouter>
    );

    expect(await screen.findByText('Mock Location 감지;')).toBeInTheDocument();
    expect(screen.getByText('B2G GPS 부정방지 감사 리포트')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText('82')).toBeInTheDocument();
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(screen.getByText('18.00%')).toBeInTheDocument();
  });

  test('filters report by locationId when submitted', async () => {
    mockedGetFraudReport.mockResolvedValueOnce(sampleReport);
    mockedGetFraudReport.mockResolvedValueOnce({
      ...sampleReport,
      locationId: 12,
      totalAttempts: 10,
      verifiedCount: 8,
      blockedCount: 2,
      blockRatePercent: 20.0,
    });

    render(
      <MemoryRouter>
        <GpsVerificationReport />
      </MemoryRouter>
    );

    await waitFor(() => expect(mockedGetFraudReport).toHaveBeenCalledWith(undefined));

    const input = screen.getByLabelText(/스팟 ID 필터/);
    fireEvent.change(input, { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: '조회' }));

    expect(await screen.findByText('20.00%')).toBeInTheDocument();
    expect(mockedGetFraudReport).toHaveBeenLastCalledWith(12);
  });
});
