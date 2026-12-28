import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SiteHeader from './SiteHeader';
import MobileTabBar, { MOBILE_TAB_BAR_BODY_CLASS } from './MobileTabBar';
import { authService } from '../services/authService';

jest.mock('./ThemeToggle', () => () => <div data-testid="theme-toggle" />);
jest.mock('../services/authService', () => ({
  authService: { isAuthenticated: jest.fn(() => false) },
}));

const renderAt = (path: string, ui: React.ReactElement) =>
  render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);

describe('SiteHeader', () => {
  afterEach(() => {
    document.body.classList.remove(MOBILE_TAB_BAR_BODY_CLASS);
  });

  test('renders brand, primary nav and guest actions', () => {
    renderAt('/', <SiteHeader />);

    const nav = screen.getByRole('navigation', { name: '주요 메뉴' });
    expect(within(nav).getByRole('link', { name: '여행 코스' })).toHaveAttribute(
      'href',
      '/itineraries'
    );
    expect(within(nav).getByRole('link', { name: '동행 모집' })).toHaveAttribute('href', '/groups');
    expect(within(nav).getByRole('link', { name: '로그인' })).toHaveAttribute('href', '/login');
    expect(within(nav).getByRole('link', { name: '무료 시작' })).toHaveAttribute(
      'href',
      '/register'
    );
  });

  test('shows dashboard link when logged in', () => {
    (authService.isAuthenticated as jest.Mock).mockReturnValueOnce(true);
    renderAt('/', <SiteHeader />);
    expect(screen.getByRole('link', { name: '내 대시보드' })).toHaveAttribute('href', '/dashboard');
  });

  test('renders custom actions and can hide the tab bar', () => {
    renderAt('/', <SiteHeader showTabBar={false} actions={<span>커스텀</span>} />);
    expect(screen.getByText('커스텀')).toBeInTheDocument();
    expect(screen.queryByTestId('mobile-tab-bar')).not.toBeInTheDocument();
  });
});

describe('MobileTabBar', () => {
  afterEach(() => {
    document.body.classList.remove(MOBILE_TAB_BAR_BODY_CLASS);
  });

  test('renders 5 tabs and marks the active one', () => {
    renderAt('/nft/map', <MobileTabBar />);

    const tabBar = screen.getByRole('navigation', { name: '하단 탭 메뉴' });
    const links = within(tabBar).getAllByRole('link');
    expect(links.map(l => l.textContent)).toEqual(['홈', '코스', '지도', '도감', '동행']);
    expect(within(tabBar).getByRole('link', { name: '지도' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(within(tabBar).getByRole('link', { name: '홈' })).not.toHaveAttribute('aria-current');
    expect(document.body).toHaveClass(MOBILE_TAB_BAR_BODY_CLASS);
  });

  test('is hidden on chat room pages', () => {
    renderAt('/chat/123', <MobileTabBar />);
    expect(screen.queryByTestId('mobile-tab-bar')).not.toBeInTheDocument();
    expect(document.body).not.toHaveClass(MOBILE_TAB_BAR_BODY_CLASS);
  });
});
