import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { profileService, UserProfile, UpdateProfileRequest } from '../services/profileService';
import { useToast } from '../components/Toast';
import { getErrorMessage, logError } from '../utils/errorHandler';
import { useFollowStats, useFollowStatus, useFollowToggle } from '../hooks/useFollow';
import { authService } from '../services/authService';
import FollowerList from '../components/social/FollowerList';
import PhoneVerification from '../components/PhoneVerification';
import {
  BedDouble,
  CalendarDays,
  Car,
  Check,
  ClipboardList,
  Gauge,
  Globe,
  Languages,
  Loader2,
  MapPin,
  PencilLine,
  Plane,
  Plus,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 },
};

const Profile: React.FC = () => {
  const { userId } = useParams<{ userId?: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<UpdateProfileRequest>({});
  const [activeTab, setActiveTab] = useState<'info' | 'travel' | 'preferences'>('info');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showFollowerList, setShowFollowerList] = useState<'followers' | 'following' | null>(null);
  const [showPhoneVerification, setShowPhoneVerification] = useState(false);

  const currentUser = authService.getUser();
  const viewedUserId = userId ? parseInt(userId) : currentUser?.id;
  const isOwnProfile = !userId || (currentUser !== null && parseInt(userId) === currentUser.id);

  const { data: followStats, refetch: refetchFollowStats } = useFollowStats(viewedUserId || 0);
  const { data: followStatus } = useFollowStatus(
    viewedUserId || 0,
    !isOwnProfile && !!viewedUserId
  );
  const { toggle: toggleFollow, isLoading: isFollowLoading } = useFollowToggle();

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    try {
      const userProfile = await profileService.getProfile(userId);
      if (!userProfile) {
        const tempProfile = profileService.createTempProfile('여행러');
        setProfile(tempProfile);
      } else {
        setProfile(userProfile);
      }
    } catch {
      const tempProfile = profileService.createTempProfile('여행러');
      setProfile(tempProfile);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleFollowToggle = async () => {
    if (!viewedUserId || isOwnProfile) return;

    try {
      await toggleFollow(viewedUserId, followStatus?.isFollowing || false);
      refetchFollowStats();
      toast.success(followStatus?.isFollowing ? '팔로우를 취소했습니다.' : '팔로우했습니다!');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleEditStart = () => {
    if (!profile) return;

    setEditForm({
      name: profile.name,
      age: profile.age,
      gender: profile.gender,
      bio: profile.bio,
      location: profile.location,
      interests: [...profile.interests],
      languages: [...profile.languages],
      travelStyle: profile.travelStyle,
    });
    setIsEditing(true);
  };

  const handleEditCancel = () => {
    setEditForm({});
    setIsEditing(false);
  };

  const handleEditSave = async () => {
    setIsSaving(true);
    try {
      const updatedProfile = await profileService.updateProfile(editForm);
      setProfile(updatedProfile);
      setIsEditing(false);
      setEditForm({});
      toast.success('프로필이 성공적으로 업데이트되었습니다.');
    } catch (error) {
      logError('Profile.handleEditSave', error);
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleInputChange = (
    field: keyof UpdateProfileRequest,
    value: UpdateProfileRequest[keyof UpdateProfileRequest]
  ) => {
    setEditForm(prev => ({ ...prev, [field]: value }));
  };

  const handleInterestToggle = (interest: string) => {
    const current = editForm.interests || [];
    const updated = current.includes(interest)
      ? current.filter(i => i !== interest)
      : [...current, interest];
    handleInputChange('interests', updated);
  };

  const handleLanguageToggle = (language: string) => {
    const current = editForm.languages || [];
    const updated = current.includes(language)
      ? current.filter(l => l !== language)
      : [...current, language];
    handleInputChange('languages', updated);
  };

  const addTravelHistory = () => {
    const destination = window.prompt('목적지를 입력하세요:');
    if (!destination) return;

    const description = window.prompt('여행 설명을 입력하세요:');
    if (!description) return;

    profileService.addTravelHistory({
      destination,
      startDate: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() - Math.random() * 200 * 24 * 60 * 60 * 1000),
      description,
      tags: ['여행', destination],
    });

    loadProfile();
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  };

  const tabs: { id: 'info' | 'travel' | 'preferences'; label: string; icon: LucideIcon }[] = [
    { id: 'info', label: '기본 정보', icon: ClipboardList },
    { id: 'travel', label: '여행 기록', icon: Plane },
    { id: 'preferences', label: '선호도', icon: Settings2 },
  ];

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-68px)] bg-[#f8f8f7] dark:bg-zinc-950 flex items-center justify-center">
        <div className="text-center">
          <Loader2
            className="w-10 h-10 animate-spin text-zinc-700 dark:text-zinc-300 mb-4 mx-auto"
            aria-hidden="true"
          />
          <p className="text-zinc-600 dark:text-zinc-400">프로필을 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-[calc(100vh-68px)] bg-[#f8f8f7] dark:bg-zinc-950 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-4">
            프로필을 불러올 수 없습니다
          </h2>
          <Button onClick={loadProfile}>다시 시도</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#f8f8f7] dark:bg-zinc-950">
      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8">
        {/* Top Action Bar */}
        <div className="flex items-center justify-end mb-4">
          <Button type="button" variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
            대시보드
          </Button>
        </div>
        {/* Profile Header */}
        <motion.div
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden mb-8"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          {/* Cover */}
          <div className="h-32 bg-zinc-200 dark:bg-zinc-800 relative">
            {profile.coverImage && (
              <img src={profile.coverImage} alt="" className="w-full h-full object-cover" />
            )}
          </div>

          {/* Profile Info */}
          <div className="px-6 pb-6">
            <div className="flex flex-col md:flex-row md:items-end gap-4 -mt-12">
              {/* Avatar */}
              <div className="w-24 h-24 rounded-full border-4 border-white dark:border-zinc-900 bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-900 text-3xl font-bold shadow-sm overflow-hidden">
                {profile.profileImage ? (
                  <img
                    src={profile.profileImage}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  profile.name.charAt(0).toUpperCase()
                )}
              </div>

              {/* Info */}
              <div className="flex-1">
                <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
                  <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
                    {profile.name}
                  </h1>
                  {profile.age && (
                    <span className="text-zinc-600 dark:text-zinc-400">{profile.age}세</span>
                  )}
                </div>
                {profile.location && (
                  <p className="text-zinc-600 dark:text-zinc-400 flex items-center gap-1 mt-1">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    {profile.location.city}, {profile.location.country}
                  </p>
                )}
                <p className="text-zinc-600 dark:text-zinc-300 mt-2">{profile.bio}</p>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                {isOwnProfile ? (
                  !isEditing ? (
                    <Button onClick={handleEditStart} className="edit-btn">
                      <PencilLine className="h-4 w-4" aria-hidden="true" />
                      편집
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button variant="accent" onClick={handleEditSave} disabled={isSaving}>
                        {isSaving ? (
                          '저장중...'
                        ) : (
                          <>
                            <Save className="h-4 w-4" aria-hidden="true" />
                            저장
                          </>
                        )}
                      </Button>
                      <Button variant="outline" onClick={handleEditCancel} disabled={isSaving}>
                        취소
                      </Button>
                    </div>
                  )
                ) : (
                  <Button
                    onClick={handleFollowToggle}
                    disabled={isFollowLoading}
                    variant={followStatus?.isFollowing ? 'outline' : 'default'}
                  >
                    {followStatus?.isFollowing ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        팔로잉
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                        팔로우
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <motion.div
          className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8"
          {...fadeInUp}
          transition={{ delay: 0.1 }}
        >
          <button
            onClick={() => setShowFollowerList('followers')}
            className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-zinc-200/90 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
          >
            <div className="text-2xl font-bold text-zinc-900 dark:text-white">
              {followStats?.followerCount || 0}
            </div>
            <div className="text-sm text-zinc-600 dark:text-zinc-400">팔로워</div>
          </button>
          <button
            onClick={() => setShowFollowerList('following')}
            className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-zinc-200/90 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
          >
            <div className="text-2xl font-bold text-zinc-900 dark:text-white">
              {followStats?.followingCount || 0}
            </div>
            <div className="text-sm text-zinc-600 dark:text-zinc-400">팔로잉</div>
          </button>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-zinc-200/90 dark:border-zinc-800 text-center">
            <div className="text-2xl font-bold text-zinc-900 dark:text-white">
              {profile.stats.totalTrips}
            </div>
            <div className="text-sm text-zinc-600 dark:text-zinc-400">여행 횟수</div>
          </div>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-zinc-200/90 dark:border-zinc-800 text-center">
            <div className="text-2xl font-bold text-zinc-900 dark:text-white">
              {profile.stats.totalCountries}
            </div>
            <div className="text-sm text-zinc-600 dark:text-zinc-400">방문 국가</div>
          </div>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-zinc-200/90 dark:border-zinc-800 text-center col-span-2 md:col-span-1">
            <div className="text-2xl font-bold text-zinc-900 dark:text-white">
              {profile.stats.averageRating.toFixed(1)}
            </div>
            <div className="text-sm text-zinc-600 dark:text-zinc-400">평균 평점</div>
          </div>
        </motion.div>

        {/* Tabs */}
        <motion.nav
          className="flex justify-center gap-2 mb-6"
          {...fadeInUp}
          transition={{ delay: 0.2 }}
        >
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              aria-label={tab.label}
              aria-pressed={activeTab === tab.id}
              className={cn(
                'min-h-[44px] px-5 py-2.5 rounded-xl font-medium transition-colors flex items-center gap-2 border focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2',
                activeTab === tab.id
                  ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800 dark:hover:bg-zinc-800'
              )}
            >
              <tab.icon className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </motion.nav>

        {/* Tab Content */}
        <motion.div
          className="bg-white dark:bg-zinc-900 rounded-2xl p-6 border border-zinc-200/90 dark:border-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          {...fadeInUp}
          transition={{ delay: 0.3 }}
        >
          {activeTab === 'info' && (
            <div>
              {isEditing ? (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                      이름
                    </label>
                    <input
                      type="text"
                      value={editForm.name || ''}
                      onChange={e => handleInputChange('name', e.target.value)}
                      className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                        나이
                      </label>
                      <input
                        type="number"
                        value={editForm.age || ''}
                        onChange={e =>
                          handleInputChange('age', parseInt(e.target.value) || undefined)
                        }
                        className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300"
                        min="18"
                        max="99"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                        성별
                      </label>
                      <select
                        value={editForm.gender || ''}
                        onChange={e =>
                          handleInputChange('gender', e.target.value as 'male' | 'female' | 'other')
                        }
                        className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300"
                      >
                        <option value="">선택 안함</option>
                        <option value="male">남성</option>
                        <option value="female">여성</option>
                        <option value="other">기타</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                      자기소개
                    </label>
                    <textarea
                      value={editForm.bio || ''}
                      onChange={e => handleInputChange('bio', e.target.value)}
                      className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 resize-none"
                      rows={4}
                      placeholder="자신에 대해 소개해주세요..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                      여행 스타일
                    </label>
                    <select
                      value={editForm.travelStyle || ''}
                      onChange={e => handleInputChange('travelStyle', e.target.value)}
                      className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300"
                    >
                      {profileService.getAvailableTravelStyles().map(style => (
                        <option key={style.value} value={style.value}>
                          {style.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-3">
                      관심사
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {profileService.getAvailableInterests().map(interest => (
                        <button
                          key={interest}
                          type="button"
                          onClick={() => handleInterestToggle(interest)}
                          className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                            (editForm.interests || []).includes(interest)
                              ? 'bg-zinc-900 text-white border border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white'
                              : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {interest}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-3">
                      언어
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {profileService.getAvailableLanguages().map(language => (
                        <button
                          key={language}
                          type="button"
                          onClick={() => handleLanguageToggle(language)}
                          className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                            (editForm.languages || []).includes(language)
                              ? 'bg-zinc-900 text-white border border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white'
                              : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {language}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 dark:text-white mb-3 flex items-center gap-2">
                      <Target
                        className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                        aria-hidden="true"
                      />
                      여행 스타일
                    </h3>
                    <Badge variant="default" className="px-4 py-1.5 text-sm">
                      {profileService.getTravelStyleLabel(profile.travelStyle)}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 dark:text-white mb-3 flex items-center gap-2">
                      <Sparkles
                        className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                        aria-hidden="true"
                      />
                      관심사
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {profile.interests.map((interest, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-full text-sm font-medium"
                        >
                          #{interest}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 dark:text-white mb-3 flex items-center gap-2">
                      <Languages
                        className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                        aria-hidden="true"
                      />
                      구사 언어
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {profile.languages.map((language, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1.5 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800 rounded-full text-sm font-medium"
                        >
                          {language}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 본인 인증 상태 */}
                  {isOwnProfile && (
                    <div>
                      <h3 className="text-lg font-semibold text-zinc-900 dark:text-white mb-3 flex items-center gap-2">
                        <ShieldCheck
                          className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                          aria-hidden="true"
                        />
                        본인 인증
                      </h3>
                      {profile.phoneVerified ? (
                        <Badge variant="success" className="px-4 py-1.5 text-sm">
                          <Check className="h-4 w-4" aria-hidden="true" /> 인증 완료
                        </Badge>
                      ) : (
                        <Button size="sm" onClick={() => setShowPhoneVerification(true)}>
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          휴대폰 본인 인증하기
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'travel' && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                  <Plane className="h-5 w-5 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
                  여행 기록
                </h3>
                {isOwnProfile && (
                  <Button size="sm" onClick={addTravelHistory}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    여행 추가
                  </Button>
                )}
              </div>

              {profile.travelHistory.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                    <Globe
                      className="h-6 w-6 text-zinc-700 dark:text-zinc-300"
                      aria-hidden="true"
                    />
                  </div>
                  <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">
                    아직 여행 기록이 없습니다
                  </h4>
                  <p className="text-zinc-600 dark:text-zinc-400">첫 번째 여행을 추가해보세요!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {profile.travelHistory.map(travel => (
                    <div
                      key={travel.id}
                      className="p-4 bg-zinc-50 dark:bg-zinc-800/60 rounded-2xl border border-zinc-200 dark:border-zinc-700"
                    >
                      <h4 className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2 mb-2">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        {travel.destination}
                      </h4>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-2">
                        <CalendarDays
                          className="mr-1 inline h-4 w-4 align-[-2px]"
                          aria-hidden="true"
                        />
                        {formatDate(travel.startDate)} - {formatDate(travel.endDate)}
                      </p>
                      <p className="text-zinc-600 dark:text-zinc-300 mb-3">{travel.description}</p>
                      <div className="flex flex-wrap gap-2">
                        {travel.tags.map((tag, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-1 bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-full text-xs font-medium"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'preferences' && (
            <div className="space-y-6">
              <div className="p-4 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-2xl">
                <h4 className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2 mb-2">
                  <Wallet className="h-5 w-5 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
                  예산 선호도
                </h4>
                <p className="text-zinc-600 dark:text-zinc-300">
                  {(profile.preferences.budget.min / 10000).toFixed(0)}만원 -{' '}
                  {(profile.preferences.budget.max / 10000).toFixed(0)}만원
                </p>
              </div>

              <div className="p-4 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-2xl">
                <h4 className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2 mb-3">
                  <BedDouble
                    className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                    aria-hidden="true"
                  />
                  숙박 선호도
                </h4>
                <div className="flex flex-wrap gap-2">
                  {profile.preferences.accommodationType.map((type, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 rounded-full text-sm font-medium"
                    >
                      {type}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-2xl">
                <h4 className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2 mb-3">
                  <Car className="h-5 w-5 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
                  교통 선호도
                </h4>
                <div className="flex flex-wrap gap-2">
                  {profile.preferences.transportPreference.map((transport, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800 rounded-full text-sm font-medium"
                    >
                      {transport}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-2xl">
                <h4 className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2 mb-2">
                  <Users className="h-5 w-5 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
                  그룹 크기
                </h4>
                <p className="text-zinc-600 dark:text-zinc-300">
                  {profile.preferences.groupSize.min}명 - {profile.preferences.groupSize.max}명
                </p>
              </div>

              <div className="p-4 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-2xl">
                <h4 className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2 mb-2">
                  <Gauge className="h-5 w-5 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
                  여행 스타일
                </h4>
                <p className="text-zinc-600 dark:text-zinc-300">
                  여행 페이스:{' '}
                  <span className="font-semibold text-zinc-950 dark:text-white">
                    {profile.preferences.travelPace}
                  </span>
                  {' | '}
                  활동 레벨:{' '}
                  <span className="font-semibold text-zinc-950 dark:text-white">
                    {profile.preferences.activityLevel}
                  </span>
                </p>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Follower/Following Modal */}
      <AnimatePresence>
        {showFollowerList && viewedUserId && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowFollowerList(null)}
          >
            <motion.div
              className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl max-w-md w-full max-h-[80vh] overflow-hidden"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
            >
              <FollowerList
                userId={viewedUserId}
                type={showFollowerList}
                isOwnProfile={isOwnProfile}
                onClose={() => setShowFollowerList(null)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Phone Verification Modal */}
      <PhoneVerification
        isOpen={showPhoneVerification}
        onClose={() => setShowPhoneVerification(false)}
        onVerified={() => {
          loadProfile();
          setShowPhoneVerification(false);
        }}
      />
    </div>
  );
};

export default Profile;
