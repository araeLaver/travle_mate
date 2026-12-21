import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UserGroupIcon,
  ChatBubbleLeftRightIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SparklesIcon,
  ArrowRightIcon,
  GlobeAltIcon,
  UserPlusIcon,
  ClockIcon,
  Bars3Icon,
  XMarkIcon,
  CheckBadgeIcon,
} from '@heroicons/react/24/outline';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { useTutorial } from '../contexts/TutorialContext';
import { cn } from '../lib/utils';
import AdBanner from '../components/ads/AdBanner';

const navItems = [
  { label: '소개', path: '/about' },
  { label: '기능', path: '/features' },
  { label: '그룹', path: '/groups' },
];

const footerItems = [
  { label: '소개', path: '/about' },
  { label: '기능', path: '/features' },
  { label: '그룹', path: '/groups' },
  { label: '로그인', path: '/login' },
  { label: '회원가입', path: '/register' },
];

const HERO_BG =
  'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1920&q=80';
const CTA_BG =
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=80';
const STATS_BG =
  'https://images.unsplash.com/photo-1488085061387-422e29b40080?auto=format&fit=crop&w=1920&q=80';

const trustHighlights = [
  { value: '10,000+', label: '활동 중인 여행자' },
  { value: '95%', label: '동반자 매칭 만족도' },
  { value: '50+ 국가', label: '실시간 여행 그룹' },
];

const Home: React.FC = () => {
  const { startTutorial } = useTutorial();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fadeInUp = {
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.55, ease: 'easeOut' as const },
  };

  return (
    <div className="min-h-screen bg-[#fafafa] dark:bg-[#0a0a0b] overflow-x-hidden">
      {/* Navigation */}
      <nav aria-label="주요 내비게이션" className="fixed top-0 w-full z-50">
        <div className="mx-3 sm:mx-4 mt-3 sm:mt-4">
          <div className="max-w-6xl mx-auto bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 dark:border-gray-700/80 shadow-lg shadow-gray-900/5 dark:shadow-black/30">
            <div className="flex items-center justify-between h-16 px-4 sm:px-6">
              <Link
                to="/"
                className="flex items-center gap-2.5 sm:gap-3 group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
              >
                <Logo
                  variant="gradient"
                  size="md"
                  className="group-hover:scale-105 transition-transform duration-300"
                />
                <span className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">
                  Fryndo
                </span>
              </Link>

              <div className="hidden md:flex items-center gap-1">
                {navItems.map(item => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-200 hover:text-violet-700 dark:hover:text-violet-300 hover:bg-violet-50/80 dark:hover:bg-gray-800 rounded-xl transition-all duration-200"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                <ThemeToggle />
                <Link
                  to="/login"
                  className="hidden md:inline-flex items-center justify-center min-h-[40px] px-4 py-2 text-sm font-semibold text-gray-800 dark:text-gray-200 hover:text-violet-700 dark:hover:text-violet-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
                >
                  로그인
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center min-h-[40px] px-4 sm:px-5 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-600 rounded-xl transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5"
                >
                  무료 시작
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(prev => !prev)}
                  aria-label={mobileMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
                  aria-expanded={mobileMenuOpen}
                  aria-controls="mobile-nav-menu"
                  className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  {mobileMenuOpen ? (
                    <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                  ) : (
                    <Bars3Icon className="h-6 w-6" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Mobile Dropdown Menu */}
            <AnimatePresence>
              {mobileMenuOpen && (
                <motion.div
                  id="mobile-nav-menu"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="md:hidden overflow-hidden border-t border-gray-200/80 dark:border-gray-700/80"
                >
                  <div className="px-4 py-3 space-y-1">
                    {navItems.map(item => (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center min-h-[44px] px-4 py-2.5 text-base font-semibold text-gray-800 dark:text-gray-100 hover:bg-violet-50 dark:hover:bg-gray-800 hover:text-violet-700 dark:hover:text-violet-300 rounded-xl transition-colors"
                      >
                        {item.label}
                      </Link>
                    ))}
                    <div className="pt-2 mt-2 border-t border-gray-200 dark:border-gray-700 grid grid-cols-2 gap-2">
                      <Link
                        to="/login"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center justify-center min-h-[44px] px-4 py-2.5 text-sm font-semibold text-gray-800 dark:text-gray-100 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl transition-colors"
                      >
                        로그인
                      </Link>
                      <Link
                        to="/register"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center justify-center min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-xl transition-colors"
                      >
                        무료로 시작하기
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main id="main-content">
        {/* Hero Section */}
        <section className="relative pt-32 pb-16 sm:pt-40 sm:pb-24 md:pt-44 md:pb-28 min-h-[90vh] flex items-center">
          {/* Background Image + High-Contrast Scrim */}
          <div className="absolute inset-0" aria-hidden="true">
            <img src={HERO_BG} alt="" className="w-full h-full object-cover" loading="eager" />
            <div className="absolute inset-0 bg-gradient-to-b from-white/[0.92] via-white/[0.86] to-[#fafafa] dark:from-[#0a0a0b]/[0.90] dark:via-[#0a0a0b]/[0.84] dark:to-[#0a0a0b]" />
          </div>

          <div className="container-custom relative z-10">
            <div className="max-w-4xl mx-auto text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45 }}
                className="inline-flex items-center gap-2.5 px-4 py-2 bg-white/95 dark:bg-gray-900/90 backdrop-blur-md rounded-full shadow-sm border border-violet-200/80 dark:border-violet-700/60 mb-7"
              >
                <span className="flex h-2.5 w-2.5 relative" aria-hidden="true">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <span className="text-sm font-semibold text-gray-800 dark:text-gray-100 keep-all">
                  AI 취향 매칭으로 검증된 여행 동반자 찾기
                </span>
              </motion.div>

              <motion.h1
                {...fadeInUp}
                className="text-4xl sm:text-6xl md:text-7xl lg:text-[5rem] font-extrabold tracking-tight leading-[1.12] mb-6 keep-all"
              >
                <span className="text-gray-950 dark:text-white">혼자보다 즐거운 여정,</span>
                <br />
                <span className="bg-gradient-to-r from-violet-700 via-purple-700 to-pink-600 dark:from-violet-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                  나만의 여행 동반자 찾기
                </span>
              </motion.h1>

              <motion.p
                {...fadeInUp}
                transition={{ delay: 0.1 }}
                className="text-base sm:text-lg md:text-xl text-gray-700 dark:text-gray-300 max-w-2xl mx-auto mb-9 leading-relaxed keep-all font-medium"
              >
                여행 스타일·일정·예산이 딱 맞는 동행을 AI가 추천해 드립니다. 실시간 채팅부터
                목적지별 그룹 합류까지, 1분 만에 다음 여행을 함께 시작하세요.
              </motion.p>

              {/* Primary & Secondary CTAs */}
              <motion.div
                {...fadeInUp}
                transition={{ delay: 0.2 }}
                className="flex flex-col sm:flex-row gap-3.5 sm:gap-4 justify-center items-stretch sm:items-center"
              >
                <Link
                  to="/register"
                  className="group inline-flex items-center justify-center gap-2.5 min-h-[54px] px-8 py-4 text-base font-bold text-white bg-gradient-to-r from-violet-600 to-purple-600 rounded-2xl hover:from-violet-700 hover:to-purple-700 transition-all duration-300 shadow-lg shadow-violet-600/30 hover:shadow-xl hover:shadow-violet-600/35 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900"
                >
                  무료로 시작하기
                  <ArrowRightIcon
                    className="h-5 w-5 group-hover:translate-x-1 transition-transform"
                    aria-hidden="true"
                  />
                </Link>
                <button
                  type="button"
                  onClick={startTutorial}
                  className="inline-flex items-center justify-center gap-2 min-h-[54px] px-8 py-4 text-base font-bold text-gray-900 dark:text-white bg-white dark:bg-gray-900 border-2 border-gray-300 dark:border-gray-600 rounded-2xl hover:border-violet-500 dark:hover:border-violet-400 hover:bg-violet-50/50 dark:hover:bg-gray-800 shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 tutorial-guest-mode-btn"
                >
                  둘러보기
                </button>
              </motion.div>

              {/* First-Screen Trust Metrics */}
              <motion.div
                {...fadeInUp}
                transition={{ delay: 0.3 }}
                className="mt-10 sm:mt-12 inline-grid grid-cols-3 gap-4 sm:gap-8 px-5 sm:px-8 py-4 bg-white/90 dark:bg-gray-900/85 backdrop-blur-md rounded-2xl border border-gray-200/90 dark:border-gray-700/80 shadow-md shadow-gray-900/5 dark:shadow-black/25"
              >
                {trustHighlights.map((item, idx) => (
                  <div
                    key={item.label}
                    className={cn(
                      'text-center px-1 sm:px-2',
                      idx !== 0 && 'border-l border-gray-200 dark:border-gray-700 pl-4 sm:pl-8'
                    )}
                  >
                    <div className="text-lg sm:text-2xl font-extrabold text-gray-950 dark:text-white">
                      {item.value}
                    </div>
                    <div className="text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mt-0.5 keep-all">
                      {item.label}
                    </div>
                  </div>
                ))}
              </motion.div>

              <motion.div
                {...fadeInUp}
                transition={{ delay: 0.35 }}
                className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CheckBadgeIcon
                    className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  가입비 무료 · 1분 시작
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheckIcon
                    className="h-4 w-4 text-violet-600 dark:text-violet-400"
                    aria-hidden="true"
                  />
                  프로필 검증 &amp; 안전 신고 시스템
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ChatBubbleLeftRightIcon
                    className="h-4 w-4 text-cyan-600 dark:text-cyan-400"
                    aria-hidden="true"
                  />
                  로그인 없이 둘러보기 가능
                </span>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Features Bento Grid */}
        <section className="py-20 md:py-28 relative">
          <div className="container-custom">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-14"
            >
              <span className="inline-block px-4 py-1.5 bg-violet-100 dark:bg-violet-900/50 text-violet-800 dark:text-violet-200 border border-violet-200/80 dark:border-violet-700/60 rounded-full text-sm font-semibold mb-4">
                주요 기능
              </span>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-gray-950 dark:text-white mb-4 keep-all">
                동반자 매칭에 필요한 모든 것
              </h2>
              <p className="text-base sm:text-lg text-gray-700 dark:text-gray-300 max-w-2xl mx-auto keep-all">
                취향 분석부터 실시간 대화, 현지 합류까지 한 곳에서 안전하게 해결하세요
              </p>
            </motion.div>

            {/* Bento Grid */}
            <div className="bento-grid">
              {/* Large Card - Smart Matching */}
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                className="bento-item bento-lg relative bg-gradient-to-br from-violet-700 via-purple-700 to-indigo-800 text-white flex flex-col justify-between overflow-hidden shadow-lg shadow-violet-900/15 group"
              >
                <div
                  className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:scale-150 transition-transform duration-700"
                  aria-hidden="true"
                />
                <div className="relative z-10">
                  <div className="w-14 h-14 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center mb-6 border border-white/20">
                    <SparklesIcon className="h-7 w-7 text-white" aria-hidden="true" />
                  </div>
                  <h3 className="text-2xl md:text-3xl font-bold text-white mb-3 keep-all">
                    AI 스마트 매칭
                  </h3>
                  <p className="text-white/95 text-base md:text-lg max-w-sm leading-relaxed keep-all">
                    관심사, 여행 속도, 예산, 일정까지 분석해 가장 잘 맞는 동반자를 우선 추천합니다.
                  </p>
                </div>
                <div className="relative z-10 mt-6 pt-4 border-t border-white/20">
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-3" aria-hidden="true">
                      {[
                        'from-pink-400 to-rose-500',
                        'from-sky-400 to-cyan-500',
                        'from-emerald-400 to-teal-500',
                      ].map((g, i) => (
                        <div
                          key={i}
                          className={cn(
                            'w-10 h-10 rounded-full bg-gradient-to-br border-2 border-white shadow-sm',
                            g
                          )}
                        />
                      ))}
                    </div>
                    <span className="text-white text-sm font-semibold">
                      오늘 +2,500명 매칭 완료
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Chat Feature */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 }}
                className="bento-item bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm group hover:border-cyan-400 dark:hover:border-cyan-500 hover:shadow-md"
              >
                <div className="w-12 h-12 bg-cyan-100 dark:bg-cyan-900/40 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                  <ChatBubbleLeftRightIcon
                    className="h-6 w-6 text-cyan-700 dark:text-cyan-300"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-xl font-bold text-gray-950 dark:text-white mb-2">
                  실시간 채팅
                </h3>
                <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed keep-all">
                  읽음 확인과 위치 공유로 여행 일정을 즉시 조율하세요.
                </p>
              </motion.div>

              {/* Location Feature */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.15 }}
                className="bento-item bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm group hover:border-rose-400 dark:hover:border-rose-500 hover:shadow-md"
              >
                <div className="w-12 h-12 bg-rose-100 dark:bg-rose-900/40 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                  <MapPinIcon
                    className="h-6 w-6 text-rose-700 dark:text-rose-300"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-xl font-bold text-gray-950 dark:text-white mb-2">
                  주변 여행자 탐색
                </h3>
                <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed keep-all">
                  현재 여행 중인 도시 근처의 동행 후보를 한눈에 확인합니다.
                </p>
              </motion.div>

              {/* Wide Card - Groups (High-Contrast Warm Gradient) */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 }}
                className="bento-item bento-wide bg-gradient-to-r from-orange-600 to-rose-600 text-white flex items-center justify-between gap-4 overflow-hidden shadow-lg shadow-orange-900/15"
              >
                <div className="relative z-10">
                  <h3 className="text-xl md:text-2xl font-bold text-white mb-2">
                    목적지별 여행 그룹
                  </h3>
                  <p className="text-white/95 text-sm md:text-base max-w-sm leading-relaxed keep-all">
                    같은 도시·날짜로 떠나는 소규모 그룹에 바로 합류하거나 직접 모집해보세요.
                  </p>
                </div>
                <div
                  className="shrink-0 w-16 h-16 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center border border-white/25"
                  aria-hidden="true"
                >
                  <UserGroupIcon className="h-9 w-9 text-white" />
                </div>
              </motion.div>

              {/* Verified Feature */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.25 }}
                className="bento-item bg-gradient-to-br from-emerald-700 to-teal-800 text-white shadow-lg shadow-emerald-900/15"
              >
                <div className="w-12 h-12 bg-white/20 backdrop-blur rounded-xl flex items-center justify-center mb-4 border border-white/20">
                  <ShieldCheckIcon className="h-6 w-6 text-white" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">검증된 커뮤니티</h3>
                <p className="text-white/95 text-sm leading-relaxed keep-all">
                  동행 리뷰와 프로필 인증으로 믿고 만날 수 있습니다.
                </p>
              </motion.div>

              {/* Global Feature */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 }}
                className="bento-item bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm group hover:border-violet-400 dark:hover:border-violet-500 hover:shadow-md"
              >
                <div className="w-12 h-12 bg-violet-100 dark:bg-violet-900/40 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                  <GlobeAltIcon
                    className="h-6 w-6 text-violet-700 dark:text-violet-300"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-xl font-bold text-gray-950 dark:text-white mb-2">
                  50+ 국가 커버
                </h3>
                <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed keep-all">
                  국내 주말 여행부터 유럽·아시아 장기 배낭여행까지 연결됩니다.
                </p>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Ad Banner */}
        <div className="container-custom py-6">
          <AdBanner adSlot="HOME_TOP" adFormat="horizontal" className="max-w-4xl mx-auto" />
        </div>

        {/* How It Works Section */}
        <section className="py-20 md:py-24 bg-gray-100/70 dark:bg-gray-900/60 border-y border-gray-200/70 dark:border-gray-800">
          <div className="container-custom">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-14"
            >
              <span className="inline-block px-4 py-1.5 bg-pink-100 dark:bg-pink-900/50 text-pink-800 dark:text-pink-200 border border-pink-200/80 dark:border-pink-700/60 rounded-full text-sm font-semibold mb-4">
                3단계로 시작
              </span>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-gray-950 dark:text-white mb-4 keep-all">
                이렇게 사용하세요
              </h2>
              <p className="text-base sm:text-lg text-gray-700 dark:text-gray-300 max-w-2xl mx-auto keep-all">
                복잡한 절차 없이 간단한 3단계로 나에게 맞는 동반자를 찾을 수 있습니다
              </p>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-7 max-w-5xl mx-auto">
              {[
                {
                  step: 'STEP 01',
                  icon: UserPlusIcon,
                  title: '취향 프로필 등록',
                  description:
                    '여행 스타일과 관심사를 간단히 선택하세요. 프로필이 자세할수록 매칭 정확도가 높아집니다.',
                  gradient: 'from-rose-600 to-pink-600',
                  bgColor: 'bg-rose-100 dark:bg-rose-900/40',
                  textColor: 'text-rose-700 dark:text-rose-300',
                },
                {
                  step: 'STEP 02',
                  icon: SparklesIcon,
                  title: '맞춤 동반자 추천',
                  description:
                    'AI가 여행지, 일정, 취향을 종합 분석해 나와 잘 맞는 동반자와 그룹을 추천합니다.',
                  gradient: 'from-violet-600 to-purple-600',
                  bgColor: 'bg-violet-100 dark:bg-violet-900/40',
                  textColor: 'text-violet-700 dark:text-violet-300',
                },
                {
                  step: 'STEP 03',
                  icon: ChatBubbleLeftRightIcon,
                  title: '채팅 후 함께 출발',
                  description:
                    '실시간 채팅으로 코스와 일정을 맞추고 그룹을 만들어 즐거운 모험을 시작하세요.',
                  gradient: 'from-cyan-600 to-blue-600',
                  bgColor: 'bg-cyan-100 dark:bg-cyan-900/40',
                  textColor: 'text-cyan-700 dark:text-cyan-300',
                },
              ].map((item, i) => (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.12 }}
                  className="relative"
                >
                  <div className="bg-white dark:bg-gray-800 rounded-3xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-xl hover:shadow-gray-900/5 dark:hover:shadow-black/30 transition-all duration-300 hover:-translate-y-1 text-center h-full">
                    {/* Step Badge */}
                    <div
                      className={cn(
                        'inline-flex items-center justify-center px-3.5 py-1 rounded-full bg-gradient-to-r text-white text-xs font-bold tracking-wider mb-6',
                        item.gradient
                      )}
                    >
                      {item.step}
                    </div>

                    {/* Icon */}
                    <div
                      className={cn(
                        'w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5',
                        item.bgColor
                      )}
                    >
                      <item.icon className={cn('h-8 w-8', item.textColor)} aria-hidden="true" />
                    </div>

                    <h3 className="text-xl font-bold text-gray-950 dark:text-white mb-3 keep-all">
                      {item.title}
                    </h3>
                    <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed keep-all">
                      {item.description}
                    </p>
                  </div>

                  {/* Connector Line (between cards) */}
                  {i < 2 && (
                    <div
                      className="hidden md:block absolute top-1/2 -right-4 w-8 border-t-2 border-dashed border-gray-400 dark:border-gray-600"
                      aria-hidden="true"
                    />
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="relative py-20 md:py-24 overflow-hidden">
          {/* Background Image */}
          <div className="absolute inset-0" aria-hidden="true">
            <img src={STATS_BG} alt="" className="w-full h-full object-cover" loading="lazy" />
            <div className="absolute inset-0 bg-gray-950/85 backdrop-blur-sm" />
          </div>

          <div className="container-custom relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-14"
            >
              <span className="inline-block px-4 py-1.5 bg-white/15 text-white border border-white/25 rounded-full text-sm font-semibold mb-4 backdrop-blur">
                신뢰 지표
              </span>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white mb-4 keep-all">
                숫자로 보는 Fryndo
              </h2>
              <p className="text-base sm:text-lg text-gray-200 max-w-2xl mx-auto keep-all">
                전 세계 여행자들이 이미 Fryndo에서 새로운 인연을 만들고 있습니다
              </p>
            </motion.div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 max-w-4xl mx-auto">
              {[
                { value: '50+', label: '연결된 여행 국가', icon: GlobeAltIcon },
                { value: '10,000+', label: '활동 중인 여행자', icon: UserGroupIcon },
                { value: '95%', label: '매칭 만족도', icon: SparklesIcon },
                { value: '24시간', label: '평균 첫 응답', icon: ClockIcon },
              ].map((stat, i) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="text-center"
                >
                  <div className="bg-white/[0.12] backdrop-blur-md rounded-2xl p-6 border border-white/20 hover:bg-white/[0.18] transition-colors h-full">
                    <stat.icon
                      className="h-8 w-8 text-violet-300 mx-auto mb-3.5"
                      aria-hidden="true"
                    />
                    <div className="text-3xl md:text-4xl font-extrabold text-white mb-1.5">
                      {stat.value}
                    </div>
                    <div className="text-sm text-gray-200 font-medium keep-all">{stat.label}</div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 md:py-24">
          <div className="container-custom">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="relative overflow-hidden rounded-[2rem] md:rounded-[2.5rem] p-10 sm:p-14 md:p-20 shadow-2xl shadow-violet-900/15"
            >
              {/* Background Image + High-Contrast Overlay */}
              <div className="absolute inset-0" aria-hidden="true">
                <img src={CTA_BG} alt="" className="w-full h-full object-cover" loading="lazy" />
                <div className="absolute inset-0 bg-gradient-to-br from-violet-700/[0.92] via-purple-700/[0.92] to-fuchsia-700/[0.92]" />
              </div>

              <div
                className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"
                aria-hidden="true"
              />
              <div
                className="absolute bottom-0 left-0 w-72 h-72 bg-pink-400/20 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2"
                aria-hidden="true"
              />

              <div className="relative z-10 text-center max-w-3xl mx-auto">
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white mb-5 keep-all leading-tight">
                  다음 여행을 함께할 동반자, 지금 만나보세요
                </h2>
                <p className="text-base sm:text-xl text-white/95 mb-10 max-w-xl mx-auto keep-all leading-relaxed">
                  매일 수천 명의 여행자가 취향이 통하는 동행을 찾고 있습니다. 무료 가입으로 바로
                  시작하세요.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center gap-2 min-h-[54px] px-8 py-4 text-base font-bold text-violet-700 bg-white rounded-2xl hover:bg-violet-50 transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-violet-700"
                  >
                    무료로 시작하기
                    <ArrowRightIcon className="h-5 w-5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={startTutorial}
                    className="inline-flex items-center justify-center gap-2 min-h-[54px] px-8 py-4 text-base font-bold text-white bg-white/15 backdrop-blur border-2 border-white/70 rounded-2xl hover:bg-white/25 transition-all duration-300 tutorial-guest-mode-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-violet-700"
                  >
                    둘러보기
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-12 bg-white dark:bg-gray-950 border-t border-gray-200 dark:border-gray-800">
        <div className="container-custom">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
              <Link to="/" className="flex items-center gap-2.5">
                <Logo variant="gradient" size="md" />
                <span className="text-xl font-bold text-gray-950 dark:text-white">Fryndo</span>
              </Link>
              <span
                className="hidden sm:inline text-gray-300 dark:text-gray-700"
                aria-hidden="true"
              >
                |
              </span>
              <span className="text-sm text-gray-700 dark:text-gray-300">
                취향이 맞는 여행 동반자 매칭 플랫폼
              </span>
            </div>

            <nav
              aria-label="푸터 링크"
              className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm"
            >
              {footerItems.map(item => (
                <Link
                  key={item.path}
                  to={item.path}
                  className="inline-flex items-center min-h-[40px] px-1 font-medium text-gray-700 dark:text-gray-300 hover:text-violet-700 dark:hover:text-violet-300 transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="text-sm font-medium text-gray-600 dark:text-gray-400">
              &copy; 2026 Fryndo. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
