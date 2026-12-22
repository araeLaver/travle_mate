/**
 * Login Screen for TravelMate Mobile
 * Theme-aware, accessible, with inline validation and smooth keyboard flow
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Alert,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../navigation/AppNavigator';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { socialAuthService } from '../services/socialAuthService';
import { Button, FormInput } from '../components/ui';

WebBrowser.maybeCompleteAuthSession();

type LoginScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Login'>;

interface Props {
  navigation: LoginScreenNavigationProp;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { login, loginWithGoogle, loginWithApple } = useAuth();
  const { theme, isDark } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();

  const passwordInputRef = useRef<TextInput>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [submitted, setSubmitted] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isSocialLoading, setIsSocialLoading] = useState(false);
  const [isAppleAvailable, setIsAppleAvailable] = useState(false);

  const isGoogleConfigured = socialAuthService.isGoogleAuthConfigured();
  const googleConfig = socialAuthService.getGoogleAuthConfig();
  const [request, response, promptAsync] = Google.useAuthRequest(googleConfig);

  useEffect(() => {
    socialAuthService.isAppleSignInAvailable().then(setIsAppleAvailable);
  }, []);

  useEffect(() => {
    if (response?.type === 'success') {
      handleGoogleResponse(response.authentication);
    } else if (response?.type === 'error') {
      setFormError(
        socialAuthService.getAuthErrorMessage(
          response.error ?? new Error('Google authentication failed'),
          'google'
        )
      );
    }
  }, [response]);

  const validateEmailField = (value: string): string | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return '이메일을 입력해주세요.';
    if (!EMAIL_REGEX.test(trimmed)) return '올바른 이메일 형식을 입력해주세요.';
    return undefined;
  };

  const validatePasswordField = (value: string): string | undefined => {
    if (!value) return '비밀번호를 입력해주세요.';
    return undefined;
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (formError) setFormError(undefined);
    if (submitted || emailError) {
      setEmailError(validateEmailField(value));
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (formError) setFormError(undefined);
    if (submitted || passwordError) {
      setPasswordError(validatePasswordField(value));
    }
  };

  const handleGooglePress = async () => {
    setFormError(undefined);
    if (!isGoogleConfigured) {
      Alert.alert(
        'Google 로그인 안내',
        'Google 로그인 설정이 아직 완료되지 않았습니다. 이메일로 계속 이용해주세요.'
      );
      return;
    }
    if (!request) {
      setFormError('Google 로그인을 준비 중입니다. 잠시 후 다시 시도해주세요.');
      return;
    }
    try {
      await promptAsync();
    } catch (error: unknown) {
      setFormError(socialAuthService.getAuthErrorMessage(error, 'google'));
    }
  };

  const handleGoogleResponse = async (authentication: { idToken?: string | null; accessToken?: string | null } | null) => {
    if (!authentication) return;
    setFormError(undefined);
    setIsSocialLoading(true);
    try {
      await loginWithGoogle(
        authentication.idToken ?? undefined,
        authentication.accessToken ?? undefined
      );
    } catch (error: unknown) {
      setFormError(socialAuthService.getAuthErrorMessage(error, 'google'));
    } finally {
      setIsSocialLoading(false);
    }
  };

  const handleAppleLogin = async () => {
    setFormError(undefined);
    setIsSocialLoading(true);
    try {
      await loginWithApple();
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code !== 'ERR_CANCELED' && code !== 'ERR_REQUEST_CANCELED') {
        setFormError(socialAuthService.getAuthErrorMessage(error, 'apple'));
      }
    } finally {
      setIsSocialLoading(false);
    }
  };

  const handleLogin = async () => {
    setSubmitted(true);
    setFormError(undefined);

    const nextEmailError = validateEmailField(email);
    const nextPasswordError = validatePasswordField(password);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (nextEmailError || nextPasswordError) {
      return;
    }

    setIsLoading(true);
    try {
      await login({ email: email.trim(), password });
    } catch (error: any) {
      setFormError(error?.message || '이메일 또는 비밀번호를 확인해주세요.');
    } finally {
      setIsLoading(false);
    }
  };

  const anyLoading = isLoading || isSocialLoading;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 32,
            paddingBottom: Math.max(insets.bottom, 24) + 16,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* Brand Header */}
          <View style={styles.logoContainer}>
            <View
              style={[
                styles.brandBadge,
                { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
              ]}
            >
              <Text style={styles.brandEmoji} accessibilityElementsHidden>
                ✈️
              </Text>
              <Text style={[styles.brandBadgeText, { color: colors.primary }]}>
                AI 여행 동반자 매칭
              </Text>
            </View>
            <Text style={[styles.logo, { color: colors.primary }]}>Fryndo</Text>
            <Text style={[styles.tagline, { color: colors.textSecondary }]}>
              취향이 맞는 여행 동반자와 특별한 순간을
            </Text>
          </View>

          {/* Main Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.xl,
              },
              !isDark && shadows.sm,
            ]}
          >
            {/* Error Banner */}
            {formError ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: colors.errorBg,
                    borderColor: colors.error,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <Text style={[styles.errorBannerText, { color: colors.errorText }]}>
                  {formError}
                </Text>
              </View>
            ) : null}

            {/* Social Login */}
            <View style={styles.socialContainer}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Google 계정으로 계속하기"
                accessibilityHint={
                  !isGoogleConfigured ? 'Google 로그인 설정이 아직 완료되지 않았습니다' : undefined
                }
                accessibilityState={{
                  disabled: anyLoading || (isGoogleConfigured && !request),
                  busy: isSocialLoading,
                }}
                activeOpacity={0.78}
                style={[
                  styles.socialButton,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderStrong,
                    borderRadius: radii.md,
                    opacity: anyLoading || (isGoogleConfigured && !request) ? 0.6 : 1,
                  },
                ]}
                onPress={handleGooglePress}
                disabled={anyLoading || (isGoogleConfigured && !request)}
              >
                <View style={styles.googleIconWrap}>
                  <Text style={styles.googleIcon} accessibilityElementsHidden>
                    G
                  </Text>
                </View>
                <Text style={[styles.socialButtonText, { color: colors.textPrimary }]}>
                  Google로 계속하기
                </Text>
              </TouchableOpacity>

              {isAppleAvailable && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Apple 계정으로 계속하기"
                  accessibilityState={{ disabled: anyLoading, busy: isSocialLoading }}
                  activeOpacity={0.78}
                  style={[
                    styles.socialButton,
                    {
                      backgroundColor: isDark ? '#F8FAFC' : '#0F172A',
                      borderColor: isDark ? '#F8FAFC' : '#0F172A',
                      borderRadius: radii.md,
                      opacity: anyLoading ? 0.6 : 1,
                    },
                  ]}
                  onPress={handleAppleLogin}
                  disabled={anyLoading}
                >
                  <Text
                    style={[
                      styles.appleIcon,
                      { color: isDark ? '#0F172A' : '#FFFFFF' },
                    ]}
                    accessibilityElementsHidden
                  >
                    {'\uF8FF'}
                  </Text>
                  <Text
                    style={[
                      styles.socialButtonText,
                      { color: isDark ? '#0F172A' : '#FFFFFF' },
                    ]}
                  >
                    Apple로 계속하기
                  </Text>
                </TouchableOpacity>
              )}

              {isSocialLoading && (
                <View style={styles.socialLoadingRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={[styles.socialLoadingText, { color: colors.textMuted }]}>
                    소셜 계정 확인 중...
                  </Text>
                </View>
              )}
            </View>

            {/* Divider */}
            <View style={styles.divider}>
              <View style={[styles.dividerLine, { backgroundColor: colors.divider }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>
                또는 이메일로 로그인
              </Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.divider }]} />
            </View>

            {/* Email/Password Form */}
            <View style={styles.form}>
              <FormInput
                label="이메일"
                required
                placeholder="example@email.com"
                value={email}
                onChangeText={handleEmailChange}
                onBlur={() => {
                  if (email.length > 0) setEmailError(validateEmailField(email));
                }}
                error={emailError}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => passwordInputRef.current?.focus()}
                editable={!anyLoading}
              />

              <FormInput
                ref={passwordInputRef}
                label="비밀번호"
                required
                placeholder="비밀번호를 입력하세요"
                value={password}
                onChangeText={handlePasswordChange}
                onBlur={() => {
                  if (password.length > 0) setPasswordError(validatePasswordField(password));
                }}
                error={passwordError}
                secureToggle
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                editable={!anyLoading}
              />

              <Button
                title="로그인"
                onPress={handleLogin}
                variant="primary"
                size="lg"
                fullWidth
                loading={isLoading}
                disabled={anyLoading}
                accessibilityLabel="이메일로 로그인"
                style={styles.submitButton}
              />
            </View>
          </View>

          {/* Register Link */}
          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textMuted }]}>
              아직 계정이 없으신가요?
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="회원가입 화면으로 이동"
              onPress={() => navigation.navigate('Register')}
              style={styles.linkButton}
              hitSlop={theme.layout.hitSlop}
            >
              <Text style={[styles.linkText, { color: colors.primary }]}>회원가입</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  content: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 28,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 14,
  },
  brandEmoji: {
    fontSize: 14,
  },
  brandBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  logo: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  tagline: {
    fontSize: 16,
    fontWeight: '500',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 23,
  },
  card: {
    borderWidth: 1,
    padding: 20,
  },
  errorBanner: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  errorBannerText: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  socialContainer: {
    gap: 12,
  },
  socialButton: {
    minHeight: 52,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  googleIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleIcon: {
    fontSize: 16,
    fontWeight: '800',
    color: '#4285F4',
  },
  appleIcon: {
    fontSize: 20,
    lineHeight: 22,
  },
  socialButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  socialLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 4,
  },
  socialLoadingText: {
    fontSize: 13,
    fontWeight: '500',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 22,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '500',
  },
  form: {
    gap: 16,
  },
  submitButton: {
    marginTop: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
    gap: 6,
  },
  footerText: {
    fontSize: 14,
  },
  linkButton: {
    minHeight: 44,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  linkText: {
    fontSize: 15,
    fontWeight: '700',
  },
});

export default LoginScreen;
