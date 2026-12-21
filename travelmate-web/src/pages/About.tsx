import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UserGroupIcon,
  ChatBubbleLeftRightIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SparklesIcon,
  GlobeAltIcon,
  HeartIcon,
  RocketLaunchIcon,
  LightBulbIcon,
  ArrowRightIcon,
  Bars3Icon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import SEOHead from '../components/SEOHead';

const navItems = [
  { label: '소개', path: '/about' },
  { label: '기능', path: '/features' },
  { label: '그룹', path: '/groups' },
];

const footerItems = [
  { label: '소개', path: '/about' },
  { label: '로그인', path: '/login' },
  { label: '회원가입', path: '/register' },
  { label: '그룹', path: '/groups' },
];

const aboutJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Fryndo',
  applicationCategory: 'TravelApplication',
  operatingSystem: 'Web',
  url: 'https://fryndo.com',
  description:
    'Fryndo는 AI 기반 매칭 시스템으로 취향이 맞는 여행 동반자를 연결하는 플랫폼입니다. 50개 이상 국가, 10,000명 이상의 여행자 커뮤니티.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'KRW',
  },
  aggregateRating: {
    '@type': 'AggregateRating',
    ratingValue: '4.8',
    reviewCount: '1200',
  },
};

const About: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fadeInUp = {
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: 'easeOut' as const },
  };

  return (
    <div className="min-h-screen bg-[#fafafa] dark:bg-[#0a0a0b] overflow-x-hidden">
      <SEOHead
        title="Fryndo 소개 - 여행 동반자 매칭 플랫폼"
        description="Fryndo는 AI 기반 매칭으로 취향이 맞는 여행 동반자를 연결합니다. 50개 이상 국가, 10,000명 이상의 여행자와 함께 특별한 여행을 만들어보세요."
        canonical="https://fryndo.com/about"
        jsonLd={aboutJsonLd}
      />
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
                    aria-current={item.path === '/about' ? 'page' : undefined}
                    className={`px-4 py-2 text-sm font-semibold rounded-xl transition-all duration-200 ${
                      item.path === '/about'
                        ? 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/30'
                        : 'text-gray-700 dark:text-gray-200 hover:text-violet-700 dark:hover:text-violet-300 hover:bg-violet-50/80 dark:hover:bg-gray-800'
                    }`}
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
                  시작하기
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(prev => !prev)}
                  aria-label={mobileMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
                  aria-expanded={mobileMenuOpen}
                  aria-controls="about-mobile-nav-menu"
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
                  id="about-mobile-nav-menu"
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
                        aria-current={item.path === '/about' ? 'page' : undefined}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center min-h-[44px] px-4 py-2.5 text-base font-semibold rounded-xl transition-colors ${
                          item.path === '/about'
                            ? 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/30'
                            : 'text-gray-800 dark:text-gray-100 hover:bg-violet-50 dark:hover:bg-gray-800 hover:text-violet-700 dark:hover:text-violet-300'
                        }`}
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
                        시작하기
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </nav>

      <main id="main-content">
        {/* Hero Section */}
        <section className="relative pt-40 pb-20">
          <div className="absolute inset-0 gradient-mesh opacity-40 dark:opacity-20" />
          <div className="container-custom relative z-10">
            <div className="max-w-4xl mx-auto text-center">
              <motion.div {...fadeInUp}>
                <span className="inline-block px-4 py-1.5 bg-violet-100 dark:bg-violet-900/40 text-violet-800 dark:text-violet-200 rounded-full text-sm font-semibold mb-6">
                  Fryndo 소개
                </span>
              </motion.div>

              <motion.h1
                {...fadeInUp}
                transition={{ delay: 0.1 }}
                className="text-4xl md:text-6xl font-bold text-gray-900 dark:text-white mb-6"
              >
                여행의 즐거움을
                <br />
                <span className="bg-gradient-to-r from-violet-700 via-purple-700 to-pink-700 dark:from-violet-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                  함께 나누다
                </span>
              </motion.h1>

              <motion.p
                {...fadeInUp}
                transition={{ delay: 0.2 }}
                className="text-lg md:text-xl text-gray-700 dark:text-gray-200 max-w-2xl mx-auto leading-relaxed"
              >
                Fryndo는 혼자가 아닌 함께하는 여행의 가치를 믿습니다. 전 세계 여행자들과 연결되어
                특별한 여행 경험을 만들어보세요.
              </motion.p>
            </div>
          </div>
        </section>

        {/* Mission Section */}
        <section className="py-20">
          <div className="container-custom">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
              >
                <span className="inline-block px-4 py-1.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 rounded-full text-sm font-semibold mb-4">
                  미션
                </span>
                <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-6">
                  모든 여행자에게
                  <br />
                  완벽한 동반자를
                </h2>
                <p className="text-gray-700 dark:text-gray-200 mb-6 leading-relaxed">
                  Fryndo는 여행 스타일, 관심사, 일정이 맞는 여행 동반자를 찾아드립니다. AI 기반 매칭
                  시스템으로 최적의 여행 파트너를 추천받고, 실시간 채팅으로 소통하며, 함께 특별한
                  추억을 만들어보세요.
                </p>
                <div className="flex flex-wrap gap-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200">
                    <ShieldCheckIcon
                      className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>검증된 사용자</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200">
                    <GlobeAltIcon
                      className="h-5 w-5 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <span>50+ 국가</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200">
                    <UserGroupIcon
                      className="h-5 w-5 text-violet-600 dark:text-violet-400"
                      aria-hidden="true"
                    />
                    <span>10,000+ 여행자</span>
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                className="grid grid-cols-2 gap-4"
              >
                {[
                  {
                    icon: SparklesIcon,
                    title: 'AI 매칭',
                    desc: '취향에 맞는 동반자 추천',
                    bgClass: 'bg-violet-100 dark:bg-violet-900/40',
                    iconClass: 'text-violet-700 dark:text-violet-300',
                  },
                  {
                    icon: ChatBubbleLeftRightIcon,
                    title: '실시간 채팅',
                    desc: '즉시 소통 가능',
                    bgClass: 'bg-cyan-100 dark:bg-cyan-900/40',
                    iconClass: 'text-cyan-700 dark:text-cyan-300',
                  },
                  {
                    icon: MapPinIcon,
                    title: '위치 기반',
                    desc: '주변 여행자 찾기',
                    bgClass: 'bg-rose-100 dark:bg-rose-900/40',
                    iconClass: 'text-rose-700 dark:text-rose-300',
                  },
                  {
                    icon: HeartIcon,
                    title: '안전한 커뮤니티',
                    desc: '신뢰할 수 있는 환경',
                    bgClass: 'bg-emerald-100 dark:bg-emerald-900/40',
                    iconClass: 'text-emerald-700 dark:text-emerald-300',
                  },
                ].map((item, i) => (
                  <div
                    key={i}
                    className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-200 dark:border-gray-700 hover:shadow-lg transition-shadow"
                  >
                    <div
                      className={`w-10 h-10 ${item.bgClass} rounded-xl flex items-center justify-center mb-3`}
                    >
                      <item.icon className={`h-5 w-5 ${item.iconClass}`} aria-hidden="true" />
                    </div>
                    <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
                      {item.title}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-300">{item.desc}</p>
                  </div>
                ))}
              </motion.div>
            </div>
          </div>
        </section>

        {/* Values Section */}
        <section className="py-20 bg-gray-50 dark:bg-gray-900/50">
          <div className="container-custom">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-16"
            >
              <span className="inline-block px-4 py-1.5 bg-pink-100 dark:bg-pink-900/40 text-pink-800 dark:text-pink-200 rounded-full text-sm font-semibold mb-4">
                가치
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                Fryndo가 추구하는 가치
              </h2>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  icon: RocketLaunchIcon,
                  title: '모험',
                  desc: '새로운 장소, 새로운 사람, 새로운 경험. Fryndo와 함께라면 모든 여행이 모험이 됩니다.',
                  gradient: 'from-violet-600 to-purple-700',
                },
                {
                  icon: UserGroupIcon,
                  title: '연결',
                  desc: '전 세계 여행자들과 연결되어 문화를 나누고, 우정을 쌓고, 함께 성장합니다.',
                  gradient: 'from-cyan-600 to-blue-700',
                },
                {
                  icon: LightBulbIcon,
                  title: '발견',
                  desc: '혼자서는 몰랐던 숨겨진 명소, 로컬 맛집, 특별한 경험을 동반자와 함께 발견합니다.',
                  gradient: 'from-amber-600 to-orange-700',
                },
              ].map((value, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-white dark:bg-gray-800 rounded-3xl p-8 border border-gray-200 dark:border-gray-700 hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
                >
                  <div
                    className={`w-14 h-14 bg-gradient-to-br ${value.gradient} rounded-2xl flex items-center justify-center mb-6`}
                  >
                    <value.icon className="h-7 w-7 text-white" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
                    {value.title}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-300 leading-relaxed">{value.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20">
          <div className="container-custom">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-violet-700 via-purple-700 to-pink-700 p-12 md:p-16 text-center"
            >
              <div
                className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"
                aria-hidden="true"
              />
              <div
                className="absolute bottom-0 left-0 w-72 h-72 bg-pink-400/20 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2"
                aria-hidden="true"
              />

              <div className="relative z-10 max-w-2xl mx-auto">
                <h2 className="text-3xl md:text-5xl font-bold text-white mb-6">
                  지금 바로 시작하세요
                </h2>
                <p className="text-lg text-white/95 mb-8">
                  Fryndo와 함께 새로운 여행 동반자를 만나보세요.
                  <br />
                  무료로 시작할 수 있습니다.
                </p>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-8 py-4 text-base font-semibold text-violet-700 bg-white rounded-2xl hover:bg-gray-100 transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
                >
                  무료로 시작하기
                  <ArrowRightIcon className="h-5 w-5" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-12 border-t border-gray-200 dark:border-gray-800">
        <div className="container-custom">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <Logo variant="gradient" size="md" />
              <span className="text-xl font-bold text-gray-900 dark:text-white">Fryndo</span>
            </div>

            <div className="flex flex-wrap justify-center gap-6 text-sm">
              {footerItems.map(item => (
                <Link
                  key={item.path}
                  to={item.path}
                  className="min-h-[40px] inline-flex items-center px-1 font-medium text-gray-700 dark:text-gray-200 hover:text-violet-700 dark:hover:text-violet-300 transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="text-sm text-gray-600 dark:text-gray-300">&copy; 2026 Fryndo</div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default About;
