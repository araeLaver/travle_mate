import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NFTMap from './NFTMap';
import { nftService } from '../services/nftService';

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

const mockToast = { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() };
jest.mock('../components/Toast', () => ({
  useToast: () => mockToast,
}));

jest.mock('../services/nftService', () => ({
  nftService: {
    getNearbyLocations: jest.fn(),
    collectNft: jest.fn(),
  },
}));

jest.mock('../services/pointService', () => ({
  pointService: { getBalance: jest.fn().mockRejectedValue(new Error('unauthorized')) },
}));

jest.mock('framer-motion', () => {
  const motionOnlyProps = ['initial', 'animate', 'transition', 'exit', 'variants', 'whileHover'];
  const ReactModule = require('react');
  return {
    motion: new Proxy(
      {},
      {
        get:
          (_target: unknown, prop: string) =>
          ({ children, ...rest }: { children?: unknown; [key: string]: unknown }) =>
            ReactModule.createElement(
              prop,
              Object.fromEntries(
                Object.entries(rest).filter(([key]) => !motionOnlyProps.includes(key))
              ),
              children
            ),
      }
    ),
    AnimatePresence: ({ children }: { children: unknown }) => children,
  };
});

const mockGetNearby = nftService.getNearbyLocations as jest.Mock;
const mockCollect = nftService.collectNft as jest.Mock;

const deniedError = {
  code: 1,
  message: 'User denied Geolocation',
  PERMISSION_DENIED: 1,
  POSITION_UNAVAILABLE: 2,
  TIMEOUT: 3,
} as GeolocationPositionError;

const mockGeolocation = {
  getCurrentPosition: jest.fn(),
  watchPosition: jest.fn(),
  clearWatch: jest.fn(),
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <NFTMap />
    </MemoryRouter>
  );

describe('NFTMap 위치 폴백', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(global.navigator, 'geolocation', {
      value: mockGeolocation,
      configurable: true,
      writable: true,
    });
    mockGeolocation.getCurrentPosition.mockImplementation((_ok, fail) => fail(deniedError));
    mockGeolocation.watchPosition.mockImplementation((_ok, fail) => {
      fail(deniedError);
      return 1;
    });
  });

  it('위치 권한이 거부되면 남한산성·경기광주 기본 위치 미리보기 CTA를 보여준다', async () => {
    renderPage();

    expect(await screen.findByText(/위치 권한이 거부되었습니다/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /남한산성·경기광주 기본 위치로 미리보기/ })
    ).toBeInTheDocument();
    expect(mockGetNearby).not.toHaveBeenCalled();
  });

  it('미리보기를 켜면 기본 중심 좌표로 장소를 보여주고 인증 액션은 비활성화한다', async () => {
    // 서버 조회 실패 시에도 예시 장소로 미리보기가 채워져야 한다
    mockGetNearby.mockRejectedValue({ status: 404 });
    renderPage();

    fireEvent.click(
      await screen.findByRole('button', { name: /남한산성·경기광주 기본 위치로 미리보기/ })
    );

    expect(await screen.findByText(/기본 위치로 미리보는 중/)).toBeInTheDocument();
    await waitFor(() => expect(mockGetNearby).toHaveBeenCalledWith(37.4786, 127.182, 5));

    expect(await screen.findByText('남한산성 행궁')).toBeInTheDocument();
    expect(screen.getByText('37.47860, 127.18200')).toBeInTheDocument();
    expect(mockToast.error).not.toHaveBeenCalled();

    const lockedButtons = screen.getAllByRole('button', {
      name: /미리보기 모드 · 현장에서 위치 인증/,
    });
    expect(lockedButtons.length).toBeGreaterThan(0);
    lockedButtons.forEach(button => expect(button).toBeDisabled());
    expect(screen.queryByRole('button', { name: /NFT 수집하기/ })).not.toBeInTheDocument();
    expect(mockCollect).not.toHaveBeenCalled();
  });

  it('미리보기에서 "내 위치 사용"을 누르면 실제 위치를 다시 요청한다', async () => {
    mockGetNearby.mockResolvedValue([]);
    renderPage();

    fireEvent.click(
      await screen.findByRole('button', { name: /남한산성·경기광주 기본 위치로 미리보기/ })
    );
    await screen.findByText(/기본 위치로 미리보는 중/);
    const callsBefore = mockGeolocation.getCurrentPosition.mock.calls.length;

    fireEvent.click(screen.getAllByRole('button', { name: '내 위치 사용' })[0]);

    await waitFor(() =>
      expect(mockGeolocation.getCurrentPosition.mock.calls.length).toBeGreaterThan(callsBefore)
    );
    expect(await screen.findByText(/위치 권한이 거부되었습니다/)).toBeInTheDocument();
  });
});
