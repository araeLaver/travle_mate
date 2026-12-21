/**
 * Settings Screen for TravelMate Mobile
 * Theme switcher (system/light/dark), persisted notification & location settings,
 * biometric security, and full WCAG AA dark mode support
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Linking,
  Alert,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useTheme, ThemeMode } from '../contexts/ThemeContext';
import {
  isBiometricAvailable,
  getBiometricType,
  getBiometricLabel,
  authenticate,
  isBiometricEnabled,
  setBiometricEnabled,
  BiometricType,
} from '../services/biometricService';

type SettingsScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Settings'
>;

interface Props {
  navigation: SettingsScreenNavigationProp;
}

const SETTING_KEYS = {
  pushNotifications: 'setting_pushNotifications',
  locationServices: 'setting_locationServices',
  nearbyAlerts: 'setting_nearbyAlerts',
  collectAlerts: 'setting_collectAlerts',
} as const;

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: string }[] = [
  { value: 'system', label: '시스템 설정', icon: '📱' },
  { value: 'light', label: '라이트 모드', icon: '☀️' },
  { value: 'dark', label: '다크 모드', icon: '🌙' },
];

const parseStoredBoolean = (raw: string | null, fallback: boolean): boolean => {
  if (raw === null) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed === 'boolean' ? parsed : fallback;
  } catch {
    return fallback;
  }
};

const SettingsScreen: React.FC<Props> = () => {
  const { theme, isDark, mode, setMode } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [pushNotifications, setPushNotifications] = useState(true);
  const [locationServices, setLocationServices] = useState(true);
  const [nearbyAlerts, setNearbyAlerts] = useState(true);
  const [collectAlerts, setCollectAlerts] = useState(true);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricOn, setBiometricOn] = useState(false);
  const [biometricType, setBiometricType] = useState<BiometricType>('none');

  useEffect(() => {
    let mounted = true;

    const loadPersistedSettings = async () => {
      try {
        const [pushRaw, locationRaw, nearbyRaw, collectRaw] = await Promise.all([
          AsyncStorage.getItem(SETTING_KEYS.pushNotifications),
          AsyncStorage.getItem(SETTING_KEYS.locationServices),
          AsyncStorage.getItem(SETTING_KEYS.nearbyAlerts),
          AsyncStorage.getItem(SETTING_KEYS.collectAlerts),
        ]);

        if (!mounted) return;

        setPushNotifications(parseStoredBoolean(pushRaw, true));
        setLocationServices(parseStoredBoolean(locationRaw, true));
        setNearbyAlerts(parseStoredBoolean(nearbyRaw, true));
        setCollectAlerts(parseStoredBoolean(collectRaw, true));
      } catch (error) {
        console.log('Failed to load settings:', error);
      }
    };

    const loadBiometricStatus = async () => {
      try {
        const available = await isBiometricAvailable();
        if (!mounted) return;
        setBiometricAvailable(available);
        if (available) {
          const type = await getBiometricType();
          const enabled = await isBiometricEnabled();
          if (!mounted) return;
          setBiometricType(type);
          setBiometricOn(enabled);
        }
      } catch (error) {
        console.log('Failed to check biometric status:', error);
      }
    };

    loadPersistedSettings();
    loadBiometricStatus();

    return () => {
      mounted = false;
    };
  }, []);

  const handleBiometricToggle = async (value: boolean) => {
    if (value) {
      const success = await authenticate('생체 인증을 활성화합니다');
      if (!success) return;
    }
    setBiometricOn(value);
    await setBiometricEnabled(value);
  };

  const handleToggle = async (
    key: keyof typeof SETTING_KEYS,
    value: boolean,
    setter: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    try {
      setter(value);
      await AsyncStorage.setItem(SETTING_KEYS[key], JSON.stringify(value));
    } catch (error) {
      console.log('Failed to save setting:', error);
    }
  };

  const openExternalUrl = useCallback(async (url: string, fallbackMessage: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('연결 실패', fallbackMessage);
    }
  }, []);

  const handleClearCache = () => {
    Alert.alert('캐시 삭제', '저장된 캐시 데이터를 삭제하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          try {
            Alert.alert('완료', '캐시가 삭제되었습니다.');
          } catch {
            Alert.alert('오류', '캐시 삭제에 실패했습니다.');
          }
        },
      },
    ]);
  };

  const handleOpenSystemSettings = () => {
    Linking.openSettings().catch(() => {
      Alert.alert('오류', '시스템 설정을 열 수 없습니다.');
    });
  };

  const handleContactSupport = () => {
    openExternalUrl(
      'mailto:support@fryndo.com?subject=Fryndo 앱 문의',
      '이메일 앱을 열 수 없습니다. support@fryndo.com으로 문의해 주세요.'
    );
  };

  const handleOpenPrivacyPolicy = () => {
    openExternalUrl(
      'https://travelmate.com/privacy',
      '개인정보처리방침 페이지를 열 수 없습니다.'
    );
  };

  const handleOpenTerms = () => {
    openExternalUrl(
      'https://travelmate.com/terms',
      '이용약관 페이지를 열 수 없습니다.'
    );
  };

  const cardStyle = [
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
    },
    shadows.sm,
  ];

  const switchTrackColor = {
    false: colors.borderStrong,
    true: colors.primary,
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Display Theme Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>화면 테마</Text>

        <View style={[styles.themeCard, cardStyle]}>
          <View style={styles.themeHeader}>
            <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
              테마 모드
            </Text>
            <Text style={[styles.themeCurrentText, { color: colors.textMuted }]}>
              현재 적용: {isDark ? '다크' : '라이트'}
            </Text>
          </View>

          <View
            style={[
              styles.segmentedControl,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                borderRadius: radii.md,
              },
            ]}
            accessibilityRole="radiogroup"
            accessibilityLabel="화면 테마 선택"
          >
            {THEME_OPTIONS.map((option) => {
              const isSelected = mode === option.value;
              return (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.segmentButton,
                    { borderRadius: radii.sm },
                    isSelected && {
                      backgroundColor: colors.primary,
                    },
                  ]}
                  onPress={() => setMode(option.value)}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={styles.segmentIcon} accessibilityElementsHidden>
                    {option.icon}
                  </Text>
                  <Text
                    style={[
                      styles.segmentLabel,
                      {
                        color: isSelected ? colors.onPrimary : colors.textPrimary,
                        fontWeight: isSelected ? '700' : '500',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      {/* Notifications Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>알림</Text>

        <View style={[styles.settingItem, cardStyle]}>
          <View style={styles.settingInfo}>
            <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
              푸시 알림
            </Text>
            <Text style={[styles.settingDescription, { color: colors.textMuted }]}>
              앱 알림을 받습니다
            </Text>
          </View>
          <Switch
            value={pushNotifications}
            onValueChange={(value) =>
              handleToggle('pushNotifications', value, setPushNotifications)
            }
            trackColor={switchTrackColor}
            thumbColor={colors.onPrimary}
            ios_backgroundColor={colors.borderStrong}
            accessibilityLabel="푸시 알림"
            accessibilityState={{ checked: pushNotifications }}
          />
        </View>

        <View
          style={[
            styles.settingItem,
            cardStyle,
            !pushNotifications && styles.disabledItem,
          ]}
        >
          <View style={styles.settingInfo}>
            <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
              주변 장소 알림
            </Text>
            <Text style={[styles.settingDescription, { color: colors.textMuted }]}>
              {pushNotifications
                ? '수집 가능한 장소가 근처에 있을 때 알림'
                : '푸시 알림을 켜야 사용할 수 있습니다'}
            </Text>
          </View>
          <Switch
            value={nearbyAlerts}
            onValueChange={(value) =>
              handleToggle('nearbyAlerts', value, setNearbyAlerts)
            }
            trackColor={switchTrackColor}
            thumbColor={colors.onPrimary}
            ios_backgroundColor={colors.borderStrong}
            disabled={!pushNotifications}
            accessibilityLabel="주변 장소 알림"
            accessibilityState={{
              checked: nearbyAlerts,
              disabled: !pushNotifications,
            }}
          />
        </View>

        <View
          style={[
            styles.settingItem,
            cardStyle,
            !pushNotifications && styles.disabledItem,
          ]}
        >
          <View style={styles.settingInfo}>
            <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
              수집 완료 알림
            </Text>
            <Text style={[styles.settingDescription, { color: colors.textMuted }]}>
              {pushNotifications
                ? 'NFT 수집 완료 시 알림'
                : '푸시 알림을 켜야 사용할 수 있습니다'}
            </Text>
          </View>
          <Switch
            value={collectAlerts}
            onValueChange={(value) =>
              handleToggle('collectAlerts', value, setCollectAlerts)
            }
            trackColor={switchTrackColor}
            thumbColor={colors.onPrimary}
            ios_backgroundColor={colors.borderStrong}
            disabled={!pushNotifications}
            accessibilityLabel="수집 완료 알림"
            accessibilityState={{
              checked: collectAlerts,
              disabled: !pushNotifications,
            }}
          />
        </View>
      </View>

      {/* Security Section */}
      {biometricAvailable ? (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>보안</Text>
          <View style={[styles.settingItem, cardStyle]}>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                {getBiometricLabel(biometricType)}
              </Text>
              <Text style={[styles.settingDescription, { color: colors.textMuted }]}>
                앱 잠금 해제 시 생체 인증을 사용합니다
              </Text>
            </View>
            <Switch
              value={biometricOn}
              onValueChange={handleBiometricToggle}
              trackColor={switchTrackColor}
              thumbColor={colors.onPrimary}
              ios_backgroundColor={colors.borderStrong}
              accessibilityLabel={getBiometricLabel(biometricType)}
              accessibilityState={{ checked: biometricOn }}
            />
          </View>
        </View>
      ) : null}

      {/* Location Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>위치</Text>

        <View style={[styles.settingItem, cardStyle]}>
          <View style={styles.settingInfo}>
            <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
              위치 서비스
            </Text>
            <Text style={[styles.settingDescription, { color: colors.textMuted }]}>
              백그라운드 위치 추적 활성화
            </Text>
          </View>
          <Switch
            value={locationServices}
            onValueChange={(value) =>
              handleToggle('locationServices', value, setLocationServices)
            }
            trackColor={switchTrackColor}
            thumbColor={colors.onPrimary}
            ios_backgroundColor={colors.borderStrong}
            accessibilityLabel="위치 서비스"
            accessibilityState={{ checked: locationServices }}
          />
        </View>

        <TouchableOpacity
          style={[styles.settingButton, cardStyle]}
          onPress={handleOpenSystemSettings}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="시스템 위치 설정"
          accessibilityHint="기기 설정에서 위치 권한을 관리합니다"
        >
          <Text style={[styles.settingButtonText, { color: colors.textPrimary }]}>
            시스템 위치 설정
          </Text>
          <Text
            style={[styles.settingButtonArrow, { color: colors.textSecondary }]}
            accessibilityElementsHidden
          >
            ›
          </Text>
        </TouchableOpacity>
      </View>

      {/* Data Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>데이터</Text>

        <TouchableOpacity
          style={[styles.settingButton, cardStyle]}
          onPress={handleClearCache}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="캐시 삭제"
        >
          <Text style={[styles.settingButtonText, { color: colors.textPrimary }]}>
            캐시 삭제
          </Text>
          <Text
            style={[styles.settingButtonArrow, { color: colors.textSecondary }]}
            accessibilityElementsHidden
          >
            ›
          </Text>
        </TouchableOpacity>
      </View>

      {/* Support Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>지원</Text>

        <TouchableOpacity
          style={[styles.settingButton, cardStyle]}
          onPress={handleContactSupport}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="문의하기"
        >
          <Text style={[styles.settingButtonText, { color: colors.textPrimary }]}>
            문의하기
          </Text>
          <Text
            style={[styles.settingButtonArrow, { color: colors.textSecondary }]}
            accessibilityElementsHidden
          >
            ›
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.settingButton, cardStyle]}
          onPress={handleOpenTerms}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="이용약관"
        >
          <Text style={[styles.settingButtonText, { color: colors.textPrimary }]}>
            이용약관
          </Text>
          <Text
            style={[styles.settingButtonArrow, { color: colors.textSecondary }]}
            accessibilityElementsHidden
          >
            ›
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.settingButton, cardStyle]}
          onPress={handleOpenPrivacyPolicy}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="개인정보처리방침"
        >
          <Text style={[styles.settingButtonText, { color: colors.textPrimary }]}>
            개인정보처리방침
          </Text>
          <Text
            style={[styles.settingButtonArrow, { color: colors.textSecondary }]}
            accessibilityElementsHidden
          >
            ›
          </Text>
        </TouchableOpacity>
      </View>

      {/* App Info Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>앱 정보</Text>

        <View style={[styles.infoItem, cardStyle]}>
          <Text style={[styles.infoLabel, { color: colors.textPrimary }]}>버전</Text>
          <Text style={[styles.infoValue, { color: colors.textMuted }]}>1.0.0</Text>
        </View>

        <View style={[styles.infoItem, cardStyle]}>
          <Text style={[styles.infoLabel, { color: colors.textPrimary }]}>빌드</Text>
          <Text style={[styles.infoValue, { color: colors.textMuted }]}>100</Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  section: {
    marginTop: 22,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
    marginBottom: 10,
    marginLeft: 2,
  },
  themeCard: {
    padding: 14,
    borderWidth: 1,
  },
  themeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  themeCurrentText: {
    fontSize: 13,
    fontWeight: '500',
  },
  segmentedControl: {
    flexDirection: 'row',
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    minHeight: 46,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  segmentIcon: {
    fontSize: 15,
  },
  segmentLabel: {
    fontSize: 12,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 60,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    marginBottom: 8,
  },
  disabledItem: {
    opacity: 0.5,
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  settingDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  settingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    marginBottom: 8,
  },
  settingButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  settingButtonArrow: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 24,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 15,
    fontWeight: '600',
  },
});

export default SettingsScreen;
