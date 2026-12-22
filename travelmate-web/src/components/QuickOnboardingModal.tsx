import React, { useState, useEffect, useCallback } from 'react';

export const QUICK_ONBOARDING_STORAGE_KEY = 'fryndo_quick_onboarding_v1';

export interface QuickOnboardingPreferences {
  completed: boolean;
  skipped?: boolean;
  destinations: string[];
  styles: string[];
  completedAt: string;
}

export interface QuickOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (preferences: QuickOnboardingPreferences) => void;
  onExploreGroups?: (query: string) => void;
  initialPreferences?: QuickOnboardingPreferences | null;
}

const DESTINATION_OPTIONS = [
  { label: '제주', icon: '🍊' },
  { label: '도쿄', icon: '🗼' },
  { label: '오사카', icon: '🐙' },
  { label: '부산', icon: '🌊' },
  { label: '강릉', icon: '☕' },
  { label: '방콕', icon: '🛕' },
  { label: '유럽', icon: '🏛️' },
  { label: '국내 어디든', icon: '🚗' },
] as const;

const STYLE_OPTIONS = [
  { label: '맛집 탐방', icon: '🍜', desc: '현지 로컬 맛집 도장깨기' },
  { label: '카페 투어', icon: '🧋', desc: '감성 카페·디저트 탐방' },
  { label: '인생샷 찍기', icon: '📸', desc: '스냅·풍경 사진 기록' },
  { label: '문화 체험', icon: '🎭', desc: '전시·유적·로컬 클래스' },
  { label: '산 좋아', icon: '⛰️', desc: '트레킹·오름·자연 힐링' },
  { label: '여행 중', icon: '🧳', desc: '즉흥·자유로운 일정' },
] as const;

export function getQuickOnboardingPreferences(): QuickOnboardingPreferences | null {
  try {
    const raw = localStorage.getItem(QUICK_ONBOARDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuickOnboardingPreferences>;
    if (typeof parsed !== 'object' || parsed === null) return null;
    return {
      completed: Boolean(parsed.completed),
      skipped: Boolean(parsed.skipped),
      destinations: Array.isArray(parsed.destinations)
        ? parsed.destinations.filter((v): v is string => typeof v === 'string')
        : [],
      styles: Array.isArray(parsed.styles)
        ? parsed.styles.filter((v): v is string => typeof v === 'string')
        : [],
      completedAt: typeof parsed.completedAt === 'string' ? parsed.completedAt : '',
    };
  } catch {
    return null;
  }
}

export function hasCompletedQuickOnboarding(): boolean {
  const prefs = getQuickOnboardingPreferences();
  return Boolean(prefs?.completed);
}

function saveQuickOnboardingPreferences(prefs: QuickOnboardingPreferences): void {
  try {
    localStorage.setItem(QUICK_ONBOARDING_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // 스토리지 접근 불가 환경에서는 무시
  }
}

const QuickOnboardingModal: React.FC<QuickOnboardingModalProps> = ({
  isOpen,
  onClose,
  onComplete,
  onExploreGroups,
  initialPreferences,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedDestinations, setSelectedDestinations] = useState<string[]>([]);
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const saved = initialPreferences ?? getQuickOnboardingPreferences();
    setSelectedDestinations(saved?.destinations ?? []);
    setSelectedStyles(saved?.styles ?? []);
    setStep(1);
  }, [isOpen, initialPreferences]);

  const handleDismiss = useCallback(() => {
    const existing = getQuickOnboardingPreferences();
    if (!existing?.completed) {
      saveQuickOnboardingPreferences({
        completed: true,
        skipped: true,
        destinations: selectedDestinations,
        styles: selectedStyles,
        completedAt: new Date().toISOString(),
      });
    }
    onClose();
  }, [onClose, selectedDestinations, selectedStyles]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleDismiss();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleDismiss]);

  if (!isOpen) return null;

  const toggleDestination = (label: string) => {
    setSelectedDestinations(prev =>
      prev.includes(label) ? prev.filter(item => item !== label) : [...prev, label]
    );
  };

  const toggleStyle = (label: string) => {
    setSelectedStyles(prev =>
      prev.includes(label) ? prev.filter(item => item !== label) : [...prev, label]
    );
  };

  const buildPreferences = (): QuickOnboardingPreferences => ({
    completed: true,
    skipped: false,
    destinations: selectedDestinations,
    styles: selectedStyles,
    completedAt: new Date().toISOString(),
  });

  const buildGroupSearchQuery = (): string => {
    const specificDestination = selectedDestinations.find(d => d !== '국내 어디든');
    if (specificDestination) return specificDestination;
    if (selectedStyles.length > 0 && selectedStyles[0] !== '여행 중') {
      return selectedStyles[0];
    }
    return '';
  };

  const handleFinishExploreMates = () => {
    const prefs = buildPreferences();
    saveQuickOnboardingPreferences(prefs);
    onComplete(prefs);
  };

  const handleFinishExploreGroups = () => {
    const prefs = buildPreferences();
    saveQuickOnboardingPreferences(prefs);
    onComplete(prefs);
    if (onExploreGroups) {
      onExploreGroups(buildGroupSearchQuery());
    }
  };

  const stepMeta: Record<1 | 2 | 3, { badge: string; title: string; subtitle: string }> = {
    1: {
      badge: '1/3 · 30초면 끝나요',
      title: '어디로 떠나고 싶나요?',
      subtitle: '관심 있는 여행지를 모두 골라주세요. 딱 맞는 동행 그룹을 찾아드릴게요.',
    },
    2: {
      badge: '2/3 · 30초면 끝나요',
      title: '어떤 여행 스타일인가요?',
      subtitle: '비슷한 취향의 메이트일수록 매칭 점수가 높아져요.',
    },
    3: {
      badge: '3/3 · 30초면 끝나요',
      title: '완료! 맞춤 동행 준비 끝',
      subtitle: '선택하신 취향으로 바로 동행 그룹과 주변 메이트를 만나보세요.',
    },
  };

  const currentMeta = stepMeta[step];
  const progressPercent = Math.round((step / 3) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-onboarding-title"
      aria-describedby="quick-onboarding-subtitle"
      onClick={handleDismiss}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header + Progress Bar */}
        <div className="px-6 pt-6 pb-4 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between gap-3 mb-3">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-200">
              {currentMeta.badge}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleDismiss}
                className="min-h-[44px] px-3 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
              >
                건너뛰기
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="온보딩 닫기"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <div
            className="w-full h-2 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={3}
            aria-label="온보딩 진행률"
          >
            <div
              className="h-full bg-gradient-to-r from-violet-600 to-pink-600 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <h2
            id="quick-onboarding-title"
            className="mt-4 text-2xl font-bold text-gray-900 dark:text-white"
          >
            {currentMeta.title}
          </h2>
          <p
            id="quick-onboarding-subtitle"
            className="mt-1 text-sm text-gray-600 dark:text-gray-300"
          >
            {currentMeta.subtitle}
          </p>
        </div>

        {/* Body */}
        <div className="px-6 py-6 max-h-[60vh] overflow-y-auto">
          {step === 1 && (
            <div className="grid grid-cols-2 gap-3" role="group" aria-label="희망 여행지 선택">
              {DESTINATION_OPTIONS.map(option => {
                const isSelected = selectedDestinations.includes(option.label);
                return (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleDestination(option.label)}
                    className={`min-h-[48px] px-4 py-3 rounded-2xl border-2 text-left font-semibold transition-all duration-200 flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                      isSelected
                        ? 'bg-violet-600 text-white border-violet-700 shadow-md dark:bg-violet-500 dark:border-violet-400'
                        : 'bg-gray-50 text-gray-900 border-gray-300 hover:bg-violet-50 hover:border-violet-400 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600 dark:hover:bg-gray-700'
                    }`}
                  >
                    <span className="text-xl" aria-hidden="true">
                      {option.icon}
                    </span>
                    <span className="text-sm sm:text-base">{option.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="group" aria-label="여행 스타일 선택">
              {STYLE_OPTIONS.map(option => {
                const isSelected = selectedStyles.includes(option.label);
                return (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleStyle(option.label)}
                    className={`min-h-[56px] px-4 py-3 rounded-2xl border-2 text-left transition-all duration-200 flex items-start gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                      isSelected
                        ? 'bg-violet-600 text-white border-violet-700 shadow-md dark:bg-violet-500 dark:border-violet-400'
                        : 'bg-gray-50 text-gray-900 border-gray-300 hover:bg-violet-50 hover:border-violet-400 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600 dark:hover:bg-gray-700'
                    }`}
                  >
                    <span className="text-2xl leading-none mt-0.5" aria-hidden="true">
                      {option.icon}
                    </span>
                    <div>
                      <div className="text-sm sm:text-base font-bold">{option.label}</div>
                      <div
                        className={`text-xs mt-0.5 ${
                          isSelected
                            ? 'text-violet-100'
                            : 'text-gray-600 dark:text-gray-300'
                        }`}
                      >
                        {option.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800">
                <div className="text-xs font-bold uppercase tracking-wide text-violet-800 dark:text-violet-200 mb-2">
                  선택한 여행지
                </div>
                <div className="flex flex-wrap gap-2">
                  {(selectedDestinations.length > 0 ? selectedDestinations : ['국내 어디든']).map(
                    dest => (
                      <span
                        key={dest}
                        className="px-3 py-1.5 rounded-full text-sm font-semibold bg-white text-violet-900 border border-violet-300 dark:bg-gray-900 dark:text-violet-200 dark:border-violet-700"
                      >
                        📍 {dest}
                      </span>
                    )
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-pink-50 dark:bg-pink-950/30 border border-pink-200 dark:border-pink-800">
                <div className="text-xs font-bold uppercase tracking-wide text-pink-800 dark:text-pink-200 mb-2">
                  선택한 여행 스타일
                </div>
                <div className="flex flex-wrap gap-2">
                  {(selectedStyles.length > 0 ? selectedStyles : ['여행 중']).map(style => (
                    <span
                      key={style}
                      className="px-3 py-1.5 rounded-full text-sm font-semibold bg-white text-pink-900 border border-pink-300 dark:bg-gray-900 dark:text-pink-200 dark:border-pink-700"
                    >
                      ✨ {style}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-gray-50 dark:bg-gray-950/60 border-t border-gray-200 dark:border-gray-800">
          {step < 3 ? (
            <div className="flex items-center justify-between gap-3">
              {step === 2 ? (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-sm bg-white text-gray-800 border border-gray-300 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600 dark:hover:bg-gray-700 transition-colors"
                >
                  이전
                </button>
              ) : (
                <div className="text-xs text-gray-600 dark:text-gray-400">
                  복수 선택 가능 · {selectedDestinations.length}개 선택됨
                </div>
              )}

              <button
                type="button"
                onClick={() => setStep(step === 1 ? 2 : 3)}
                className="min-h-[44px] px-6 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-violet-600 to-pink-600 text-white shadow-md hover:shadow-lg transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900"
              >
                다음
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleFinishExploreGroups}
                className="flex-1 min-h-[48px] px-5 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-violet-600 to-pink-600 text-white shadow-md hover:shadow-lg transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900"
              >
                맞춤 그룹 보러가기
              </button>
              <button
                type="button"
                onClick={handleFinishExploreMates}
                className="flex-1 min-h-[48px] px-5 py-3 rounded-xl font-bold text-sm bg-white text-gray-900 border border-gray-300 hover:bg-gray-100 dark:bg-gray-800 dark:text-white dark:border-gray-600 dark:hover:bg-gray-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900"
              >
                주변 메이트 찾기
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuickOnboardingModal;
