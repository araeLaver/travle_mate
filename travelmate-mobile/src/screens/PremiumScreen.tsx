/**
 * Premium Screen for TravelMate Mobile
 * High-contrast hero/subscription views, overlap-free plan selection cards,
 * unified StateView error recovery, and SafeArea-aware Button actions
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useTheme } from '../contexts/ThemeContext';
import { Button, Badge, StateView } from '../components/ui';
import { ListSkeleton } from '../components/SkeletonLoader';
import {
  paymentService,
  Product,
  SubscriptionStatus,
  PRODUCT_IDS,
  ProductId,
} from '../services/paymentService';

type PremiumScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Premium'>;

interface Props {
  navigation: PremiumScreenNavigationProp;
}

const PremiumScreen: React.FC<Props> = () => {
  const { theme } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [products, setProducts] = useState<Product[]>([]);
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<ProductId>(PRODUCT_IDS.PREMIUM_YEARLY);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      await paymentService.initialize();
      const [loadedProducts, status] = await Promise.all([
        paymentService.loadProducts(),
        paymentService.getSubscriptionStatus(),
      ]);

      setProducts(loadedProducts);
      setSubscriptionStatus(status);

      const hasYearly = loadedProducts.some(
        (p) => p.productId === PRODUCT_IDS.PREMIUM_YEARLY
      );
      const hasMonthly = loadedProducts.some(
        (p) => p.productId === PRODUCT_IDS.PREMIUM_MONTHLY
      );
      if (!hasYearly && hasMonthly) {
        setSelectedPlan(PRODUCT_IDS.PREMIUM_MONTHLY);
      }
    } catch (error) {
      console.error('Failed to load premium data:', error);
      setLoadError('구독 정보를 불러오는 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePurchase = async () => {
    if (isPurchasing) return;

    setIsPurchasing(true);
    try {
      const success = await paymentService.purchaseProduct(selectedPlan);
      if (success) {
        const status = await paymentService.getSubscriptionStatus();
        setSubscriptionStatus(status);
      }
    } catch (error) {
      console.error('Purchase failed:', error);
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleRestore = async () => {
    if (isPurchasing) return;
    setIsPurchasing(true);
    try {
      await paymentService.restorePurchases();
      const status = await paymentService.getSubscriptionStatus();
      setSubscriptionStatus(status);
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleCancelSubscription = () => {
    Alert.alert(
      '구독 취소',
      '정말로 구독을 취소하시겠습니까? 현재 구독 기간이 끝날 때까지 프리미엄 기능을 계속 이용할 수 있습니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '구독 취소',
          style: 'destructive',
          onPress: async () => {
            setIsCancelling(true);
            try {
              const success = await paymentService.cancelSubscription();
              if (success) {
                Alert.alert('구독 취소 완료', '구독이 취소되었습니다.');
                const status = await paymentService.getSubscriptionStatus();
                setSubscriptionStatus(status);
              } else {
                Alert.alert('오류', '구독 취소에 실패했습니다. 잠시 후 다시 시도해 주세요.');
              }
            } finally {
              setIsCancelling(false);
            }
          },
        },
      ]
    );
  };

  const premiumFeatures = paymentService.getPremiumFeatures();

  const getSubscriptionProduct = (productId: ProductId): Product | undefined => {
    return products.find((p) => p.productId === productId);
  };

  const monthlyProduct = getSubscriptionProduct(PRODUCT_IDS.PREMIUM_MONTHLY);
  const yearlyProduct = getSubscriptionProduct(PRODUCT_IDS.PREMIUM_YEARLY);

  const formatYearlyMonthlyDetail = (product: Product): string => {
    const monthly = Math.round(product.priceAmountMicros / 12 / 1_000_000);
    if (monthly > 0) {
      return `월 약 ${monthly.toLocaleString()}원 · 2개월 무료 혜택`;
    }
    return '연간 결제로 2개월 무료 혜택';
  };

  if (isLoading) {
    return <ListSkeleton count={5} />;
  }

  if (loadError) {
    return (
      <View
        style={[
          styles.stateContainer,
          { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <StateView
          icon="⚠️"
          title="구독 정보를 불러올 수 없습니다"
          description={loadError}
          actionLabel="다시 시도"
          onAction={loadData}
          secondaryActionLabel="구매 복원"
          onSecondaryAction={handleRestore}
        />
      </View>
    );
  }

  // Active subscription view
  if (subscriptionStatus?.isActive) {
    return (
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.activeSubscriptionContainer,
            { backgroundColor: colors.primary },
          ]}
        >
          <Text style={styles.crownIcon} accessibilityElementsHidden>
            👑
          </Text>
          <Text style={[styles.activeTitle, { color: colors.onPrimary }]}>
            프리미엄 회원
          </Text>
          <Text style={[styles.activeSubtitle, { color: colors.onPrimaryMuted }]}>
            모든 프리미엄 기능을 이용하고 계십니다
          </Text>

          <View
            style={[
              styles.subscriptionDetails,
              { borderRadius: radii.md },
            ]}
          >
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.onPrimaryMuted }]}>
                구독 플랜
              </Text>
              <Text style={[styles.detailValue, { color: colors.onPrimary }]}>
                {subscriptionStatus.planId?.includes('yearly') ? '연간' : '월간'} 구독
              </Text>
            </View>
            {subscriptionStatus.expiresAt ? (
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.onPrimaryMuted }]}>
                  다음 결제일
                </Text>
                <Text style={[styles.detailValue, { color: colors.onPrimary }]}>
                  {new Date(subscriptionStatus.expiresAt).toLocaleDateString('ko-KR')}
                </Text>
              </View>
            ) : null}
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.onPrimaryMuted }]}>
                자동 갱신
              </Text>
              <Text style={[styles.detailValue, { color: colors.onPrimary }]}>
                {subscriptionStatus.autoRenew ? '활성화' : '비활성화'}
              </Text>
            </View>
          </View>
        </View>

        {/* Features List */}
        <View style={styles.featuresSection}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            이용 가능한 기능
          </Text>
          {premiumFeatures.map((feature) => (
            <View
              key={feature.id}
              style={[
                styles.featureItem,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.md,
                },
                shadows.sm,
              ]}
            >
              <View
                style={[
                  styles.featureIconWrap,
                  { backgroundColor: colors.primarySoft, borderRadius: radii.sm },
                ]}
              >
                <Text style={styles.featureIcon} accessibilityElementsHidden>
                  {feature.icon}
                </Text>
              </View>
              <View style={styles.featureContent}>
                <Text style={[styles.featureTitle, { color: colors.textPrimary }]}>
                  {feature.title}
                </Text>
                <Text style={[styles.featureDescription, { color: colors.textMuted }]}>
                  {feature.description}
                </Text>
              </View>
              <Text
                style={[styles.checkmark, { color: colors.success }]}
                accessibilityLabel="이용 가능"
              >
                ✓
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.actionsSection}>
          <Button
            title="구독 취소"
            variant="danger"
            size="md"
            fullWidth
            loading={isCancelling}
            onPress={handleCancelSubscription}
          />
        </View>
      </ScrollView>
    );
  }

  const hasAvailablePlans = Boolean(yearlyProduct || monthlyProduct);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Section */}
      <View style={[styles.heroSection, { backgroundColor: colors.primary }]}>
        <Text style={styles.heroIcon} accessibilityElementsHidden>
          👑
        </Text>
        <Text style={[styles.heroTitle, { color: colors.onPrimary }]}>
          Fryndo Premium
        </Text>
        <Text style={[styles.heroSubtitle, { color: colors.onPrimaryMuted }]}>
          프리미엄 기능으로 여행을 더욱 특별하게
        </Text>
      </View>

      {/* Features List */}
      <View style={styles.featuresSection}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          프리미엄 혜택
        </Text>
        {premiumFeatures.map((feature) => (
          <View
            key={feature.id}
            style={[
              styles.featureItem,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.md,
              },
              shadows.sm,
            ]}
          >
            <View
              style={[
                styles.featureIconWrap,
                { backgroundColor: colors.primarySoft, borderRadius: radii.sm },
              ]}
            >
              <Text style={styles.featureIcon} accessibilityElementsHidden>
                {feature.icon}
              </Text>
            </View>
            <View style={styles.featureContent}>
              <Text style={[styles.featureTitle, { color: colors.textPrimary }]}>
                {feature.title}
              </Text>
              <Text style={[styles.featureDescription, { color: colors.textMuted }]}>
                {feature.description}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Plan Selection */}
      <View style={styles.plansSection}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          구독 플랜 선택
        </Text>

        {!hasAvailablePlans ? (
          <StateView
            compact
            icon="💳"
            title="구독 상품을 불러올 수 없습니다"
            description="스토어 연결 상태를 확인한 뒤 다시 시도해 주세요."
            actionLabel="다시 시도"
            onAction={loadData}
            secondaryActionLabel="구매 복원"
            onSecondaryAction={handleRestore}
          />
        ) : (
          <View accessibilityRole="radiogroup" accessibilityLabel="구독 플랜">
            {/* Yearly Plan */}
            {yearlyProduct ? (
              <TouchableOpacity
                style={[
                  styles.planCard,
                  {
                    backgroundColor:
                      selectedPlan === PRODUCT_IDS.PREMIUM_YEARLY
                        ? colors.primarySoft
                        : colors.surface,
                    borderColor:
                      selectedPlan === PRODUCT_IDS.PREMIUM_YEARLY
                        ? colors.primary
                        : colors.border,
                    borderRadius: radii.lg,
                  },
                  shadows.sm,
                ]}
                onPress={() => setSelectedPlan(PRODUCT_IDS.PREMIUM_YEARLY)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: selectedPlan === PRODUCT_IDS.PREMIUM_YEARLY,
                }}
                accessibilityLabel={`연간 구독, 추천, ${yearlyProduct.price}년, 2개월 무료`}
              >
                <View style={styles.planHeader}>
                  <View style={styles.planTitleGroup}>
                    <Text style={[styles.planTitle, { color: colors.textPrimary }]}>
                      연간 구독
                    </Text>
                    <Badge label="추천 · 2개월 무료" tone="warning" size="sm" />
                  </View>

                  <View
                    style={[
                      styles.radioIndicator,
                      {
                        borderColor:
                          selectedPlan === PRODUCT_IDS.PREMIUM_YEARLY
                            ? colors.primary
                            : colors.borderStrong,
                        backgroundColor:
                          selectedPlan === PRODUCT_IDS.PREMIUM_YEARLY
                            ? colors.primary
                            : 'transparent',
                      },
                    ]}
                  >
                    {selectedPlan === PRODUCT_IDS.PREMIUM_YEARLY ? (
                      <Text
                        style={[styles.radioCheck, { color: colors.onPrimary }]}
                        accessibilityElementsHidden
                      >
                        ✓
                      </Text>
                    ) : null}
                  </View>
                </View>

                <Text style={[styles.planPrice, { color: colors.textPrimary }]}>
                  {yearlyProduct.price}
                  <Text style={[styles.planPeriod, { color: colors.textMuted }]}>
                    {' '}/ 년
                  </Text>
                </Text>
                <Text style={[styles.planPriceDetail, { color: colors.textSecondary }]}>
                  {formatYearlyMonthlyDetail(yearlyProduct)}
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* Monthly Plan */}
            {monthlyProduct ? (
              <TouchableOpacity
                style={[
                  styles.planCard,
                  {
                    backgroundColor:
                      selectedPlan === PRODUCT_IDS.PREMIUM_MONTHLY
                        ? colors.primarySoft
                        : colors.surface,
                    borderColor:
                      selectedPlan === PRODUCT_IDS.PREMIUM_MONTHLY
                        ? colors.primary
                        : colors.border,
                    borderRadius: radii.lg,
                  },
                  shadows.sm,
                ]}
                onPress={() => setSelectedPlan(PRODUCT_IDS.PREMIUM_MONTHLY)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: selectedPlan === PRODUCT_IDS.PREMIUM_MONTHLY,
                }}
                accessibilityLabel={`월간 구독, ${monthlyProduct.price}월, 언제든 취소 가능`}
              >
                <View style={styles.planHeader}>
                  <View style={styles.planTitleGroup}>
                    <Text style={[styles.planTitle, { color: colors.textPrimary }]}>
                      월간 구독
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.radioIndicator,
                      {
                        borderColor:
                          selectedPlan === PRODUCT_IDS.PREMIUM_MONTHLY
                            ? colors.primary
                            : colors.borderStrong,
                        backgroundColor:
                          selectedPlan === PRODUCT_IDS.PREMIUM_MONTHLY
                            ? colors.primary
                            : 'transparent',
                      },
                    ]}
                  >
                    {selectedPlan === PRODUCT_IDS.PREMIUM_MONTHLY ? (
                      <Text
                        style={[styles.radioCheck, { color: colors.onPrimary }]}
                        accessibilityElementsHidden
                      >
                        ✓
                      </Text>
                    ) : null}
                  </View>
                </View>

                <Text style={[styles.planPrice, { color: colors.textPrimary }]}>
                  {monthlyProduct.price}
                  <Text style={[styles.planPeriod, { color: colors.textMuted }]}>
                    {' '}/ 월
                  </Text>
                </Text>
                <Text style={[styles.planPriceDetail, { color: colors.textSecondary }]}>
                  언제든 취소 가능
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </View>

      {/* Purchase & Restore Actions */}
      {hasAvailablePlans ? (
        <View style={styles.actionsSection}>
          <Button
            title="프리미엄 시작하기"
            variant="primary"
            size="lg"
            fullWidth
            loading={isPurchasing}
            disabled={isPurchasing}
            onPress={handlePurchase}
            accessibilityHint="선택한 구독 플랜으로 프리미엄 결제를 시작합니다"
          />

          <Button
            title="구매 복원"
            variant="ghost"
            size="md"
            fullWidth
            disabled={isPurchasing}
            onPress={handleRestore}
            accessibilityHint="이전 결제 내역을 복원합니다"
          />
        </View>
      ) : null}

      {/* Terms */}
      <Text style={[styles.termsText, { color: colors.textMuted }]}>
        구독은 현재 기간이 끝나기 24시간 전에 자동으로 갱신됩니다.{'\n'}
        구독은 스토어 계정 설정에서 언제든지 취소할 수 있습니다.
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  stateContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  heroSection: {
    paddingTop: 32,
    paddingBottom: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  heroIcon: {
    fontSize: 56,
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 22,
  },
  featuresSection: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 14,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  featureIconWrap: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  featureIcon: {
    fontSize: 22,
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  featureDescription: {
    fontSize: 13,
    lineHeight: 19,
  },
  checkmark: {
    fontSize: 20,
    fontWeight: '700',
    marginLeft: 8,
  },
  plansSection: {
    paddingHorizontal: 20,
    marginTop: 16,
    marginBottom: 20,
  },
  planCard: {
    padding: 18,
    marginBottom: 12,
    borderWidth: 2,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  planTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  planTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  radioIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioCheck: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 16,
  },
  planPrice: {
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 4,
  },
  planPeriod: {
    fontSize: 15,
    fontWeight: '500',
  },
  planPriceDetail: {
    fontSize: 14,
    fontWeight: '500',
  },
  actionsSection: {
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 16,
  },
  termsText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  activeSubscriptionContainer: {
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  crownIcon: {
    fontSize: 56,
    marginBottom: 14,
  },
  activeTitle: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
  },
  activeSubtitle: {
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 22,
  },
  subscriptionDetails: {
    backgroundColor: 'rgba(15, 23, 42, 0.24)',
    padding: 16,
    width: '100%',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '700',
  },
});

export default PremiumScreen;
