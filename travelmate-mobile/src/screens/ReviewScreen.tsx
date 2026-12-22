/**
 * Review Write Screen — post-travel mutual review
 * Accessible 48x48 star touch targets, high-contrast summary, FormInput, and safe area footer
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { apiClient } from '../services/apiClient';
import { useTheme } from '../contexts/ThemeContext';
import { Badge, Button, FormInput } from '../components/ui';

type ReviewScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Review'
>;

type ReviewScreenRouteProp = RouteProp<RootStackParamList, 'Review'>;

interface Props {
  navigation: ReviewScreenNavigationProp;
  route: ReviewScreenRouteProp;
}

interface ReviewCriterion {
  key: string;
  label: string;
  description: string;
}

const CRITERIA: ReviewCriterion[] = [
  { key: 'punctuality', label: '시간 약속', description: '약속 시간을 잘 지켰나요?' },
  { key: 'manner', label: '매너', description: '함께 있을 때 매너가 좋았나요?' },
  { key: 'communication', label: '소통', description: '의사소통이 원활했나요?' },
  { key: 'retravelWillingness', label: '재동행 의사', description: '다시 함께 여행하고 싶은가요?' },
];

const ReviewScreen: React.FC<Props> = ({ navigation, route }) => {
  const { matchId, targetUserNickname } = route.params;
  const { theme } = useTheme();
  const { colors, radii, layout, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [ratings, setRatings] = useState<Record<string, number>>({
    punctuality: 0,
    manner: 0,
    communication: 0,
    retravelWillingness: 0,
  });
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const ratedCount = CRITERIA.filter((c) => ratings[c.key] > 0).length;
  const remainingCount = CRITERIA.length - ratedCount;
  const isComplete = remainingCount === 0;

  const ratingSum = Object.values(ratings).reduce((sum, r) => sum + r, 0);
  const overallRating = ratingSum / CRITERIA.length;
  const displayRating = ratedCount > 0 ? ratingSum / ratedCount : 0;

  const handleRating = (key: string, value: number) => {
    setRatings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    if (!isComplete) {
      Alert.alert('알림', `아직 평가하지 않은 항목이 ${remainingCount}개 있습니다.`);
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post('/reviews', {
        matchId,
        ratings,
        overallRating: Math.round(overallRating * 10) / 10,
        comment: comment.trim() || undefined,
      });
      Alert.alert('완료', '리뷰가 등록되었습니다.', [
        { text: '확인', onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      Alert.alert('오류', '리뷰 등록에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStarRow = (criterion: ReviewCriterion) => {
    const currentRating = ratings[criterion.key];
    return (
      <View style={styles.starRow} accessibilityRole="radiogroup" accessibilityLabel={criterion.label}>
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= currentRating;
          return (
            <TouchableOpacity
              key={star}
              onPress={() => handleRating(criterion.key, star)}
              accessibilityRole="button"
              accessibilityLabel={`${criterion.label} ${star}점`}
              accessibilityState={{ selected: star === currentRating }}
              hitSlop={layout.hitSlop}
              activeOpacity={0.7}
              style={[
                styles.starButton,
                {
                  borderRadius: radii.md,
                  backgroundColor: isFilled ? colors.warningBg : colors.surfaceMuted,
                  borderColor: isFilled ? colors.starFilled : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.star,
                  { color: isFilled ? colors.starFilled : colors.starEmpty },
                ]}
                accessibilityElementsHidden
              >
                {isFilled ? '★' : '☆'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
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
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {targetUserNickname}님과의 동행은 어떠셨나요?
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            솔직한 리뷰는 다른 여행자가 믿고 동행하는 데 큰 도움이 됩니다.
          </Text>
        </View>

        {/* Rating Criteria */}
        {CRITERIA.map((criterion) => {
          const currentRating = ratings[criterion.key];
          return (
            <View
              key={criterion.key}
              style={[
                styles.criterionCard,
                shadows.sm,
                {
                  backgroundColor: colors.surface,
                  borderColor: currentRating > 0 ? colors.primaryBorder : colors.border,
                  borderRadius: radii.lg,
                },
              ]}
            >
              <View style={styles.criterionHeader}>
                <View style={styles.criterionTitleBlock}>
                  <Text style={[styles.criterionLabel, { color: colors.textPrimary }]}>
                    {criterion.label}
                  </Text>
                  <Text style={[styles.criterionDesc, { color: colors.textMuted }]}>
                    {criterion.description}
                  </Text>
                </View>
                <Badge
                  label={currentRating > 0 ? `${currentRating} / 5` : '미선택'}
                  tone={currentRating > 0 ? 'primary' : 'neutral'}
                  size="md"
                />
              </View>
              {renderStarRow(criterion)}
            </View>
          );
        })}

        {/* Overall Score Card */}
        <View
          style={[
            styles.overallCard,
            {
              backgroundColor: colors.primarySoft,
              borderColor: colors.primaryBorder,
              borderRadius: radii.lg,
            },
          ]}
        >
          <View style={styles.overallTextWrap}>
            <Text style={[styles.overallLabel, { color: colors.textPrimary }]}>종합 평점</Text>
            <Text style={[styles.overallSubtext, { color: colors.textSecondary }]}>
              {remainingCount > 0
                ? `미입력 항목 ${remainingCount}개 남음 (${ratedCount}/${CRITERIA.length} 완료)`
                : '모든 항목 평가 완료! 리뷰를 등록할 수 있어요.'}
            </Text>
          </View>
          <View style={styles.overallScoreWrap}>
            <Text style={[styles.overallValue, { color: colors.primary }]}>
              {ratedCount > 0 ? displayRating.toFixed(1) : '-'}
            </Text>
            <Text style={[styles.overallMax, { color: colors.textSecondary }]}>/ 5.0</Text>
          </View>
        </View>

        {/* Comment */}
        <View style={styles.commentSection}>
          <FormInput
            label="한 줄 리뷰 (선택)"
            value={comment}
            onChangeText={setComment}
            placeholder="함께한 여행에 대한 소감을 남겨주세요"
            multiline
            numberOfLines={4}
            maxLength={300}
            showCharCount
            helperText="따뜻한 후기는 동행자의 신뢰도를 높여줍니다."
          />
        </View>
      </ScrollView>

      {/* Sticky Footer with Visual Hint & Submit Button */}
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
        {!isComplete && (
          <View
            accessibilityRole="alert"
            style={[
              styles.hintBanner,
              {
                backgroundColor: colors.warningBg,
                borderColor: colors.warning,
                borderRadius: radii.sm,
              },
            ]}
          >
            <Text style={[styles.hintText, { color: colors.warningText }]}>
              남은 평가 항목 {remainingCount}개의 별점을 선택하면 등록할 수 있어요.
            </Text>
          </View>
        )}

        <Button
          title={submitting ? '등록 중...' : '리뷰 등록'}
          onPress={handleSubmit}
          loading={submitting}
          disabled={!isComplete}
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
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 28,
  },
  header: {
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 28,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  criterionCard: {
    marginBottom: 12,
    padding: 16,
    borderWidth: 1,
  },
  criterionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
    gap: 12,
  },
  criterionTitleBlock: {
    flex: 1,
  },
  criterionLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  criterionDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  starRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  starButton: {
    flex: 1,
    minWidth: 48,
    minHeight: 48,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  star: {
    fontSize: 26,
    lineHeight: 30,
  },
  overallCard: {
    marginTop: 4,
    padding: 18,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  overallTextWrap: {
    flex: 1,
  },
  overallLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  overallSubtext: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 4,
    lineHeight: 18,
  },
  overallScoreWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  overallValue: {
    fontSize: 28,
    fontWeight: '800',
  },
  overallMax: {
    fontSize: 13,
    fontWeight: '600',
  },
  commentSection: {
    marginTop: 18,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  hintBanner: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hintText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default ReviewScreen;
