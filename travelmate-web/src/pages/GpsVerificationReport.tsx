import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FraudReportResponse,
  BlockedAttemptSummary,
  gpsReportService,
} from '../services/gpsReportService';

const RARITY_POLICY = [
  {
    rarity: 'COMMON',
    label: '일반',
    threshold: '70점',
    maxAccuracy: '100m',
    note: '일반 산책로·기본 스팟',
  },
  {
    rarity: 'RARE',
    label: '레어',
    threshold: '60점',
    maxAccuracy: '80m',
    note: '주요 문화재·지역 명소',
  },
  {
    rarity: 'EPIC',
    label: '에픽',
    threshold: '50점',
    maxAccuracy: '60m',
    note: '지자체 축제·시즌 스팟',
  },
  {
    rarity: 'LEGENDARY',
    label: '전설',
    threshold: '40점',
    maxAccuracy: '40m',
    note: '지역화폐·고보상 스팟',
  },
];

const formatDateTime = (iso: string): string => {
  try {
    return new Date(iso).toLocaleString('ko-KR');
  } catch {
    return iso;
  }
};

const escapeCsv = (value: unknown): string => {
  const str = value == null ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
};

const downloadCsv = (report: FraudReportResponse): void => {
  const header = [
    '로그ID',
    '사용자ID',
    '스팟ID',
    '등급',
    '위험점수',
    '임계값',
    '모의위치',
    'GPS정확도(m)',
    '상세사유',
    '차단메시지',
    '발생시각',
  ];
  const rows = report.recentBlocked.map((item: BlockedAttemptSummary) => [
    item.id,
    item.userId,
    item.locationId ?? '',
    item.rarity ?? '',
    item.riskScore ?? '',
    item.riskThreshold ?? '',
    item.isMockLocation == null ? '누락(null)' : item.isMockLocation ? '예' : '아니오',
    item.gpsAccuracy == null ? '누락(null)' : item.gpsAccuracy,
    item.riskDetails ?? '',
    item.failureReason ?? '',
    item.createdAt,
  ]);
  const csv = [header, ...rows].map(row => row.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `gps-fraud-report-${report.locationId ?? 'all'}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

const GpsVerificationReport: React.FC = () => {
  const navigate = useNavigate();
  const [locationIdInput, setLocationIdInput] = useState('');
  const [report, setReport] = useState<FraudReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async (locationId?: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await gpsReportService.getFraudReport(locationId);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '리포트 조회 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchReport();
  }, [fetchReport]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = locationIdInput.trim();
    if (!trimmed) {
      void fetchReport();
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setError('스팟 ID는 1 이상의 정수로 입력해주세요.');
      return;
    }
    void fetchReport(parsed);
  };

  const passRatePercent =
    report && report.totalAttempts > 0
      ? Math.round((report.verifiedCount / report.totalAttempts) * 10000) / 100
      : 0;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 pb-16">
      {/* Header */}
      <header className="bg-gradient-to-r from-indigo-700 to-slate-800 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="print:hidden px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-sm font-medium transition-colors"
              >
                ← 관리자 대시보드
              </button>
              <div>
                <h1 className="text-2xl font-bold">B2G GPS 부정방지 감사 리포트</h1>
                <p className="text-sm text-indigo-100 mt-0.5">
                  보상 가치 연동 동적 임계값 · 다층 텔레메트리 위치 진위 판정 통계
                </p>
              </div>
            </div>
            <div className="print:hidden flex items-center gap-2">
              <button
                type="button"
                onClick={() => report && downloadCsv(report)}
                disabled={!report}
                className="px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-40 text-sm font-medium transition-colors"
              >
                CSV 다운로드
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-white text-indigo-800 hover:bg-indigo-50 text-sm font-semibold transition-colors"
              >
                PDF / 인쇄 출력
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-6">
        {/* Filter Bar */}
        <form
          onSubmit={handleFilterSubmit}
          className="print:hidden bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 flex flex-wrap items-center gap-3"
        >
          <label htmlFor="locationIdFilter" className="text-sm font-medium">
            스팟 ID 필터 (비우면 전체):
          </label>
          <input
            id="locationIdFilter"
            type="text"
            inputMode="numeric"
            value={locationIdInput}
            onChange={e => setLocationIdInput(e.target.value)}
            placeholder="예: 12"
            className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm w-40"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors"
          >
            조회
          </button>
          <button
            type="button"
            onClick={() => {
              setLocationIdInput('');
              void fetchReport();
            }}
            className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            전체 보기
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {loading && (
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-10 text-center text-sm text-gray-500 border border-gray-200 dark:border-gray-800">
            GPS 부정방지 리포트를 불러오는 중입니다...
          </div>
        )}

        {!loading && report && (
          <>
            {/* KPI Summary Cards */}
            <section
              aria-label="요약 지표"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
              <div className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">총 검증 시도</p>
                <p className="text-3xl font-bold mt-2">{report.totalAttempts.toLocaleString()}</p>
                <p className="text-xs text-gray-500 mt-1">
                  대상: {report.locationId != null ? `스팟 #${report.locationId}` : '전체 스팟'}
                </p>
              </div>
              <div className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  정상 방문 인증
                </p>
                <p className="text-3xl font-bold mt-2 text-emerald-600 dark:text-emerald-400">
                  {report.verifiedCount.toLocaleString()}
                </p>
                <p className="text-xs text-gray-500 mt-1">정상 통과율 {passRatePercent}%</p>
              </div>
              <div className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  부정 시도 차단
                </p>
                <p className="text-3xl font-bold mt-2 text-rose-600 dark:text-rose-400">
                  {report.blockedCount.toLocaleString()}
                </p>
                <p className="text-xs text-gray-500 mt-1">모의위치·순간이동·정확도 누락 등</p>
              </div>
              <div className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">부정 차단율</p>
                <p className="text-3xl font-bold mt-2 text-indigo-600 dark:text-indigo-400">
                  {report.blockRatePercent.toFixed(2)}%
                </p>
                <p className="text-xs text-gray-500 mt-1">지자체 정산 감사 지표</p>
              </div>
            </section>

            {/* Dynamic Policy Reference */}
            <section className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold mb-1">보상 가치(희귀도) 연동 동적 판정 기준</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                모의위치·정확도 신호 누락(null) 시 항목당 +15점 패널티가 자동 가산되며, 고보상
                스팟일수록 엄격한 임계값이 적용됩니다.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-2.5">보상 등급</th>
                      <th className="px-4 py-2.5">위험 점수 임계값</th>
                      <th className="px-4 py-2.5">최대 허용 GPS 정확도</th>
                      <th className="px-4 py-2.5">적용 예시</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {RARITY_POLICY.map(row => (
                      <tr key={row.rarity}>
                        <td className="px-4 py-2.5 font-medium">
                          {row.rarity} ({row.label})
                        </td>
                        <td className="px-4 py-2.5">{row.threshold} 미만 통과</td>
                        <td className="px-4 py-2.5">{row.maxAccuracy} 이내</td>
                        <td className="px-4 py-2.5 text-gray-500 dark:text-gray-400">{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Recent Blocked Attempts */}
            <section className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200 dark:border-gray-800">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">최근 차단된 부정 시도 내역 (최대 20건)</h2>
                <span className="text-xs text-gray-500">{report.recentBlocked.length}건 표시</span>
              </div>

              {report.recentBlocked.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  차단된 부정 인증 시도가 아직 없습니다.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-gray-50 dark:bg-gray-800 text-xs text-gray-500">
                      <tr>
                        <th className="px-3 py-2.5">발생 시각</th>
                        <th className="px-3 py-2.5">사용자 / 스팟</th>
                        <th className="px-3 py-2.5">등급</th>
                        <th className="px-3 py-2.5">위험점수 / 기준</th>
                        <th className="px-3 py-2.5">모의위치 / 정확도</th>
                        <th className="px-3 py-2.5">탐지 사유</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {report.recentBlocked.map(item => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5 whitespace-nowrap text-xs text-gray-500">
                            {formatDateTime(item.createdAt)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-xs">
                            U#{item.userId} /{' '}
                            {item.locationId != null ? `L#${item.locationId}` : '-'}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                              {item.rarity ?? 'COMMON'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-rose-600 dark:text-rose-400">
                            {item.riskScore ?? '-'} / {item.riskThreshold ?? '-'}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-xs">
                            {item.isMockLocation === true
                              ? 'Mock 감지'
                              : item.isMockLocation === null
                                ? 'Mock 누락'
                                : '정상'}{' '}
                            ·{' '}
                            {item.gpsAccuracy != null
                              ? `${item.gpsAccuracy.toFixed(1)}m`
                              : '정확도 누락'}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-gray-700 dark:text-gray-300">
                            <div>{item.riskDetails || item.failureReason || '-'}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default GpsVerificationReport;
