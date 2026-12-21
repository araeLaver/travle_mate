import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { notificationService } from '../services/notificationService';
import { useToast } from '../components/Toast';
import { Notification } from '../types';
import PageBackground from '../components/PageBackground';

interface NotificationPreferences {
  pushEnabled: boolean;
  groupInvite: boolean;
  newMessage: boolean;
  nftCollect: boolean;
  marketplace: boolean;
  pointTransfer: boolean;
  achievements: boolean;
  systemNotice: boolean;
}

const defaultPreferences: NotificationPreferences = {
  pushEnabled: true,
  groupInvite: true,
  newMessage: true,
  nftCollect: true,
  marketplace: true,
  pointTransfer: true,
  achievements: true,
  systemNotice: true,
};

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.3 },
};

const NotificationSettings: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultPreferences);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  // Load notifications
  const loadNotifications = useCallback(async () => {
    try {
      const [notifs, count] = await Promise.all([
        notificationService.getUnreadNotifications(),
        notificationService.getUnreadCount(),
      ]);
      setNotifications(notifs);
      setUnreadCount(count);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to load notifications:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load preferences from localStorage
  useEffect(() => {
    const savedPrefs = localStorage.getItem('notificationPreferences');
    if (savedPrefs) {
      setPreferences(JSON.parse(savedPrefs));
    }
    loadNotifications();
  }, [loadNotifications]);

  // Save preferences to localStorage
  const savePreferences = (newPrefs: NotificationPreferences) => {
    setPreferences(newPrefs);
    localStorage.setItem('notificationPreferences', JSON.stringify(newPrefs));
    showToast('설정이 저장되었습니다.', 'success');
  };

  // Toggle preference
  const handleToggle = (key: keyof NotificationPreferences) => {
    const newPrefs = { ...preferences, [key]: !preferences[key] };
    savePreferences(newPrefs);
  };

  // Mark notification as read
  const handleMarkAsRead = async (id: number) => {
    try {
      await notificationService.markAsRead([id]);
      setNotifications(prev => prev.filter(n => n.id !== id));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to mark as read:', error);
    }
  };

  // Mark all as read
  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications([]);
      setUnreadCount(0);
      showToast('모든 알림을 읽음 처리했습니다.', 'success');
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to mark all as read:', error);
      showToast('읽음 처리에 실패했습니다.', 'error');
    }
  };

  // Delete notification
  const handleDelete = async (id: number) => {
    try {
      await notificationService.deleteNotification(id);
      setNotifications(prev => prev.filter(n => n.id !== id));
      showToast('알림이 삭제되었습니다.', 'success');
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to delete notification:', error);
      showToast('삭제에 실패했습니다.', 'error');
    }
  };

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '방금 전';
    if (minutes < 60) return `${minutes}분 전`;
    if (hours < 24) return `${hours}시간 전`;
    if (days < 7) return `${days}일 전`;
    return date.toLocaleDateString('ko-KR');
  };

  // Get notification icon
  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'GROUP_INVITE':
      case 'GROUP_JOIN':
        return '👥';
      case 'NEW_MESSAGE':
        return '💬';
      case 'NFT_COLLECTED':
        return '🖼️';
      case 'MARKETPLACE_SOLD':
      case 'MARKETPLACE_PURCHASED':
        return '🛒';
      case 'POINTS_RECEIVED':
      case 'POINTS_SPENT':
        return '💰';
      case 'ACHIEVEMENT_UNLOCKED':
        return '🏆';
      default:
        return '🔔';
    }
  };

  const settingItems = [
    { key: 'groupInvite' as const, label: '그룹 초대/가입', icon: '👥' },
    { key: 'newMessage' as const, label: '새 메시지', icon: '💬' },
    { key: 'nftCollect' as const, label: 'NFT 수집/업적', icon: '🖼️' },
    { key: 'marketplace' as const, label: '마켓플레이스 거래', icon: '🛒' },
    { key: 'pointTransfer' as const, label: '포인트 전송', icon: '💰' },
    { key: 'achievements' as const, label: '업적 달성', icon: '🏆' },
    { key: 'systemNotice' as const, label: '시스템 공지', icon: '📢' },
  ];

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#fafafa] dark:bg-[#0a0a0b] relative overflow-hidden">
      <PageBackground />

      <div className="max-w-4xl mx-auto px-4 py-6 relative z-10 space-y-6">
        {/* Page Header */}
        <motion.header
          initial={{ y: -12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between gap-3"
        >
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="뒤로 가기"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/90 dark:bg-gray-900/90 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100 transition-colors"
          >
            <span aria-hidden="true">←</span>
            <span>뒤로</span>
          </button>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">알림 설정</h1>
          <div className="w-[72px]" aria-hidden="true" />
        </motion.header>

        {/* 푸시 알림 섹션 */}
        <motion.section
          {...fadeInUp}
          className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 dark:border-gray-700/80 overflow-hidden"
        >
          <div className="p-4 border-b border-gray-200/80 dark:border-gray-700/80">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">푸시 알림</h2>
          </div>
          <div className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-2xl" aria-hidden="true">
                  🔔
                </span>
                <div>
                  <label
                    htmlFor="notif-toggle-pushEnabled"
                    className="font-semibold text-gray-900 dark:text-white cursor-pointer"
                  >
                    푸시 알림 받기
                  </label>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    모든 알림을 실시간으로 받습니다
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center min-h-[44px] cursor-pointer">
                <input
                  id="notif-toggle-pushEnabled"
                  type="checkbox"
                  role="switch"
                  aria-checked={preferences.pushEnabled}
                  checked={preferences.pushEnabled}
                  onChange={() => handleToggle('pushEnabled')}
                  className="sr-only peer"
                />
                <div className="w-14 h-7 bg-gray-300 dark:bg-gray-700 peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-violet-600 peer-focus-visible:ring-offset-2 dark:peer-focus-visible:ring-offset-gray-900 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-1/2 after:-translate-y-1/2 after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-violet-600 peer-checked:to-pink-600"></div>
              </label>
            </div>
          </div>
        </motion.section>

        {/* 알림 유형 섹션 */}
        <motion.section
          {...fadeInUp}
          transition={{ delay: 0.1 }}
          className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 dark:border-gray-700/80 overflow-hidden"
        >
          <div className="p-4 border-b border-gray-200/80 dark:border-gray-700/80">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">알림 유형</h2>
          </div>
          <div className="divide-y divide-gray-200/80 dark:divide-gray-700/80">
            {settingItems.map(item => (
              <div key={item.key} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="text-xl" aria-hidden="true">
                    {item.icon}
                  </span>
                  <label
                    htmlFor={`notif-toggle-${item.key}`}
                    className={`font-medium text-gray-900 dark:text-white ${
                      preferences.pushEnabled ? 'cursor-pointer' : 'opacity-60'
                    }`}
                  >
                    {item.label}
                  </label>
                </div>
                <label className="relative inline-flex items-center min-h-[44px] cursor-pointer">
                  <input
                    id={`notif-toggle-${item.key}`}
                    type="checkbox"
                    role="switch"
                    aria-checked={preferences[item.key]}
                    checked={preferences[item.key]}
                    onChange={() => handleToggle(item.key)}
                    disabled={!preferences.pushEnabled}
                    className="sr-only peer"
                  />
                  <div
                    className={`w-14 h-7 bg-gray-300 dark:bg-gray-700 peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-violet-600 peer-focus-visible:ring-offset-2 dark:peer-focus-visible:ring-offset-gray-900 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-1/2 after:-translate-y-1/2 after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-violet-600 peer-checked:to-pink-600 ${
                      !preferences.pushEnabled ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  ></div>
                </label>
              </div>
            ))}
          </div>
        </motion.section>

        {/* 최근 알림 섹션 */}
        <motion.section
          {...fadeInUp}
          transition={{ delay: 0.2 }}
          className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 dark:border-gray-700/80 overflow-hidden"
        >
          <div className="p-4 border-b border-gray-200/80 dark:border-gray-700/80 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              최근 알림{' '}
              {unreadCount > 0 && (
                <span className="text-violet-700 dark:text-violet-300">({unreadCount})</span>
              )}
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="min-h-[40px] px-3 text-sm text-violet-700 dark:text-violet-300 font-semibold hover:underline"
              >
                모두 읽음
              </button>
            )}
          </div>

          {loading ? (
            <div
              className="flex flex-col items-center justify-center py-12"
              role="status"
              aria-label="알림을 불러오는 중"
            >
              <div
                className="w-10 h-10 border-4 border-violet-600 border-t-transparent rounded-full animate-spin"
                aria-hidden="true"
              />
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <span className="text-5xl mb-3" aria-hidden="true">
                🔕
              </span>
              <p className="text-gray-600 dark:text-gray-300">읽지 않은 알림이 없습니다</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200/80 dark:divide-gray-700/80">
              {notifications.map(notif => (
                <motion.div
                  key={notif.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="p-4 flex items-start gap-3"
                >
                  <div
                    className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center text-xl flex-shrink-0"
                    aria-hidden="true"
                  >
                    {getNotificationIcon(notif.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-gray-900 dark:text-white truncate">
                      {notif.title}
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2">
                      {notif.message}
                    </p>
                    <span className="text-xs text-gray-600 dark:text-gray-300">
                      {formatDate(notif.createdAt)}
                    </span>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(notif.id)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-bold transition-colors"
                      title="읽음 처리"
                      aria-label="읽음 처리"
                    >
                      ✓
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(notif.id)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 font-bold transition-colors"
                      title="삭제"
                      aria-label="알림 삭제"
                    >
                      ✕
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
};

export default NotificationSettings;
