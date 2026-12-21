/**
 * Create Group Screen for TravelMate Mobile
 * Accessible, theme-aware form for creating a new travel group
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { chatService } from '../services/chatService';
import { useTheme } from '../contexts/ThemeContext';
import { Badge, Button, FormInput } from '../components/ui';

type CreateGroupScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'CreateGroup'>;

interface Props {
  navigation: CreateGroupScreenNavigationProp;
}

const MAX_MEMBERS_OPTIONS = [5, 10, 20, 50, 100];

const CreateGroupScreen: React.FC<Props> = ({ navigation }) => {
  const { theme } = useTheme();
  const { colors, radii, layout } = theme;
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [maxMembers, setMaxMembers] = useState(20);
  const [isLoading, setIsLoading] = useState(false);

  const [nameError, setNameError] = useState<string | undefined>();
  const [descriptionError, setDescriptionError] = useState<string | undefined>();

  const validateName = (value: string): string | undefined => {
    const trimmed = value.trim();
    if (!trimmed) {
      return '그룹 이름을 입력해주세요.';
    }
    if (trimmed.length < 2) {
      return '그룹 이름은 2자 이상이어야 합니다.';
    }
    if (trimmed.length > 50) {
      return '그룹 이름은 50자 이하여야 합니다.';
    }
    return undefined;
  };

  const validateDescription = (value: string): string | undefined => {
    if (value.length > 500) {
      return '설명은 500자 이하여야 합니다.';
    }
    return undefined;
  };

  const handleNameChange = (text: string) => {
    setName(text);
    if (nameError) {
      setNameError(validateName(text));
    }
  };

  const handleDescriptionChange = (text: string) => {
    setDescription(text);
    if (descriptionError) {
      setDescriptionError(validateDescription(text));
    }
  };

  const validateForm = (): boolean => {
    const nextNameError = validateName(name);
    const nextDescError = validateDescription(description);
    setNameError(nextNameError);
    setDescriptionError(nextDescError);
    return !nextNameError && !nextDescError;
  };

  const handleCreate = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      const group = await chatService.createGroup({
        name: name.trim(),
        description: description.trim(),
        isPublic,
        maxMembers,
      });

      Alert.alert('성공', '그룹이 생성되었습니다.', [
        {
          text: '확인',
          onPress: () => {
            navigation.replace('ChatRoom', { groupId: group.id, groupName: group.name });
          },
        },
      ]);
    } catch (error: any) {
      const message = error.response?.data?.message || '그룹 생성에 실패했습니다.';
      Alert.alert('오류', message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Group Name */}
        <View style={styles.section}>
          <FormInput
            label="그룹 이름"
            required
            value={name}
            onChangeText={handleNameChange}
            onBlur={() => {
              if (name.length > 0) setNameError(validateName(name));
            }}
            placeholder="예: 10월 도쿄 미식 여행"
            maxLength={50}
            showCharCount
            error={nameError}
            helperText="2자 이상 50자 이하로 입력해주세요."
            returnKeyType="next"
          />
        </View>

        {/* Description */}
        <View style={styles.section}>
          <FormInput
            label="설명"
            value={description}
            onChangeText={handleDescriptionChange}
            placeholder="그룹에 대한 설명과 여행 테마를 작성해보세요"
            multiline
            numberOfLines={4}
            maxLength={500}
            showCharCount
            error={descriptionError}
            helperText="여행 지역이나 분위기를 적으면 더 잘 맞는 동행자를 찾을 수 있어요."
          />
        </View>

        {/* Public/Private Toggle */}
        <View style={styles.section}>
          <View
            style={[
              styles.toggleRow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.md,
              },
            ]}
          >
            <View style={styles.toggleInfo}>
              <View style={styles.toggleHeader}>
                <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>공개 그룹</Text>
                <Badge
                  label={isPublic ? '공개' : '비공개'}
                  tone={isPublic ? 'success' : 'warning'}
                  size="sm"
                />
              </View>
              <Text style={[styles.toggleDescription, { color: colors.textMuted }]}>
                {isPublic
                  ? '누구나 그룹을 검색하고 자유롭게 참여할 수 있습니다.'
                  : '초대를 받은 동행자만 참여할 수 있습니다.'}
              </Text>
            </View>
            <Switch
              value={isPublic}
              onValueChange={setIsPublic}
              accessibilityLabel="공개 그룹 설정"
              accessibilityHint="켜면 누구나 그룹을 검색하고 참여할 수 있습니다"
              trackColor={{ false: colors.borderStrong, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Max Members */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, styles.sectionLabelMargin, { color: colors.textPrimary }]}>
            최대 인원
          </Text>
          <View style={styles.optionsRow}>
            {MAX_MEMBERS_OPTIONS.map((option) => {
              const selected = maxMembers === option;
              return (
                <TouchableOpacity
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={`최대 인원 ${option}명`}
                  accessibilityState={{ selected }}
                  hitSlop={layout.hitSlop}
                  activeOpacity={0.8}
                  style={[
                    styles.optionButton,
                    {
                      minHeight: layout.minTouchSize,
                      borderRadius: radii.full,
                      backgroundColor: selected ? colors.primary : colors.surface,
                      borderColor: selected ? colors.primary : colors.borderStrong,
                    },
                  ]}
                  onPress={() => setMaxMembers(option)}
                >
                  <Text
                    style={[
                      styles.optionButtonText,
                      { color: selected ? colors.onPrimary : colors.textPrimary },
                    ]}
                  >
                    {option}명
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Tips Card */}
        <View
          style={[
            styles.tipsSection,
            {
              backgroundColor: colors.infoBg,
              borderColor: colors.info,
              borderRadius: radii.md,
            },
          ]}
        >
          <Text style={[styles.tipsTitle, { color: colors.infoText }]}>💡 그룹 생성 팁</Text>
          <Text style={[styles.tipItem, { color: colors.infoText }]}>
            • 목적지와 시기가 드러나는 명확한 그룹 이름을 사용하세요.
          </Text>
          <Text style={[styles.tipItem, { color: colors.infoText }]}>
            • 그룹의 목적과 원하는 여행 스타일을 설명에 작성하세요.
          </Text>
          <Text style={[styles.tipItem, { color: colors.infoText }]}>
            • 여행 지역이나 테마를 포함하면 관심 있는 동행자가 쉽게 찾을 수 있어요.
          </Text>
        </View>
      </ScrollView>

      {/* Footer CTA */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <Button
          title="그룹 만들기"
          onPress={handleCreate}
          loading={isLoading}
          fullWidth
          size="lg"
        />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 28,
  },
  section: {
    marginBottom: 22,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionLabelMargin: {
    marginBottom: 10,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  toggleInfo: {
    flex: 1,
  },
  toggleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleDescription: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  optionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  optionButton: {
    minWidth: 68,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
  },
  optionButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  tipsSection: {
    borderWidth: 1,
    padding: 16,
    marginTop: 4,
  },
  tipsTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 10,
  },
  tipItem: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 2,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
  },
});

export default CreateGroupScreen;
