import React, { ReactNode, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import NotificationCenter from '../components/NotificationCenter';
import { authService } from '../services/authService';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import Icon, { IconName } from '../components/icons/Icon';
import './Layout.css';

interface LayoutProps {
  children: ReactNode;
}

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await authService.logout();
    navigate('/login', { replace: true });
  };

  // 메인 메뉴 (직접 가서 노는 AI 퀘스트 → 플레이 지도 → 배지 도감 → 랭킹 → 내 활동)
  const mainNavItems: NavItem[] = [
    { path: '/quests', label: '주말 퀘스트', icon: 'compass' },
    { path: '/nft/map', label: '플레이 지도', icon: 'pin' },
    { path: '/nft/collection', label: '배지 도감', icon: 'stamp' },
    { path: '/leaderboard', label: '지역 랭킹', icon: 'crown' },
    { path: '/dashboard', label: '내 활동', icon: 'grid' },
  ];

  // 보조 메뉴 (디바이더 아래: 동행/프로필/설정)
  const secondaryNavItems: NavItem[] = [
    { path: '/groups', label: '동행 모집', icon: 'users' },
    { path: '/chat', label: '채팅', icon: 'chat' },
    { path: '/profile', label: '내 프로필', icon: 'user' },
    { path: '/settings/notifications', label: '알림 설정', icon: 'bell' },
    { path: '/', label: '홈으로', icon: 'home' },
  ];

  const allNavPaths = [...mainNavItems, ...secondaryNavItems].map(item => item.path);

  const renderNavItem = (item: NavItem) => {
    const hasMoreSpecificMatch = allNavPaths.some(
      otherPath =>
        otherPath !== item.path &&
        otherPath.startsWith(`${item.path}/`) &&
        (location.pathname === otherPath || location.pathname.startsWith(`${otherPath}/`))
    );
    const isActive =
      item.path === '/'
        ? location.pathname === item.path
        : !hasMoreSpecificMatch &&
          (location.pathname === item.path || location.pathname.startsWith(`${item.path}/`));
    return (
      <Link
        key={item.path}
        to={item.path}
        className={`nav-item ${isActive ? 'active' : ''}`}
        aria-current={isActive ? 'page' : undefined}
        onClick={() => setIsSidebarOpen(false)}
      >
        <span className="nav-icon" aria-hidden="true">
          <Icon name={item.icon} size={20} color="currentColor" />
        </span>
        <span className="nav-label">{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="layout">
      {/* 스킵 링크 */}
      <a href="#main-content" className="skip-link">
        본문으로 건너뛰기
      </a>

      {/* 헤더 */}
      <header className="header" data-testid="navbar">
        <div className="header-content">
          <div className="header-brand">
            <button
              type="button"
              className="menu-toggle"
              aria-label={isSidebarOpen ? '메뉴 닫기' : '메뉴 열기'}
              aria-expanded={isSidebarOpen}
              onClick={() => setIsSidebarOpen(prev => !prev)}
            >
              <Icon name={isSidebarOpen ? 'close' : 'grid'} size={20} color="currentColor" />
            </button>
            <Link to="/dashboard" className="logo" aria-label="두리메이트 홈으로 이동">
              <span className="logo-icon" aria-hidden="true">
                <Logo size="sm" />
              </span>
              Doorimate
            </Link>
          </div>
          <div className="header-actions">
            <ThemeToggle />
            {authService.isAuthenticated() ? (
              <div className="user-actions" data-testid="user-menu">
                <NotificationCenter />
                <button
                  type="button"
                  className="auth-btn login"
                  onClick={handleLogout}
                  disabled={loggingOut}
                >
                  {loggingOut ? '로그아웃 중...' : '로그아웃'}
                </button>
                <Link to="/settings/notifications" className="settings-link" aria-label="알림 설정">
                  <span className="settings-icon" aria-hidden="true">
                    <Icon name="gear" size={20} color="currentColor" />
                  </span>
                </Link>
              </div>
            ) : (
              <div className="guest-actions">
                <Link to="/login" className="auth-btn login" aria-label="로그인">
                  로그인
                </Link>
                <Link to="/register" className="auth-btn register" aria-label="회원가입">
                  무료로 시작
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="layout-body">
        <div
          className={`sidebar-overlay ${isSidebarOpen ? 'visible' : ''}`}
          aria-hidden="true"
          onClick={() => setIsSidebarOpen(false)}
        />
        {/* 사이드바 */}
        <aside className={`sidebar ${isSidebarOpen ? 'open' : ''}`} aria-label="주요 네비게이션">
          <nav className="nav" aria-label="메인 메뉴">
            {mainNavItems.map(renderNavItem)}
            <div className="nav-divider" role="separator" aria-hidden="true" />
            {secondaryNavItems.map(renderNavItem)}
          </nav>

          <div className="sidebar-footer">
            {authService.isAuthenticated() ? (
              <div className="promo-card" role="complementary" aria-label="주말 퀘스트 안내">
                <div className="promo-icon" aria-hidden="true">
                  <Icon name="compass" size={20} color="#4A3AFF" />
                </div>
                <div className="promo-text">
                  <p className="promo-title">이번 주말 뭐 하고 놀지?</p>
                  <p className="promo-desc">AI가 검증된 장소로 배지 퀘스트를 짜드려요</p>
                  <Link to="/quests" className="promo-cta">
                    주말 퀘스트 받기
                  </Link>
                </div>
              </div>
            ) : (
              <div className="guest-notice" role="complementary" aria-label="회원가입 안내">
                <div className="notice-icon" aria-hidden="true">
                  <Icon name="spark" size={20} color="#4A3AFF" />
                </div>
                <div className="notice-text">
                  <p>더 많은 기능을 원한다면</p>
                  <Link to="/register" className="register-link">
                    회원가입하기
                  </Link>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* 메인 콘텐츠 */}
        <main id="main-content" className="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
