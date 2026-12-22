/**
 * Register Screen for TravelMate Mobile
 * Theme-aware, accessible, with real-time inline validation and smooth keyboard flow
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

type RegisterScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Register'>;

interface Props {
  navigation: RegisterScreenNavigationProp;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const { register, loginWithGoogle, loginWithApple } = useAuth();
  const { theme, isDark } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();

  const nicknameInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);

  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [touched, setTouched] = useState({
    email: false,
    nickname: false,
    password: false,
    confirmPassword: false,
  });
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | undefined>();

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

  const getEmailError = (val: string): string | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return '이메일을 입력해주세요.';
    if (!EMAIL_REGEX.test(trimmed)) return '올바른 이메일 형식을 입력해주세요.';
    return undefined;
  };

  const getNicknameError = (val: string): string | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return '닉네임을 입력해주세요.';
    if (trimmed.length < 2 || trimmed.length > 20) {
      return '닉네임은 2~20자 사이로 입력해주세요.';
    }
    return undefined;
  };

  const getPasswordError = (val: string): string | undefined => {
    if (!val) return '비밀번호를 입력해주세요.';
    if (val.length < 8) return `비밀번호는 8자 이상이어야 합니다. (현재 ${val.length}자)`;
    return undefined;
  };

  const getConfirmPasswordError = (val: string, pwd: string): string | undefined => {
    if (!val) return '비밀번호를 한 번 더 입력해주세요.';
    if (val !== pwd) return '비밀번호가 일치하지 않습니다.';
    return undefined;
  };

  const emailError = submitted || touched.email ? getEmailError(email) : undefined;
  const nicknameError = submitted || touched.nickname ? getNicknameError(nickname) : undefined;
  const passwordError = submitted || touched.password ? getPasswordError(password) : undefined;
  const confirmPasswordError =
    submitted || touched.confirmPassword
      ? getConfirmPasswordError(confirmPassword, password)
      : undefined;

  const isPasswordValid = password.length >= 8;
  const isPasswordMatched = confirmPassword.length > 0 && password === confirmPassword;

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

  const handleAppleSignup = async () => {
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

  const handleRegister = async () => {
    setSubmitted(true);
    setFormError(undefined);

    const eErr = getEmailError(email);
    const nErr = getNicknameError(nickname);
    const pErr = getPasswordError(password);
    const cpErr = getConfirmPasswordError(confirmPassword, password);

    if (eErr || nErr || pErr || cpErr) {
      return;
    }

    setIsLoading(true);
    try {
      await register({
        email: email.trim(),
        password,
        nickname: nickname.trim(),
      });
    } catch (error: any) {
      setFormError(error?.message || '회원가입에 실패했습니다. 입력 내용을 확인해주세요.');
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
            paddingTop: insets.top + 24,
            paddingBottom: Math.max(insets.bottom, 24) + 20,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>회원가입</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Fryndo와 함께 취향이 맞는 여행을 시작하세요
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

            {/* Social Signup */}
            <View style={styles.socialContainer}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Google 계정으로 가입하기"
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
                  Google로 간편 가입
                </Text>
              </TouchableOpacity>

              {isAppleAvailable && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Apple 계정으로 가입하기"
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
                  onPress={handleAppleSignup}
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
                    Apple로 간편 가입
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
                또는 이메일로 가입
              </Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.divider }]} />
            </View>

            {/* Form */}
            <View style={styles.form}>
              <FormInput
                label="이메일"
                required
                placeholder="example@email.com"
                value={email}
                onChangeText={(val) => {
                  setEmail(val);
                  if (formError) setFormError(undefined);
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                error={emailError}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => nicknameInputRef.current?.focus()}
                editable={!anyLoading}
              />

              <FormInput
                ref={nicknameInputRef}
                label="닉네임"
                required
                placeholder="2~20자 닉네임"
                value={nickname}
                onChangeText={(val) => {
                  setNickname(val);
                  if (formError) setFormError(undefined);
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, nickname: true }))}
                error={nicknameError}
                helperText="다른 여행자에게 표시되는 이름입니다."
                showCharCount
                maxLength={20}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => passwordInputRef.current?.focus()}
                editable={!anyLoading}
              />

              <View>
                <FormInput
                  ref={passwordInputRef}
                  label="비밀번호"
                  required
                  placeholder="8자 이상 입력"
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    if (!touched.password && val.length > 0) {
                      setTouched((prev) => ({ ...prev, password: true }));
                    }
                    if (formError) setFormError(undefined);
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                  error={passwordError}
                  helperText={!passwordError && !isPasswordValid ? '영문, 숫자 조합 8자 이상 권장' : undefined}
                  secureToggle
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="password-new"
                  textContentType="newPassword"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
                  editable={!anyLoading}
                />
                {password.length > 0 && isPasswordValid && !passwordError ? (
                  <Text style={[styles.validHint, { color: colors.successText }]}>
                    ✓ 8자 이상 조건을 충족했습니다.
                  </Text>
                ) : null}
              </View>

              <View>
                <FormInput
                  ref={confirmPasswordInputRef}
                  label="비밀번호 확인"
                  required
                  placeholder="비밀번호 재입력"
                  value={confirmPassword}
                  onChangeText={(val) => {
                    setConfirmPassword(val);
                    if (!touched.confirmPassword && val.length > 0) {
                      setTouched((prev) => ({ ...prev, confirmPassword: true }));
                    }
                    if (formError) setFormError(undefined);
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, confirmPassword: true }))}
                  error={confirmPasswordError}
                  secureToggle
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="password-new"
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={handleRegister}
                  editable={!anyLoading}
                />
                {isPasswordMatched && !confirmPasswordError ? (
                  <Text style={[styles.validHint, { color: colors.successText }]}>
                    ✓ 비밀번호가 일치합니다.
                  </Text>
                ) : null}
              </View>

              <Button
                title="가입하기"
                onPress={handleRegister}
                variant="primary"
                size="lg"
                fullWidth
                loading={isLoading}
                disabled={anyLoading}
                accessibilityLabel="이메일로 회원가입 완료"
                style={styles.submitButton}
              />
            </View>
          </View>

          {/* Login Link */}
          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textMuted }]}>
              이미 계정이 있으신가요?
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="로그인 화면으로 이동"
              onPress={() => navigation.navigate('Login')}
              style={styles.linkButton}
              hitSlop={theme.layout.hitSlop}
            >
              <Text style={[styles.linkText, { color: colors.primary }]}>로그인</Text>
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
  header: {
    alignItems: 'center',
    marginBottom: 22,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 15,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 22,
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
    marginVertical: 20,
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
  validHint: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 5,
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

export default RegisterScreen;
