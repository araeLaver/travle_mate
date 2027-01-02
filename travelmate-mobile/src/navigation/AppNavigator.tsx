/**
 * App Navigator for Doorimate Mobile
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
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { linkingConfig, setNavigationRef } from '../services/deepLinkService';
import Icon, { IconName } from '../components/icons/Icon';
import { ThemePalette, fonts } from '../theme';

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
import EditProfileScreen from '../screens/EditProfileScreen';
import ReviewScreen from '../screens/ReviewScreen';
import MatchingScreen from '../screens/MatchingScreen';
import WeekendQuestScreen from '../screens/WeekendQuestScreen';

// Contexts
import { useNotifications } from '../contexts/NotificationContext';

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
  EditProfile: undefined;
  Review: { matchId: number | string; targetUserId?: number | string; targetUserNickname?: string };
  Matching: undefined;
  WeekendQuest: undefined;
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

// Tab Bar Icons — design system 1d (플랫 5탭)
const TAB_ICONS: Record<string, IconName> = {
  Home: 'home',
  Map: 'pin',
  Groups: 'chat',
  Collection: 'grid',
  Profile: 'user',
};

const TabIcon = ({ name, focused }: { name: string; focused: boolean }) => {
  const { palette } = useTheme();
  return (
    <View style={styles.tabIconContainer}>
      <Icon
        name={TAB_ICONS[name] || 'compass'}
        size={24}
        color={focused ? palette.primary : palette.placeholder}
      />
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

// Main Tab Navigator
const MainTabNavigator = () => {
  const { palette } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.placeholder,
        tabBarStyle: {
          paddingBottom: 8,
          paddingTop: 9,
          height: 62,
          backgroundColor: palette.background,
          borderTopWidth: 1,
          borderTopColor: palette.hairline,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontFamily: fonts.bold,
        },
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ tabBarLabel: '홈' }}
      />
      <Tab.Screen
        name="Map"
        component={MapScreen}
        options={{ tabBarLabel: '플레이 지도' }}
      />
      <Tab.Screen
        name="Collection"
        component={CollectionScreen}
        options={{ tabBarLabel: '배지 도감' }}
      />
      <Tab.Screen
        name="Groups"
        component={GroupsScreen}
        options={{ tabBarLabel: '채팅' }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarLabel: '나' }}
      />
    </Tab.Navigator>
  );
};

// App Navigator
const AppNavigator = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { palette, isDark } = useTheme();
  const themedStyles = useMemo(() => createThemedStyles(palette), [palette]);
  const navigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: palette.primary,
        background: palette.background,
        card: palette.background,
        text: palette.ink,
        border: palette.hairline,
      },
    };
  }, [isDark, palette]);
  const navigationRef = React.useRef<NavigationContainerRef<RootStackParamList>>(null);

  if (isLoading) {
    return (
      <View style={themedStyles.loadingContainer}>
        <Text style={themedStyles.loadingText}>Doorimate</Text>
        <ActivityIndicator style={{ marginTop: 16 }} color={palette.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navigationTheme}
      linking={isAuthenticated ? linkingConfig : undefined}
      onReady={() => setNavigationRef(navigationRef.current)}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: palette.background },
          headerTintColor: palette.ink,
          headerTitleStyle: { color: palette.ink },
        }}
      >
        {isAuthenticated ? (
          <>
            <Stack.Screen name="Main" component={MainTabNavigator} />
            <Stack.Screen
              name="WeekendQuest"
              component={WeekendQuestScreen}
              options={{
                headerShown: true,
                headerTitle: '주말 AI 퀘스트',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="LocationDetail"
              component={LocationDetailScreen}
              options={{
                headerShown: true,
                headerTitle: '장소 상세',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="Settings"
              component={SettingsScreen}
              options={{
                headerShown: true,
                headerTitle: '설정',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="ChatRoom"
              component={ChatRoomScreen}
              options={{
                headerShown: true,
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="CreateGroup"
              component={CreateGroupScreen}
              options={{
                headerShown: true,
                headerTitle: '새 그룹 만들기',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{
                headerShown: true,
                headerTitle: '알림',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="Premium"
              component={PremiumScreen}
              options={{
                headerShown: true,
                headerTitle: '프리미엄',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="UserSearch"
              component={UserSearchScreen}
              options={{
                headerShown: true,
                headerTitle: '동행자 찾기',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="UserProfile"
              component={UserProfileScreen}
              options={{
                headerShown: true,
                headerTitle: '프로필',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="EditProfile"
              component={EditProfileScreen}
              options={{ headerShown: true, title: '프로필 편집' }}
            />
            <Stack.Screen
              name="Review"
              component={ReviewScreen}
              options={{
                headerShown: true,
                headerTitle: '리뷰 작성',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="Matching"
              component={MatchingScreen}
              options={{
                headerShown: true,
                headerTitle: '매칭 관리',
                headerBackTitle: '뒤로',
              }}
            />
          </>
        ) : (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const createThemedStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: palette.primary,
    },
    loadingText: {
      fontSize: 30,
      fontFamily: fonts.extrabold,
      color: palette.onPrimary,
      letterSpacing: -0.9,
    },
  });

const styles = StyleSheet.create({
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AppNavigator;
