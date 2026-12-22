/**
 * Profile Screen for TravelMate Mobile
 * Theme-aware, SafeArea-compliant, accessible profile hub
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CompositeNavigationProp, useFocusEffect } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList, MainTabParamList } from '../navigation/AppNavigator';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { Button, Badge } from '../components/ui';
import { ProfileSkeleton, StatsSkeleton } from '../components/SkeletonLoader';
import { takePhoto, pickImage, showImageSourcePicker } from '../services/cameraService';
import apiClient from '../services/apiClient';

type ProfileScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Profile'>,
  NativeStackNavigationProp<RootStackParamList>
>;

interface Props {
  navigation: ProfileScreenNavigationProp;
}

interface MenuItemProps {
  icon: string;
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  badgeTone?: 'primary' | 'warning' | 'success' | 'info' | 'neutral';
  onPress: () => void;
  accessibilityHint?: string;
}

const ProfileScreen: React.FC<Props> = ({ navigation }) => {
  const { user, logout, refreshUser } = useAuth();
  const { theme } = useTheme();
  const { colors, radii, layout, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [refreshing, setRefreshing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const openExternalUrl = useCallback(async (url: string, fallbackMessage: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('연결 실패', fallbackMessage);
    }
  }, []);

  const uploadProfileImage = useCallback(
    async (uri: string) => {
      setUploadingPhoto(true);
      try {
        const fileName = `profile_${Date.now()}.jpg`;
        await apiClient.uploadFile('/files/upload/profile', {
          uri,
          name: fileName,
          type: 'image/jpeg',
        });
        await refreshUser();
        Alert.alert('완료', '프로필 사진이 변경되었습니다.');
      } catch {
        Alert.alert('오류', '프로필 사진 변경에 실패했습니다.');
      } finally {
        setUploadingPhoto(false);
      }
    },
    [refreshUser]
  );

  const handleChangeProfilePhoto = useCallback(() => {
    showImageSourcePicker(
      async () => {
        const photo = await takePhoto();
        if (photo) await uploadProfileImage(photo.uri);
      },
      async () => {
        const photo = await pickImage();
        if (photo) await uploadProfileImage(photo.uri);
      }
    );
  }, [uploadProfileImage]);

  useFocusEffect(
    useCallback(() => {
      refreshUser();
    }, [refreshUser])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshUser();
    setRefreshing(false);
  }, [refreshUser]);

  const handlePointsInfo = useCallback(() => {
    if (!user) return;
    Alert.alert(
      '포인트 내역 안내',
      `현재 보유 포인트: ${user.totalPoints.toLocaleString()} P\n\n장소 방문, NFT 수집, 동행 리뷰 작성으로 포인트를 적립할 수 있습니다. 적립된 포인트는 프리미엄 혜택 및 컬렉션 활동에 활용됩니다.`,
      [
        { text: '닫기', style: 'cancel' },
        {
          text: '컬렉션 보기',
          onPress: () => navigation.navigate('Collection' as any),
        },
        {
          text: '프리미엄 보기',
          onPress: () => navigation.navigate('Premium'),
        },
      ]
    );
  }, [user, navigation]);

  const handleEditProfile = useCallback(() => {
    Alert.alert(
      '프로필 편집',
      '프로필 사진을 지금 변경할 수 있습니다. 닉네임과 자기소개 편집 기능은 곧 추가될 예정입니다.',
      [
        { text: '닫기', style: 'cancel' },
        {
          text: '프로필 사진 변경',
          onPress: handleChangeProfilePhoto,
        },
      ]
    );
  }, [handleChangeProfilePhoto]);

  const handleLogout = useCallback(() => {
    Alert.alert('로그아웃', '정말 로그아웃 하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '로그아웃',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            await logout();
          } catch (error) {
            console.log('Logout error:', error);
            Alert.alert('오류', '로그아웃 중 문제가 발생했습니다.');
          } finally {
            setLoggingOut(false);
          }
        },
      },
    ]);
  }, [logout]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const renderMenuItem = ({
    icon,
    title,
    subtitle,
    badgeLabel,
    badgeTone = 'primary',
    onPress,
    accessibilityHint,
  }: MenuItemProps) => (
    <TouchableOpacity
      style={[
        styles.menuItem,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.md,
        },
        shadows.sm,
      ]}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
    >
      <View
        style={[
          styles.menuIconWrap,
          { backgroundColor: colors.surfaceMuted, borderRadius: radii.sm },
        ]}
      >
        <Text style={styles.menuIcon} accessibilityElementsHidden>
          {icon}
        </Text>
      </View>
      <View style={styles.menuContent}>
        <View style={styles.menuTitleRow}>
          <Text style={[styles.menuText, { color: colors.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>
          {badgeLabel ? (
            <Badge label={badgeLabel} tone={badgeTone} size="sm" style={styles.menuBadge} />
          ) : null}
        </View>
        {subtitle ? (
          <Text style={[styles.menuSubtext, { color: colors.textMuted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Text
        style={[styles.menuArrow, { color: colors.textSecondary }]}
        accessibilityElementsHidden
      >
        ›
      </Text>
    </TouchableOpacity>
  );

  if (!user) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: colors.background, paddingTop: insets.top + 16 },
        ]}
      >
        <ProfileSkeleton />
        <StatsSkeleton />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Profile Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 16,
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.profileSection}>
          <TouchableOpacity
            onPress={handleChangeProfilePhoto}
            disabled={uploadingPhoto}
            activeOpacity={0.8}
            hitSlop={layout.hitSlop}
            style={styles.avatarTouchable}
            accessibilityRole="button"
            accessibilityLabel="프로필 사진 변경"
            accessibilityHint="카메라 또는 앨범에서 새 프로필 사진을 선택합니다"
            accessibilityState={{ disabled: uploadingPhoto, busy: uploadingPhoto }}
          >
            {user.profileImageUrl ? (
              <Image
                source={{ uri: user.profileImageUrl }}
                style={[styles.profileImage, { borderColor: colors.border }]}
              />
            ) : (
              <View
                style={[
                  styles.profileImagePlaceholder,
                  { backgroundColor: colors.primary },
                ]}
              >
                <Text style={[styles.profileInitial, { color: colors.onPrimary }]}>
                  {user.nickname?.[0]?.toUpperCase() || 'U'}
                </Text>
              </View>
            )}
            <View
              style={[
                styles.cameraBadge,
                {
                  backgroundColor: colors.primary,
                  borderColor: colors.surface,
                },
              ]}
              pointerEvents="none"
            >
              {uploadingPhoto ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={styles.cameraIcon} accessibilityElementsHidden>
                  📷
                </Text>
              )}
            </View>
          </TouchableOpacity>

          <View style={styles.profileInfo}>
            <Text style={[styles.nickname, { color: colors.textPrimary }]} numberOfLines={1}>
              {user.nickname}
            </Text>
            <Text style={[styles.email, { color: colors.textMuted }]} numberOfLines={1}>
              {user.email}
            </Text>
            {user.bio ? (
              <Text style={[styles.bio, { color: colors.textSecondary }]} numberOfLines={2}>
                {user.bio}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Stats */}
        <View
          style={[
            styles.statsRow,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              borderRadius: radii.md,
            },
          ]}
        >
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>
              {user.totalNftsCollected}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>수집 NFT</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>
              {user.totalPoints.toLocaleString()}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>포인트</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>
              {formatDate(user.createdAt).split(' ')[0]}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>가입일</Text>
          </View>
        </View>
      </View>

      {/* Activity & Membership Section */}
      <View style={styles.menuSection}>
        <Text style={[styles.menuTitle, { color: colors.textMuted }]}>내 활동</Text>

        {renderMenuItem({
          icon: '🏆',
          title: '내 컬렉션',
          subtitle: `${user.totalNftsCollected}개의 NFT`,
          onPress: () => navigation.navigate('Collection' as any),
          accessibilityHint: '수집한 NFT 컬렉션 화면으로 이동합니다',
        })}

        {renderMenuItem({
          icon: '💰',
          title: '포인트 내역',
          subtitle: `${user.totalPoints.toLocaleString()} P 보유 중`,
          onPress: handlePointsInfo,
          accessibilityHint: '현재 보유 포인트와 적립 안내를 확인합니다',
        })}

        {renderMenuItem({
          icon: '👑',
          title: '프리미엄 멤버십',
          subtitle: '무제한 컬렉션 · 광고 제거 · 특별 장소',
          badgeLabel: 'PRO',
          badgeTone: 'warning',
          onPress: () => navigation.navigate('Premium'),
          accessibilityHint: '프리미엄 구독 혜택 화면으로 이동합니다',
        })}
      </View>

      {/* Settings Section */}
      <View style={styles.menuSection}>
        <Text style={[styles.menuTitle, { color: colors.textMuted }]}>설정</Text>

        {renderMenuItem({
          icon: '⚙️',
          title: '앱 설정',
          subtitle: '화면 테마 · 보안 · 위치 설정',
          onPress: () => navigation.navigate('Settings'),
          accessibilityHint: '앱 설정 화면으로 이동합니다',
        })}

        {renderMenuItem({
          icon: '✏️',
          title: '프로필 편집',
          subtitle: '프로필 사진 변경',
          onPress: handleEditProfile,
          accessibilityHint: '프로필 사진 변경 옵션을 엽니다',
        })}

        {renderMenuItem({
          icon: '🔔',
          title: '알림 설정',
          subtitle: '푸시 · 주변 장소 · 수집 완료 알림',
          onPress: () => navigation.navigate('Settings'),
          accessibilityHint: '알림 설정을 변경할 수 있는 설정 화면으로 이동합니다',
        })}
      </View>

      {/* Support Section */}
      <View style={styles.menuSection}>
        <Text style={[styles.menuTitle, { color: colors.textMuted }]}>지원</Text>

        {renderMenuItem({
          icon: '❓',
          title: '도움말',
          subtitle: 'support@fryndo.com으로 문의하기',
          onPress: () =>
            openExternalUrl(
              'mailto:support@fryndo.com?subject=Fryndo 앱 문의',
              '이메일 앱을 열 수 없습니다. support@fryndo.com으로 문의해 주세요.'
            ),
          accessibilityHint: '고객 지원 이메일 작성 화면을 엽니다',
        })}

        {renderMenuItem({
          icon: '📝',
          title: '이용약관',
          onPress: () =>
            openExternalUrl(
              'https://travelmate.com/terms',
              '이용약관 페이지를 열 수 없습니다.'
            ),
          accessibilityHint: '브라우저에서 이용약관을 엽니다',
        })}

        {renderMenuItem({
          icon: '🔒',
          title: '개인정보처리방침',
          onPress: () =>
            openExternalUrl(
              'https://travelmate.com/privacy',
              '개인정보처리방침 페이지를 열 수 없습니다.'
            ),
          accessibilityHint: '브라우저에서 개인정보처리방침을 엽니다',
        })}
      </View>

      {/* Logout Button */}
      <View style={styles.logoutSection}>
        <Button
          title="로그아웃"
          variant="danger"
          size="md"
          fullWidth
          loading={loggingOut}
          onPress={handleLogout}
          accessibilityLabel="로그아웃"
          accessibilityHint="현재 계정에서 로그아웃합니다"
        />

        <Text style={[styles.versionText, { color: colors.textMuted }]}>
          Fryndo v1.0.0
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
  },
  header: {
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarTouchable: {
    minWidth: 76,
    minHeight: 76,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileImage: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 1,
  },
  profileImagePlaceholder: {
    width: 76,
    height: 76,
    borderRadius: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInitial: {
    fontSize: 28,
    fontWeight: '700',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  cameraIcon: {
    fontSize: 14,
  },
  profileInfo: {
    marginLeft: 16,
    flex: 1,
  },
  nickname: {
    fontSize: 20,
    fontWeight: '700',
  },
  email: {
    fontSize: 14,
    marginTop: 2,
  },
  bio: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    marginHorizontal: 8,
  },
  menuSection: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  menuTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
    marginBottom: 10,
    marginLeft: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuIcon: {
    fontSize: 18,
  },
  menuContent: {
    flex: 1,
    marginRight: 8,
  },
  menuTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuText: {
    fontSize: 16,
    fontWeight: '600',
  },
  menuBadge: {
    alignSelf: 'center',
  },
  menuSubtext: {
    fontSize: 13,
    marginTop: 2,
  },
  menuArrow: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 24,
  },
  logoutSection: {
    marginTop: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  versionText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 16,
  },
});

export default ProfileScreen;
