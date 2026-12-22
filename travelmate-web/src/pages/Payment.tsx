/**
 * Payment Page
 * 결제 및 구독 관리 페이지
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  paymentService,
  PointProduct,
  SubscriptionProduct,
  SubscriptionInfo,
  PaymentHistory,
  Page,
} from '../services/paymentService';
import PageBackground from '../components/PageBackground';

type TabType = 'points' | 'subscription' | 'history';

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
  transition: { duration: 0.3 },
};

const Payment: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabType>('points');
  const [pointProducts, setPointProducts] = useState<PointProduct[]>([]);
  const [subscriptionProducts, setSubscriptionProducts] = useState<SubscriptionProduct[]>([]);
  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<Page<PaymentHistory> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<PointProduct | SubscriptionProduct | null>(
    null
  );
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [couponCode, setCouponCode] = useState('');
  const [couponResult, setCouponResult] = useState<{ discount: number; message: string } | null>(
    null
  );

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: 'points', label: '포인트 충전', icon: '💰' },
    { id: 'subscription', label: '구독 관리', icon: '⭐' },
    { id: 'history', label: '결제 내역', icon: '📋' },
  ];

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      if (activeTab === 'points') {
        const products = await paymentService.getPointProducts();
        setPointProducts(products);
      } else if (activeTab === 'subscription') {
        const [products, info] = await Promise.all([
          paymentService.getSubscriptionProducts(),
          paymentService.getSubscriptionInfo(),
        ]);
        setSubscriptionProducts(products);
        setSubscriptionInfo(info);
      } else if (activeTab === 'history') {
        const history = await paymentService.getPaymentHistory();
        setPaymentHistory(history);
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApplyCoupon = async () => {
    if (!couponCode || !selectedProduct) return;

    try {
      const price =
        'points' in selectedProduct
          ? (selectedProduct as PointProduct).price
          : billingCycle === 'yearly'
            ? (selectedProduct as SubscriptionProduct).yearlyPrice
            : (selectedProduct as SubscriptionProduct).monthlyPrice;

      const result = await paymentService.applyCoupon(couponCode, price);
      setCouponResult({
        discount: result.discountAmount || 0,
        message: result.message,
      });
    } catch {
      setCouponResult({ discount: 0, message: '쿠폰 적용에 실패했습니다.' });
    }
  };

  const handlePurchase = async () => {
    if (!selectedProduct) return;

    try {
      const isPointProduct = 'points' in selectedProduct;
      const response = await paymentService.preparePayment({
        productType: isPointProduct ? 'POINTS' : 'SUBSCRIPTION',
        productId: selectedProduct.productId,
        quantity: !isPointProduct && billingCycle === 'yearly' ? 12 : 1,
        couponCode: couponResult?.discount ? couponCode : undefined,
      });

      // Toss Payments SDK로 결제 위젯 실행
      const { loadTossPayments } = await import('@tosspayments/tosspayments-sdk');
      const tossPayments = await loadTossPayments(response.clientKey);
      const payment = tossPayments.payment({ customerKey: response.customerKey });

      await payment.requestPayment({
        method: 'CARD',
        amount: { currency: 'KRW', value: response.finalAmount },
        orderId: response.orderId,
        orderName: response.orderName,
        successUrl: response.successUrl || `${window.location.origin}/payment/success`,
        failUrl: response.failUrl || `${window.location.origin}/payment/fail`,
      });
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      if (err.code === 'USER_CANCEL') return;
      // eslint-disable-next-line no-console
      console.error('Payment failed:', error);
      alert(err.message || '결제에 실패했습니다.');
    }
  };

  const handleCancelSubscription = async () => {
    if (!window.confirm('구독을 취소하시겠습니까? 남은 기간까지는 계속 이용 가능합니다.')) return;

    try {
      const result = await paymentService.cancelSubscription('사용자 요청');
      setSubscriptionInfo(result);
      alert('구독이 취소되었습니다.');
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Cancel failed:', error);
      alert('구독 취소에 실패했습니다.');
    }
  };

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setSelectedProduct(null);
    setCouponCode('');
    setCouponResult(null);
  };

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#fafafa] dark:bg-[#0a0a0b] relative overflow-hidden pb-36">
      <PageBackground />

      {/* Header */}
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bg-gradient-to-r from-emerald-700 to-blue-700 text-white relative z-10"
      >
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="뒤로 가기"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-semibold text-white transition-colors"
            >
              <span aria-hidden="true">←</span>
              <span>뒤로</span>
            </button>
          </div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <span className="text-4xl" aria-hidden="true">
              💳
            </span>
            결제
          </h1>
          <p className="mt-2 text-emerald-50">포인트 충전 및 프리미엄 구독 관리</p>
        </div>
      </motion.header>

      {/* Tabs */}
      <div className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl border-b border-gray-200/80 dark:border-gray-700/80 shadow-sm relative z-20">
        <div className="max-w-7xl mx-auto px-4">
          <div
            role="tablist"
            aria-label="결제 및 구독 탭"
            className="flex overflow-x-auto scrollbar-hide"
          >
            {tabs.map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-2 min-h-[44px] px-6 py-4 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'text-emerald-700 dark:text-emerald-300 border-emerald-700 dark:border-emerald-400'
                    : 'text-gray-700 dark:text-gray-300 border-transparent hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <span aria-hidden="true">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-8 relative z-10">
        {isLoading ? (
          <div className="flex justify-center py-12" role="status" aria-label="불러오는 중">
            <div
              className="w-10 h-10 border-4 border-emerald-200 dark:border-emerald-800 border-t-emerald-700 rounded-full animate-spin"
              aria-hidden="true"
            />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {/* Points Tab */}
            {activeTab === 'points' && (
              <motion.div
                key="points"
                role="tabpanel"
                {...fadeInUp}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
              >
                {pointProducts.map((product, index) => {
                  const isSelected = selectedProduct?.productId === product.productId;
                  return (
                    <motion.div
                      key={product.productId}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      onClick={() => setSelectedProduct(product)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedProduct(product);
                        }
                      }}
                      className={`relative bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl p-6 rounded-2xl border-2 cursor-pointer transition-all hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                        isSelected
                          ? 'border-emerald-600 ring-2 ring-emerald-200 dark:ring-emerald-800'
                          : 'border-gray-200/80 dark:border-gray-700/80 hover:border-emerald-400 dark:hover:border-emerald-500'
                      }`}
                    >
                      {product.isBestValue && (
                        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 px-4 py-1 bg-gradient-to-r from-amber-700 to-orange-700 text-white text-xs font-bold rounded-full shadow-lg whitespace-nowrap">
                          BEST VALUE
                        </div>
                      )}
                      {product.badge && (
                        <div className="absolute -top-2 -right-2 px-3 py-1 bg-red-700 text-white text-xs font-bold rounded-full shadow-lg">
                          {product.badge}
                        </div>
                      )}

                      <div className="text-center">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                          {product.name}
                        </h3>
                        <p className="text-4xl font-bold text-emerald-700 dark:text-emerald-300 mt-3">
                          {product.points.toLocaleString()}
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-300">포인트</p>

                        <div className="mt-4">
                          {product.discountPercent > 0 && (
                            <p className="text-sm text-gray-600 dark:text-gray-300 line-through">
                              {paymentService.formatCurrency(product.originalPrice)}
                            </p>
                          )}
                          <p className="text-xl font-bold text-gray-900 dark:text-white">
                            {paymentService.formatCurrency(product.price)}
                          </p>
                          {product.discountPercent > 0 && (
                            <span className="inline-block mt-1 px-2.5 py-0.5 bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-bold rounded-full">
                              {product.discountPercent}% 할인
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}

            {/* Subscription Tab */}
            {activeTab === 'subscription' && (
              <motion.div key="subscription" role="tabpanel" {...fadeInUp}>
                {/* Current subscription info */}
                {subscriptionInfo && subscriptionInfo.tier !== 'FREE' && (
                  <div className="mb-8 p-6 bg-gradient-to-r from-blue-700 to-purple-700 rounded-2xl text-white shadow-xl">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm text-white/90">현재 구독</p>
                        <h3 className="text-2xl font-bold flex items-center gap-2">
                          <span aria-hidden="true">
                            {paymentService.getSubscriptionTierInfo(subscriptionInfo.tier).icon}
                          </span>
                          {subscriptionInfo.tier}
                        </h3>
                        {subscriptionInfo.endDate && (
                          <p className="text-sm mt-1 text-white/95">
                            {paymentService.getDaysRemaining(subscriptionInfo.endDate)}일 남음 (
                            {paymentService.formatDate(subscriptionInfo.endDate)}까지)
                          </p>
                        )}
                      </div>
                      {subscriptionInfo.status === 'ACTIVE' && subscriptionInfo.autoRenew && (
                        <button
                          type="button"
                          onClick={handleCancelSubscription}
                          className="min-h-[44px] px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl text-sm font-semibold text-white transition-colors"
                        >
                          구독 취소
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Billing cycle toggle */}
                <div className="flex justify-center mb-8">
                  <div
                    role="group"
                    aria-label="결제 주기 선택"
                    className="inline-flex items-center bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl rounded-xl p-1.5 border border-gray-200 dark:border-gray-700"
                  >
                    <button
                      type="button"
                      aria-pressed={billingCycle === 'monthly'}
                      onClick={() => setBillingCycle('monthly')}
                      className={`min-h-[44px] px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                        billingCycle === 'monthly'
                          ? 'bg-gradient-to-r from-emerald-700 to-blue-700 text-white shadow-lg'
                          : 'text-gray-700 dark:text-gray-200 hover:text-gray-900 dark:hover:text-white'
                      }`}
                    >
                      월간
                    </button>
                    <button
                      type="button"
                      aria-pressed={billingCycle === 'yearly'}
                      onClick={() => setBillingCycle('yearly')}
                      className={`min-h-[44px] px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                        billingCycle === 'yearly'
                          ? 'bg-gradient-to-r from-emerald-700 to-blue-700 text-white shadow-lg'
                          : 'text-gray-700 dark:text-gray-200 hover:text-gray-900 dark:hover:text-white'
                      }`}
                    >
                      연간{' '}
                      <span
                        className={`ml-1 font-bold ${
                          billingCycle === 'yearly'
                            ? 'text-emerald-100'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        2개월 무료
                      </span>
                    </button>
                  </div>
                </div>

                {/* Products */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {subscriptionProducts.map((product, index) => {
                    const isSelected = selectedProduct?.productId === product.productId;
                    const monthlyEquivalent =
                      billingCycle === 'yearly' ? product.yearlyPrice / 12 : product.monthlyPrice;
                    const savings = paymentService.calculateYearlySavings(
                      product.monthlyPrice,
                      product.yearlyPrice
                    );

                    return (
                      <motion.div
                        key={product.productId}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        onClick={() => setSelectedProduct(product)}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedProduct(product);
                          }
                        }}
                        className={`relative bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl p-6 rounded-2xl border-2 cursor-pointer transition-all hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                          isSelected
                            ? 'border-emerald-600 ring-2 ring-emerald-200 dark:ring-emerald-800'
                            : product.isPopular
                              ? 'border-purple-600 dark:border-purple-400'
                              : 'border-gray-200/80 dark:border-gray-700/80 hover:border-emerald-400 dark:hover:border-emerald-500'
                        }`}
                      >
                        {product.isPopular && (
                          <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 px-4 py-1 bg-purple-700 text-white text-xs font-bold rounded-full shadow-lg">
                            POPULAR
                          </div>
                        )}

                        <div className="text-center">
                          <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                            {product.name}
                          </h3>

                          <div className="mt-4">
                            <p className="text-3xl font-bold text-gray-900 dark:text-white">
                              {paymentService.formatCurrency(monthlyEquivalent)}
                              <span className="text-sm font-normal text-gray-600 dark:text-gray-300">
                                /월
                              </span>
                            </p>
                            {billingCycle === 'yearly' && (
                              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 mt-1">
                                연 {paymentService.formatCurrency(savings)} 절약
                              </p>
                            )}
                          </div>

                          <ul className="mt-6 space-y-3 text-left">
                            {product.features.map((feature, idx) => (
                              <li
                                key={idx}
                                className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200"
                              >
                                <span
                                  className="text-emerald-700 dark:text-emerald-300 font-bold"
                                  aria-hidden="true"
                                >
                                  ✓
                                </span>
                                {feature}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* History Tab */}
            {activeTab === 'history' && (
              <motion.div key="history" role="tabpanel" {...fadeInUp}>
                {paymentHistory && paymentHistory.content.length > 0 ? (
                  <div className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 dark:border-gray-700/80 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80">
                            <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700 dark:text-gray-200">
                              날짜
                            </th>
                            <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700 dark:text-gray-200">
                              상품
                            </th>
                            <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700 dark:text-gray-200">
                              금액
                            </th>
                            <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700 dark:text-gray-200">
                              상태
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {paymentHistory.content.map((item, index) => (
                            <motion.tr
                              key={item.orderId}
                              initial={{ opacity: 0, x: -20 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: index * 0.05 }}
                              className="border-b border-gray-200/60 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors"
                            >
                              <td className="py-4 px-6 text-sm text-gray-900 dark:text-white">
                                {paymentService.formatDateTime(item.createdAt)}
                              </td>
                              <td className="py-4 px-6">
                                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                                  {item.productName}
                                </p>
                                <p className="text-xs text-gray-600 dark:text-gray-300 font-mono">
                                  {item.orderId}
                                </p>
                              </td>
                              <td className="py-4 px-6 text-sm font-semibold text-gray-900 dark:text-white">
                                {paymentService.formatCurrency(item.amount)}
                              </td>
                              <td className="py-4 px-6">
                                <span
                                  className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full ${
                                    item.status === 'COMPLETED'
                                      ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200'
                                      : item.status === 'PENDING'
                                        ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200'
                                        : 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200'
                                  }`}
                                >
                                  {paymentService.getPaymentStatusLabel(item.status)}
                                </span>
                              </td>
                            </motion.tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl p-12 border border-gray-200/80 dark:border-gray-700/80 text-center">
                    <span className="text-6xl mb-4 block" aria-hidden="true">
                      📋
                    </span>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                      결제 내역이 없습니다
                    </h3>
                    <p className="text-gray-600 dark:text-gray-300">
                      포인트를 충전하거나 구독을 시작해보세요!
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Purchase Panel */}
      <AnimatePresence>
        {selectedProduct && activeTab !== 'history' && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl border-t border-gray-200 dark:border-gray-700 shadow-2xl"
          >
            <div className="max-w-7xl mx-auto px-4 py-4">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex flex-col md:flex-row items-center gap-4 flex-1">
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">선택한 상품</p>
                    <p className="font-bold text-gray-900 dark:text-white">
                      {'points' in selectedProduct
                        ? (selectedProduct as PointProduct).name
                        : (selectedProduct as SubscriptionProduct).name +
                          ' (' +
                          (billingCycle === 'yearly' ? '연간' : '월간') +
                          ')'}
                    </p>
                  </div>

                  {/* Coupon input */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label="쿠폰 코드"
                      value={couponCode}
                      onChange={e => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="쿠폰 코드"
                      className="min-h-[44px] px-4 py-2 bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="min-h-[44px] px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-xl text-sm font-semibold hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                    >
                      적용
                    </button>
                  </div>
                  {couponResult && (
                    <p
                      role={couponResult.discount > 0 ? 'status' : 'alert'}
                      className={`text-sm font-medium ${
                        couponResult.discount > 0
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-red-700 dark:text-red-300'
                      }`}
                    >
                      {couponResult.message}
                      {couponResult.discount > 0 &&
                        ` (-${paymentService.formatCurrency(couponResult.discount)})`}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm text-gray-600 dark:text-gray-300">결제 금액</p>
                    <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                      {paymentService.formatCurrency(
                        ('points' in selectedProduct
                          ? (selectedProduct as PointProduct).price
                          : billingCycle === 'yearly'
                            ? (selectedProduct as SubscriptionProduct).yearlyPrice
                            : (selectedProduct as SubscriptionProduct).monthlyPrice) -
                          (couponResult?.discount || 0)
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePurchase}
                    className="min-h-[48px] px-8 py-3 bg-gradient-to-r from-emerald-700 to-blue-700 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-lg"
                  >
                    결제하기
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Payment;
