/**
 * App Navigator for TravelMate Mobile
 * Theme-aware navigation with SafeArea bottom tabs and accessible headers
 */

import React, { useMemo } from 'react';
import {
  NavigationContainer,
  NavigationContainerRef,
  DefaultTheme,
  DarkTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { linkingConfig, setNavigationRef } from '../services/deepLinkService';
import { useOnboardingGate } from '../hooks/useOnboardingGate';
import OnboardingScreen from '../screens/OnboardingScreen';

// Screens
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import HomeScreen from '../screens/HomeScreen';
import MapScreen from '../screens/MapScreen';
import CollectionScreen from '../screens/CollectionScreen';
import ProfileScreen from '../screens/ProfileScreen';
import LocationDetailScreen from '../screens/LocationDetailScreen';
import SettingsScreen from '../screens/SettingsScreen';
import GroupsScreen from '../screens/GroupsScreen';
import ChatRoomScreen from '../screens/ChatRoomScreen';
import CreateGroupScreen from '../screens/CreateGroupScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import PremiumScreen from '../screens/PremiumScreen';
import UserSearchScreen from '../screens/UserSearchScreen';
import UserProfileScreen from '../screens/UserProfileScreen';
import ReviewScreen from '../screens/ReviewScreen';
import MatchingScreen from '../screens/MatchingScreen';

// Types
export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  LocationDetail: { locationId: number };
  Settings: undefined;
  Groups: undefined;
  ChatRoom: { groupId: number; groupName: string };
  CreateGroup: undefined;
  Notifications: undefined;
  Premium: undefined;
  UserSearch: undefined;
  UserProfile: { userId: number };
  Review: { matchId: number; targetUserNickname: string };
  Matching: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Map: undefined;
  Groups: undefined;
  Collection: undefined;
  Profile: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// Tab Bar Icons with clear active pill indicator
const TabIcon = ({ name, focused }: { name: string; focused: boolean }) => {
  const { theme } = useTheme();
  const icons: Record<string, string> = {
    Home: '🏠',
    Map: '🗺️',
    Groups: '💬',
    Collection: '🎨',
    Profile: '👤',
  };

  return (
    <View
      style={[
        styles.tabIconPill,
        focused && { backgroundColor: theme.colors.tabActiveBg },
      ]}
    >
      <Text
        style={[
          styles.tabIcon,
          { opacity: focused ? 1 : 0.72 },
        ]}
        accessibilityElementsHidden
      >
        {icons[name] || '📱'}
      </Text>
    </View>
  );
};

// Auth Navigator
const AuthNavigator = () => {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
    </AuthStack.Navigator>
  );
};

// Main Tab Navigator with SafeArea support
const MainTabNavigator = () => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.tabActive,
        tabBarInactiveTintColor: theme.colors.tabInactive,
        tabBarStyle: {
          paddingTop: 6,
          paddingBottom: bottomInset,
          height: 58 + bottomInset,
          backgroundColor: theme.colors.tabBarBg,
          borderTopWidth: 1,
          borderTopColor: theme.colors.tabBarBorder,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ tabBarLabel: '홈', tabBarAccessibilityLabel: '홈 탭' }}
      />
      <Tab.Screen
        name="Map"
        component={MapScreen}
        options={{ tabBarLabel: '지도', tabBarAccessibilityLabel: '지도 탭' }}
      />
      <Tab.Screen
        name="Groups"
        component={GroupsScreen}
        options={{ tabBarLabel: '채팅', tabBarAccessibilityLabel: '그룹 채팅 탭' }}
      />
      <Tab.Screen
        name="Collection"
        component={CollectionScreen}
        options={{ tabBarLabel: '컬렉션', tabBarAccessibilityLabel: 'NFT 컬렉션 탭' }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarLabel: '프로필', tabBarAccessibilityLabel: '내 프로필 탭' }}
      />
    </Tab.Navigator>
  );
};

// App Navigator
const AppNavigator = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { theme, isDark } = useTheme();
  const { status: onboardingStatus, complete: completeOnboarding } = useOnboardingGate();
  const showOnboarding = onboardingStatus === 'show';
  const navigationRef = React.useRef<NavigationContainerRef<RootStackParamList>>(null);

  const navigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.primary,
        background: theme.colors.background,
        card: theme.colors.headerBg,
        text: theme.colors.headerText,
        border: theme.colors.border,
        notification: theme.colors.error,
      },
    };
  }, [isDark, theme]);

  if (isLoading || onboardingStatus === 'checking') {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: theme.colors.primary },
        ]}
      >
        <Text style={styles.loadingLogo}>Fryndo</Text>
        <Text style={styles.loadingTagline}>취향이 맞는 여행 동반자</Text>
        <ActivityIndicator
          size="large"
          color="#FFFFFF"
          style={styles.loadingSpinner}
        />
      </View>
    );
  }

  const sharedHeaderOptions = {
    headerShown: true,
    headerBackTitle: '뒤로',
    headerTintColor: theme.colors.primary,
    headerStyle: {
      backgroundColor: theme.colors.headerBg,
    },
    headerTitleStyle: {
      color: theme.colors.headerText,
      fontWeight: '700' as const,
      fontSize: 17,
    },
    headerShadowVisible: true,
  };

  // Onboarding is an overlay (not a route) so the auth flow and deep-link
  // handling underneath stay untouched; a cold-start deep link lands on its
  // screen and is revealed once onboarding is dismissed.
  return (
    <View style={styles.root}>
      <View
        style={styles.root}
        importantForAccessibility={showOnboarding ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={showOnboarding}
      >
        <NavigationContainer
          ref={navigationRef}
          theme={navigationTheme}
          linking={isAuthenticated ? linkingConfig : undefined}
          onReady={() => setNavigationRef(navigationRef.current)}
        >
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            {isAuthenticated ? (
              <>
                <Stack.Screen name="Main" component={MainTabNavigator} />
                <Stack.Screen
                  name="LocationDetail"
                  component={LocationDetailScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '장소 상세' }}
                />
                <Stack.Screen
                  name="Settings"
                  component={SettingsScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '설정' }}
                />
                <Stack.Screen
                  name="ChatRoom"
                  component={ChatRoomScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '채팅' }}
                />
                <Stack.Screen
                  name="CreateGroup"
                  component={CreateGroupScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '새 그룹 만들기' }}
                />
                <Stack.Screen
                  name="Notifications"
                  component={NotificationsScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '알림' }}
                />
                <Stack.Screen
                  name="Premium"
                  component={PremiumScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '프리미엄' }}
                />
                <Stack.Screen
                  name="UserSearch"
                  component={UserSearchScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '동행자 찾기' }}
                />
                <Stack.Screen
                  name="UserProfile"
                  component={UserProfileScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '프로필' }}
                />
                <Stack.Screen
                  name="Review"
                  component={ReviewScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '리뷰 작성' }}
                />
                <Stack.Screen
                  name="Matching"
                  component={MatchingScreen}
                  options={{ ...sharedHeaderOptions, headerTitle: '매칭 관리' }}
                />
              </>
            ) : (
              <Stack.Screen name="Auth" component={AuthNavigator} />
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </View>
      {showOnboarding && <OnboardingScreen onDone={completeOnboarding} />}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  loadingLogo: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  loadingTagline: {
    fontSize: 15,
    color: '#E0E7FF',
    marginTop: 8,
    fontWeight: '500',
  },
  loadingSpinner: {
    marginTop: 28,
  },
  tabIconPill: {
    minWidth: 42,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIcon: {
    fontSize: 20,
  },
});

export default AppNavigator;
