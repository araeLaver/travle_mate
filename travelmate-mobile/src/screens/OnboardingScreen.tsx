/**
 * First-launch onboarding carousel (shown once).
 * 코스 고르기 → 카카오맵으로 출발 → 현장 GPS 배지 인증
 *
 * Rendered as a full-screen overlay above the navigator (see AppNavigator), so
 * deep links and the auth stack keep working underneath it.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  BackHandler,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';
import { Button } from '../components/ui';

export interface OnboardingSlide {
  key: string;
  emoji: string;
  step: string;
  title: string;
  description: string;
}

export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    key: 'pick-course',
    emoji: '🧭',
    step: 'STEP 1',
    title: '코스 고르기',
    description: '취향과 위치에 맞춘 추천 코스를 둘러보고\n마음에 드는 코스를 골라보세요.',
  },
  {
    key: 'kakao-map',
    emoji: '🗺️',
    step: 'STEP 2',
    title: '카카오맵으로 출발',
    description: '코스의 장소를 카카오맵 길찾기로 바로 열어\n헤매지 않고 출발할 수 있어요.',
  },
  {
    key: 'gps-badge',
    emoji: '🏅',
    step: 'STEP 3',
    title: '현장 GPS 배지 인증',
    description:
      '장소에 도착하면 GPS로 방문을 인증하고\n그곳에서만 받을 수 있는 배지를 모아보세요.',
  },
];

interface Props {
  onDone: () => void;
}

const OnboardingScreen: React.FC<Props> = ({ onDone }) => {
  const { theme } = useTheme();
  // tabActive = brand indigo with AA contrast in both light (#4F46E5) and dark (#A5B4FC)
  const { colors, radii, layout } = theme;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);

  const lastIndex = ONBOARDING_SLIDES.length - 1;
  const isLast = index === lastIndex;

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(lastIndex, next));
      scrollRef.current?.scrollTo({ x: clamped * width, animated: true });
      setIndex(clamped);
    },
    [lastIndex, width],
  );

  // Android hardware back: go to previous slide instead of acting on the
  // navigator hidden underneath the overlay.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index > 0) {
        goTo(index - 1);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [index, goTo]);

  // Keep the current slide aligned after rotation / window resize.
  useEffect(() => {
    scrollRef.current?.scrollTo({ x: index * width, animated: false });
  }, [width]);

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
    if (next !== index) setIndex(Math.max(0, Math.min(lastIndex, next)));
  };

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.container,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
      accessibilityViewIsModal
      testID="onboarding-screen"
    >
      <View style={styles.topBar}>
        <Text style={[styles.brand, { color: colors.tabActive }]}>Fryndo</Text>
        {!isLast ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="온보딩 건너뛰기"
            accessibilityHint="소개를 건너뛰고 바로 앱을 시작합니다"
            onPress={onDone}
            hitSlop={layout.hitSlop}
            style={styles.skipButton}
            testID="onboarding-skip"
          >
            <Text style={[styles.skipText, { color: colors.textSecondary }]}>건너뛰기</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.skipButton} />
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumEnd}
        bounces={false}
        style={styles.pager}
      >
        {ONBOARDING_SLIDES.map((slide, i) => (
          <View
            key={slide.key}
            style={[styles.slide, { width }]}
            accessible
            accessibilityLabel={`${i + 1} / ${ONBOARDING_SLIDES.length} 단계, ${slide.title}. ${slide.description.replace(/\n/g, ' ')}`}
          >
            <View
              style={[
                styles.illustration,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primaryBorder,
                },
              ]}
            >
              <Text style={styles.emoji} importantForAccessibility="no">
                {slide.emoji}
              </Text>
            </View>
            <Text style={[styles.step, { color: colors.tabActive }]}>{slide.step}</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{slide.title}</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {slide.description}
            </Text>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <View
          style={styles.dots}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`${ONBOARDING_SLIDES.length}단계 중 ${index + 1}단계`}
        >
          {ONBOARDING_SLIDES.map((slide, i) => (
            <View
              key={slide.key}
              style={[
                styles.dot,
                {
                  backgroundColor: i === index ? colors.primary : colors.borderStrong,
                  width: i === index ? 22 : 8,
                  borderRadius: radii.full,
                },
              ]}
            />
          ))}
        </View>

        <Button
          title={isLast ? '시작하기' : '다음'}
          onPress={isLast ? onDone : () => goTo(index + 1)}
          size="lg"
          fullWidth
          accessibilityLabel={isLast ? '시작하기, 온보딩 완료' : `다음, ${index + 2}단계로 이동`}
          testID={isLast ? 'onboarding-start' : 'onboarding-next'}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    zIndex: 2000,
    elevation: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  brand: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  skipButton: {
    minHeight: 44,
    minWidth: 64,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 15,
    fontWeight: '600',
  },
  pager: {
    flex: 1,
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  illustration: {
    width: 168,
    height: 168,
    borderRadius: 84,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  emoji: {
    fontSize: 72,
  },
  step: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 12,
    textAlign: 'center',
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: 24,
    gap: 20,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
  },
});

export default OnboardingScreen;
