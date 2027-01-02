import React, { useState, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { authLink, getAuthDestination } from '../services/authDestination';
import { motion } from 'framer-motion';
import { authService } from '../services/authService';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { trackEvent, trackLoginSuccess } from '../utils/analytics';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const destination = getAuthDestination(useLocation().search);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      setError('');

      try {
        await authService.login({ email, password });
        trackEvent('login', { method: 'email' });
        trackLoginSuccess();
        if (rememberMe) {
          localStorage.setItem('rememberEmail', email);
        } else {
          localStorage.removeItem('rememberEmail');
        }
        navigate(destination);
      } catch (err) {
        setError(err instanceof Error ? err.message : '로그인에 실패했습니다.');
      } finally {
        setLoading(false);
      }
    },
    [email, password, rememberMe, navigate, destination]
  );

  React.useEffect(() => {
    const rememberedEmail = localStorage.getItem('rememberEmail');
    if (rememberedEmail) {
      setEmail(rememberedEmail);
      setRememberMe(true);
    }
  }, []);

  const fadeInUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5 },
  };

  return (
    <div className="min-h-screen flex bg-white dark:bg-[#0a0a0b]">
      {/* Left brand panel */}
      <div className="relative hidden lg:flex lg:w-[46%] flex-col justify-between p-12 overflow-hidden bg-ink bg-[linear-gradient(160deg,#E84A18_0%,#FF5A26_55%,#191F28_135%)]">
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            background:
              'radial-gradient(at 80% 15%, rgba(255,168,130,0.45) 0px, transparent 45%), radial-gradient(at 15% 85%, rgba(25,31,40,0.6) 0px, transparent 55%)',
          }}
        />
        <Link to="/" className="relative z-10 flex items-center gap-3 w-fit">
          <Logo variant="white" size="md" />
          <span className="text-xl font-extrabold text-white tracking-tight">Doorimate</span>
        </Link>

        <div className="relative z-10">
          <h2 className="font-display text-[44px] leading-[1.15] text-white">여행을 수집하다</h2>
        </div>

        {/* Floating NFT card */}
        <div className="relative z-10 self-end w-[260px] bg-white rounded-2xl border-2 border-rarity-legendary p-3 shadow-[0_10px_30px_rgba(16,16,20,0.3)]">
          <div className="h-32 rounded-xl bg-[linear-gradient(135deg,#FFF1EC_0%,#F4F5F7_60%,#FFFBEB_100%)] flex items-center justify-center">
            <Logo variant="gradient" size="lg" />
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm font-extrabold text-ink">Doorimate Stamp</span>
            <span className="h-5 px-1.5 inline-flex items-center rounded-[7px] bg-rarity-legendary text-white text-[10px] font-extrabold uppercase tracking-wide">
              Legendary
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#8A8A95]">Doorimate · Collectible</p>
        </div>
      </div>

      {/* Right form panel */}
      <div className="relative flex-1 flex flex-col bg-sand-50 dark:bg-[#0a0a0b]">
        <div className="flex items-center justify-between px-6 py-5 lg:justify-end">
          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <Logo variant="gradient" size="sm" />
            <span className="font-extrabold text-ink dark:text-white tracking-tight">
              Doorimate
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to={authLink('/register', destination)}
              className="h-[42px] px-5 inline-flex items-center text-sm font-bold text-ink dark:text-gray-900 bg-sand-200 dark:bg-white rounded-xl hover:bg-sand-300 dark:hover:bg-gray-100 transition-all"
            >
              회원가입
            </Link>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 pb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-[440px]"
          >
            <div className="bg-white dark:bg-gray-900 rounded-[20px] p-8 md:p-10 shadow-[0_10px_30px_rgba(16,16,20,0.06)] dark:border dark:border-gray-800">
              <motion.div {...fadeInUp} className="mb-8">
                <h1 className="text-[30px] font-extrabold tracking-tight text-ink dark:text-white mb-2">
                  로그인
                </h1>
                <p className="text-[#4A4A55] dark:text-gray-400">여행 동반자와 다시 만나보세요</p>
              </motion.div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 p-4 bg-[#FBF0EF] dark:bg-red-900/20 border border-[#F0D6D3] dark:border-red-800 rounded-[13px] mb-6"
                >
                  <svg
                    className="w-5 h-5 text-danger"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span className="text-sm text-danger dark:text-red-400">{error}</span>
                </motion.div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <motion.div {...fadeInUp} transition={{ delay: 0.25 }}>
                  <label
                    htmlFor="email"
                    className="block text-xs font-extrabold text-[#8A8A95] tracking-wider mb-2"
                  >
                    이메일
                  </label>
                  <input
                    type="email"
                    id="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    required
                    autoComplete="email"
                    className="w-full h-12 px-4 bg-sand-100 dark:bg-gray-800 border-[1.5px] border-transparent dark:border-gray-700 rounded-[13px] text-ink dark:text-white placeholder-[#9A9AA4] focus:outline-none focus:bg-white dark:focus:bg-gray-900 focus:border-primary-500 transition-all"
                  />
                </motion.div>

                <motion.div {...fadeInUp} transition={{ delay: 0.3 }}>
                  <label
                    htmlFor="password"
                    className="block text-xs font-extrabold text-[#8A8A95] tracking-wider mb-2"
                  >
                    비밀번호
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="비밀번호를 입력하세요"
                      required
                      autoComplete="current-password"
                      className="w-full h-12 pl-4 pr-12 bg-sand-100 dark:bg-gray-800 border-[1.5px] border-transparent dark:border-gray-700 rounded-[13px] text-ink dark:text-white placeholder-[#9A9AA4] focus:outline-none focus:bg-white dark:focus:bg-gray-900 focus:border-primary-500 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-[#9A9AA4] hover:text-ink dark:hover:text-gray-300 transition-colors"
                    >
                      {showPassword ? (
                        <svg
                          className="w-5 h-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                          />
                        </svg>
                      ) : (
                        <svg
                          className="w-5 h-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                      )}
                    </button>
                  </div>
                </motion.div>

                <motion.div
                  {...fadeInUp}
                  transition={{ delay: 0.35 }}
                  className="flex items-center justify-between"
                >
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className="relative">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={e => setRememberMe(e.target.checked)}
                        className="sr-only peer"
                        aria-label="로그인 상태 유지"
                      />
                      <div className="w-5 h-5 bg-sand-100 dark:bg-gray-700 border-2 border-sand-400 dark:border-gray-600 rounded-md peer-checked:bg-primary-500 peer-checked:border-primary-500 transition-all">
                        <svg
                          className="w-full h-full text-white opacity-0 peer-checked:opacity-100 p-0.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={3}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      </div>
                    </div>
                    <span className="text-sm text-[#4A4A55] dark:text-gray-400 group-hover:text-ink dark:group-hover:text-gray-200 transition-colors">
                      로그인 상태 유지
                    </span>
                  </label>
                  <span
                    title="준비 중입니다"
                    className="text-sm font-medium text-[#9A9AA4] dark:text-gray-500 cursor-not-allowed"
                  >
                    비밀번호 찾기
                  </span>
                </motion.div>

                <motion.button
                  {...fadeInUp}
                  transition={{ delay: 0.4 }}
                  type="submit"
                  disabled={loading}
                  className="w-full h-14 bg-primary-500 text-white font-extrabold rounded-[15px] hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-[0_8px_22px_rgba(74,58,255,0.3)] flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      <span>서버 연결 및 로그인 중...</span>
                    </>
                  ) : (
                    <span>로그인</span>
                  )}
                </motion.button>
              </form>

              <motion.p
                {...fadeInUp}
                transition={{ delay: 0.5 }}
                className="mt-8 text-center text-sm text-[#74747F] dark:text-gray-400"
              >
                계정이 없으신가요?{' '}
                <Link
                  to={authLink('/register', destination)}
                  className="font-bold text-primary-500 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 transition-colors"
                >
                  회원가입
                </Link>
              </motion.p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Login;
