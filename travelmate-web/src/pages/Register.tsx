import React, { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { authLink, getAuthDestination } from '../services/authDestination';
import { motion } from 'framer-motion';
import { authService } from '../services/authService';
import { useToast } from '../components/Toast';
import { getErrorMessage, logError } from '../utils/errorHandler';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { trackEvent, trackSignUpComplete } from '../utils/analytics';

const inputBaseClass =
  'w-full h-12 px-4 bg-sand-100 dark:bg-gray-800 border-[1.5px] rounded-[13px] text-ink dark:text-white placeholder-[#9A9AA4] focus:outline-none focus:bg-white dark:focus:bg-gray-900 focus:border-primary-500 transition-all';

const labelClass = 'block text-xs font-extrabold text-[#8A8A95] tracking-wider mb-2';

const Register: React.FC = () => {
  const navigate = useNavigate();
  const destination = getAuthDestination(useLocation().search);
  const toast = useToast();
  useEffect(() => {
    trackEvent('signup_started', { method: 'email' });
  }, []);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [duplicateCheck, setDuplicateCheck] = useState({
    email: { checked: false, available: false, loading: false },
    username: { checked: false, available: false, loading: false },
  });
  const [touched, setTouched] = useState({
    username: false,
    email: false,
    password: false,
    confirmPassword: false,
  });

  const validation = useMemo(() => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const usernameRegex = /^[가-힣a-zA-Z0-9_]{2,20}$/;
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,20}$/;

    return {
      username: usernameRegex.test(formData.username),
      email: emailRegex.test(formData.email),
      password: passwordRegex.test(formData.password),
      confirmPassword:
        formData.password === formData.confirmPassword && formData.confirmPassword.length > 0,
    };
  }, [formData]);

  const passwordStrength = useMemo(() => {
    const password = formData.password;
    if (password.length === 0) return { level: 0, text: '', color: '' };

    let strength = 0;
    if (/[a-z]/.test(password)) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[@$!%*?&]/.test(password)) strength++;

    if (strength <= 1) return { level: 1, text: '약함', color: 'bg-danger' };
    if (strength <= 3) return { level: 2, text: '보통', color: 'bg-rarity-legendary' };
    return { level: 3, text: '강함', color: 'bg-success' };
  }, [formData.password]);

  const handleBlur = (field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    if (field === 'email' && validation.email && !duplicateCheck.email.checked) {
      checkEmailDuplicate();
    } else if (field === 'username' && validation.username && !duplicateCheck.username.checked) {
      checkUsernameDuplicate();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });

    if (name === 'email') {
      setDuplicateCheck(prev => ({
        ...prev,
        email: { checked: false, available: false, loading: false },
      }));
    } else if (name === 'username') {
      setDuplicateCheck(prev => ({
        ...prev,
        username: { checked: false, available: false, loading: false },
      }));
    }
  };

  const checkEmailDuplicate = async () => {
    if (!formData.email) {
      setError('이메일을 먼저 입력해주세요.');
      return;
    }

    setDuplicateCheck(prev => ({ ...prev, email: { ...prev.email, loading: true } }));

    try {
      const exists = await authService.checkEmailDuplicate(formData.email);
      setDuplicateCheck(prev => ({
        ...prev,
        email: { checked: true, available: !exists, loading: false },
      }));
      setError(exists ? '이미 사용중인 이메일입니다.' : '');
    } catch {
      setDuplicateCheck(prev => ({
        ...prev,
        email: { checked: false, available: false, loading: false },
      }));
      setError('이메일 중복 확인 중 오류가 발생했습니다.');
    }
  };

  const checkUsernameDuplicate = async () => {
    if (!formData.username) {
      setError('닉네임을 먼저 입력해주세요.');
      return;
    }

    setDuplicateCheck(prev => ({ ...prev, username: { ...prev.username, loading: true } }));

    try {
      const exists = await authService.checkNicknameDuplicate(formData.username);
      setDuplicateCheck(prev => ({
        ...prev,
        username: { checked: true, available: !exists, loading: false },
      }));
      setError(exists ? '이미 사용중인 닉네임입니다.' : '');
    } catch {
      setDuplicateCheck(prev => ({
        ...prev,
        username: { checked: false, available: false, loading: false },
      }));
      setError('닉네임 중복 확인 중 오류가 발생했습니다.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    setTouched({
      username: true,
      email: true,
      password: true,
      confirmPassword: true,
    });

    if (!validation.username) {
      toast.warning('닉네임은 한글, 영문, 숫자, 밑줄만 사용 가능합니다 (2-20자).');
      return;
    }
    if (!validation.email) {
      toast.warning('올바른 이메일 형식을 입력해주세요.');
      return;
    }
    if (!validation.password) {
      toast.warning('비밀번호는 영문 대소문자, 숫자, 특수문자를 포함해 8-20자로 입력해주세요.');
      return;
    }
    if (!validation.confirmPassword) {
      toast.warning('비밀번호가 일치하지 않습니다.');
      return;
    }
    if (!duplicateCheck.email.checked || !duplicateCheck.email.available) {
      toast.warning('이메일 중복 확인을 해주세요.');
      return;
    }
    if (!duplicateCheck.username.checked || !duplicateCheck.username.available) {
      toast.warning('닉네임 중복 확인을 해주세요.');
      return;
    }

    setLoading(true);

    try {
      await authService.register({
        email: formData.email,
        password: formData.password,
        nickname: formData.username,
      });
      trackEvent('sign_up', { method: 'email' });
      trackSignUpComplete();

      // 자동 로그인 시도
      try {
        await authService.login({ email: formData.email, password: formData.password });
        toast.success('회원가입이 완료되었습니다!');
        navigate(destination);
      } catch (loginErr) {
        logError('Register.autoLogin', loginErr);
        toast.success('회원가입이 완료되었습니다! 로그인해주세요.');
        navigate(authLink('/login', destination));
      }
    } catch (err) {
      logError('Register.handleSubmit', err);
      const errorMsg = getErrorMessage(err);
      toast.error(errorMsg);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const fadeInUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5 },
  };

  const getCheckButtonStyle = (field: 'email' | 'username') => {
    const state = duplicateCheck[field];
    if (state.checked && state.available) return 'bg-success hover:bg-[#357A50]';
    if (state.checked && !state.available) return 'bg-danger hover:bg-[#9C3A31]';
    return 'bg-primary-500 hover:bg-primary-700';
  };

  const getCheckButtonText = (field: 'email' | 'username') => {
    const state = duplicateCheck[field];
    if (state.loading) return '확인 중...';
    if (state.checked) return state.available ? '사용가능' : '중복됨';
    return '중복확인';
  };

  const validationBorder = (valid: boolean | undefined) => {
    if (valid === undefined) return 'border-transparent dark:border-gray-700';
    return valid ? 'border-success' : 'border-danger';
  };

  return (
    <div className="min-h-screen flex bg-white dark:bg-[#0a0a0b]">
      {/* Left photo panel */}
      <div className="relative hidden lg:flex lg:w-[46%] flex-col justify-between p-12 overflow-hidden bg-ink bg-[linear-gradient(160deg,#2A1BC7_0%,#4A3AFF_55%,#101014_130%)]">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(at 80% 15%, rgba(142,123,255,0.5) 0px, transparent 45%), radial-gradient(at 15% 85%, rgba(16,16,20,0.6) 0px, transparent 55%)',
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
          <div className="h-32 rounded-xl bg-[linear-gradient(135deg,#ECEBFF_0%,#F5F4F1_60%,#FDF3E4_100%)] flex items-center justify-center">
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
              to={authLink('/login', destination)}
              className="h-[42px] px-5 inline-flex items-center text-sm font-bold text-ink dark:text-gray-900 bg-sand-200 dark:bg-white rounded-xl hover:bg-sand-300 dark:hover:bg-gray-100 transition-all"
            >
              Login
            </Link>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 pb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-[480px]"
          >
            <div className="bg-white dark:bg-gray-900 rounded-[20px] p-8 md:p-10 shadow-[0_10px_30px_rgba(16,16,20,0.06)] dark:border dark:border-gray-800">
              <motion.div {...fadeInUp} className="mb-8">
                <h1 className="text-[30px] font-extrabold tracking-tight text-ink dark:text-white mb-2">
                  회원가입
                </h1>
                <p className="text-[#4A4A55] dark:text-gray-400">
                  여행 동반자와 함께할 모험을 시작하세요
                </p>
              </motion.div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 p-4 bg-[#FBF0EF] dark:bg-red-900/20 border border-[#F0D6D3] dark:border-red-800 rounded-[13px] mb-6"
                >
                  <svg
                    className="w-5 h-5 text-danger flex-shrink-0"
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

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Username Field */}
                <motion.div {...fadeInUp} transition={{ delay: 0.15 }}>
                  <label htmlFor="username" className={labelClass}>
                    닉네임
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        id="username"
                        name="username"
                        value={formData.username}
                        onChange={handleChange}
                        onBlur={() => handleBlur('username')}
                        placeholder="한글, 영문, 숫자 가능 (2-20자)"
                        required
                        className={`${inputBaseClass} ${
                          touched.username
                            ? validationBorder(validation.username)
                            : 'border-transparent dark:border-gray-700'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={checkUsernameDuplicate}
                      disabled={!formData.username || duplicateCheck.username.loading}
                      className={`px-4 h-12 text-white text-sm font-bold rounded-[13px] transition-all disabled:opacity-50 disabled:cursor-not-allowed ${getCheckButtonStyle('username')}`}
                    >
                      {getCheckButtonText('username')}
                    </button>
                  </div>
                  {touched.username && !validation.username && (
                    <p className="mt-1 text-xs text-danger">
                      한글, 영문, 숫자, 밑줄만 사용 (2-20자)
                    </p>
                  )}
                  {duplicateCheck.username.checked && duplicateCheck.username.available && (
                    <p className="mt-1 text-xs text-success">사용 가능한 닉네임입니다</p>
                  )}
                </motion.div>

                {/* Email Field */}
                <motion.div {...fadeInUp} transition={{ delay: 0.2 }}>
                  <label htmlFor="email" className={labelClass}>
                    이메일
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="email"
                        id="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        onBlur={() => handleBlur('email')}
                        placeholder="your@email.com"
                        required
                        className={`${inputBaseClass} ${
                          touched.email
                            ? validationBorder(validation.email)
                            : 'border-transparent dark:border-gray-700'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={checkEmailDuplicate}
                      disabled={!formData.email || duplicateCheck.email.loading}
                      className={`px-4 h-12 text-white text-sm font-bold rounded-[13px] transition-all disabled:opacity-50 disabled:cursor-not-allowed ${getCheckButtonStyle('email')}`}
                    >
                      {getCheckButtonText('email')}
                    </button>
                  </div>
                  {touched.email && !validation.email && (
                    <p className="mt-1 text-xs text-danger">올바른 이메일 형식을 입력해주세요</p>
                  )}
                  {duplicateCheck.email.checked && duplicateCheck.email.available && (
                    <p className="mt-1 text-xs text-success">사용 가능한 이메일입니다</p>
                  )}
                </motion.div>

                {/* Password Field */}
                <motion.div {...fadeInUp} transition={{ delay: 0.25 }}>
                  <label htmlFor="password" className={labelClass}>
                    비밀번호
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      onBlur={() => handleBlur('password')}
                      placeholder="영문 대소문자, 숫자, 특수문자 포함 8-20자"
                      required
                      className={`${inputBaseClass} pr-12 ${
                        touched.password
                          ? validationBorder(validation.password)
                          : 'border-transparent dark:border-gray-700'
                      }`}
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
                  {formData.password && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 flex gap-1">
                        {[1, 2, 3].map(level => (
                          <div
                            key={level}
                            className={`h-1.5 flex-1 rounded-full transition-all ${
                              passwordStrength.level >= level
                                ? passwordStrength.color
                                : 'bg-[#EDECE8] dark:bg-gray-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          passwordStrength.level === 1
                            ? 'text-danger'
                            : passwordStrength.level === 2
                              ? 'text-rarity-legendary'
                              : 'text-success'
                        }`}
                      >
                        {passwordStrength.text}
                      </span>
                    </div>
                  )}
                </motion.div>

                {/* Confirm Password Field */}
                <motion.div {...fadeInUp} transition={{ delay: 0.3 }}>
                  <label htmlFor="confirmPassword" className={labelClass}>
                    비밀번호 확인
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      id="confirmPassword"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      onBlur={() => handleBlur('confirmPassword')}
                      placeholder="비밀번호를 다시 입력하세요"
                      required
                      className={`${inputBaseClass} pr-12 ${
                        touched.confirmPassword && formData.confirmPassword
                          ? validationBorder(validation.confirmPassword)
                          : 'border-transparent dark:border-gray-700'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-[#9A9AA4] hover:text-ink dark:hover:text-gray-300 transition-colors"
                    >
                      {showConfirmPassword ? (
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
                  {touched.confirmPassword &&
                    !validation.confirmPassword &&
                    formData.confirmPassword && (
                      <p className="mt-1 text-xs text-danger">비밀번호가 일치하지 않습니다</p>
                    )}
                  {validation.confirmPassword && formData.confirmPassword && (
                    <p className="mt-1 text-xs text-success">비밀번호가 일치합니다</p>
                  )}
                </motion.div>

                <motion.button
                  {...fadeInUp}
                  transition={{ delay: 0.35 }}
                  type="submit"
                  disabled={loading}
                  className="w-full h-14 mt-2 bg-primary-500 text-white font-extrabold rounded-[15px] hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-[0_8px_22px_rgba(74,58,255,0.3)] flex items-center justify-center gap-2"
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
                      <span>서버 연결 및 가입 중...</span>
                    </>
                  ) : (
                    <span>회원가입</span>
                  )}
                </motion.button>
              </form>

              <motion.p
                {...fadeInUp}
                transition={{ delay: 0.45 }}
                className="mt-6 text-center text-sm text-[#74747F] dark:text-gray-400"
              >
                이미 계정이 있으신가요?{' '}
                <Link
                  to={authLink('/login', destination)}
                  className="font-bold text-primary-500 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 transition-colors"
                >
                  로그인
                </Link>
              </motion.p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Register;
