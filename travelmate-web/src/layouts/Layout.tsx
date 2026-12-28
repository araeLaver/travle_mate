import React, { ReactNode, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import NotificationCenter from '../components/NotificationCenter';
import ThemeToggle from '../components/ThemeToggle';
import MobileTabBar from '../components/MobileTabBar';
import { authService } from '../services/authService';
import { COMING_SOON_LABEL, FeatureKey, isFeatureEnabled } from '../config/features';
import './Layout.css';

// SVG Icons
const MenuIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

const CloseIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const SearchIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const CalendarIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const UsersIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const MessageIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const MapIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
    <line x1="8" y1="2" x2="8" y2="18" />
    <line x1="16" y1="6" x2="16" y2="22" />
  </svg>
);

const UserIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const HomeIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

const GlobeIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);

const InfoIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
);

const NftIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 2l7 4v12l-7 4-7-4V6l7-4z" />
    <path d="M12 22V10" />
    <path d="M5 6l7 4 7-4" />
    <path d="M5 18l7-4 7 4" />
  </svg>
);

const StoreIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 9l1.5-5h15L21 9" />
    <path d="M4 9h16v11H4z" />
    <path d="M9 20v-6h6v6" />
    <path d="M3 9c0 1.1.9 2 2 2s2-.9 2-2" />
    <path d="M7 9c0 1.1.9 2 2 2s2-.9 2-2" />
    <path d="M11 9c0 1.1.9 2 2 2s2-.9 2-2" />
    <path d="M15 9c0 1.1.9 2 2 2s2-.9 2-2" />
  </svg>
);

const PointsIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M9 8h4.5a2.5 2.5 0 0 1 0 5H10" />
    <path d="M10 13v3" />
    <path d="M9 16h6" />
  </svg>
);

const WalletIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" />
    <path d="M16 12h5v5h-5a2.5 2.5 0 0 1 0-5z" />
    <circle cx="18" cy="14.5" r=".5" />
  </svg>
);

const LogoutIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

interface LayoutProps {
  children: ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const isAuthenticated = authService.isAuthenticated();

  // 라우트 변경 시 모바일 사이드바 자동 닫기
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  // ESC 키로 모바일 사이드바 닫기
  useEffect(() => {
    if (!isSidebarOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSidebarOpen]);

  const handleLogout = async () => {
    await authService.logout();
    setIsSidebarOpen(false);
    navigate('/login');
  };

  const navItems: { path: string; label: string; icon: ReactNode; feature?: FeatureKey }[] = [
    { path: '/dashboard', label: '여행 메이트 찾기', icon: <SearchIcon /> },
    { path: '/itineraries', label: '여행 일정', icon: <CalendarIcon /> },
    { path: '/chat', label: '채팅', icon: <MessageIcon /> },
    { path: '/groups', label: '여행 그룹', icon: <UsersIcon /> },
    { path: '/nft/map', label: 'NFT 지도', icon: <MapIcon /> },
    { path: '/nft/collection', label: '내 NFT', icon: <NftIcon /> },
    { path: '/marketplace', label: 'NFT 마켓', icon: <StoreIcon />, feature: 'marketplace' },
    { path: '/points/shop', label: '포인트 샵', icon: <PointsIcon />, feature: 'pointShop' },
    { path: '/wallet', label: '지갑 연결', icon: <WalletIcon />, feature: 'wallet' },
    { path: '/profile', label: '내 프로필', icon: <UserIcon /> },
    { path: '/', label: '홈으로', icon: <HomeIcon /> },
  ];

  return (
    <div className="layout">
      {/* 스킵 링크 */}
      <a href="#main-content" className="skip-link">
        본문으로 건너뛰기
      </a>

      {/* 헤더 */}
      <header className="header" data-testid="navbar">
        <div className="header-content">
          <div className="header-left">
            <button
              type="button"
              className="menu-toggle"
              onClick={() => setIsSidebarOpen(prev => !prev)}
              aria-expanded={isSidebarOpen}
              aria-controls="main-sidebar"
              aria-label={isSidebarOpen ? '메뉴 닫기' : '메뉴 열기'}
            >
              {isSidebarOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
            <Link to="/dashboard" className="logo" aria-label="Fryndo 홈으로 이동">
              <span className="logo-icon" aria-hidden="true">
                <GlobeIcon />
              </span>
              <span className="logo-text">Fryndo</span>
            </Link>
          </div>
          <div className="header-actions">
            <ThemeToggle />
            {isAuthenticated ? (
              <div className="user-actions" data-testid="user-menu">
                <NotificationCenter />
                <Link to="/settings/notifications" className="settings-link" aria-label="알림 설정">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="settings-icon"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                </Link>
              </div>
            ) : (
              <div className="guest-actions">
                <Link to="/login" className="auth-btn login" aria-label="로그인">
                  로그인
                </Link>
                <Link to="/register" className="auth-btn register" aria-label="회원가입">
                  회원가입
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="layout-body">
        {/* 모바일 백드롭 오버레이 */}
        <div
          className={`sidebar-overlay ${isSidebarOpen ? 'visible' : ''}`}
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />

        {/* 사이드바 */}
        <aside
          id="main-sidebar"
          className={`sidebar ${isSidebarOpen ? 'open' : ''}`}
          aria-label="주요 네비게이션"
        >
          <nav className="nav" aria-label="메인 메뉴">
            {navItems.map(item => {
              if (item.feature && !isFeatureEnabled(item.feature)) {
                return (
                  <span
                    key={item.path}
                    className="nav-item nav-item-disabled"
                    aria-disabled="true"
                    title={`${item.label} (${COMING_SOON_LABEL})`}
                  >
                    <span className="nav-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="nav-label">{item.label}</span>
                    <span className="nav-coming-soon">{COMING_SOON_LABEL}</span>
                  </span>
                );
              }
              const isActive =
                item.path === '/'
                  ? location.pathname === item.path
                  : location.pathname === item.path ||
                    location.pathname.startsWith(`${item.path}/`);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setIsSidebarOpen(false)}
                >
                  <span className="nav-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="nav-label">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            {isAuthenticated ? (
              <div className="auth-sidebar-footer">
                <Link
                  to="/profile"
                  className="account-shortcut-link"
                  onClick={() => setIsSidebarOpen(false)}
                >
                  <span className="nav-icon" aria-hidden="true">
                    <UserIcon />
                  </span>
                  <span>내 계정 관리</span>
                </Link>
                <button type="button" className="logout-btn" onClick={handleLogout}>
                  <span className="nav-icon" aria-hidden="true">
                    <LogoutIcon />
                  </span>
                  <span>로그아웃</span>
                </button>
              </div>
            ) : (
              <div className="guest-notice" role="complementary" aria-label="회원가입 안내">
                <div className="notice-icon" aria-hidden="true">
                  <InfoIcon />
                </div>
                <div className="notice-text">
                  <p>더 많은 기능을 원한다면</p>
                  <Link
                    to="/register"
                    className="register-link"
                    onClick={() => setIsSidebarOpen(false)}
                  >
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

      <MobileTabBar />
    </div>
  );
};

export default Layout;
