import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { groupService, CreateGroupRequest } from '../services/groupService';
import { useToast } from '../components/Toast';
import { getErrorMessage, logError } from '../utils/errorHandler';
import { trackEvent } from '../utils/analytics';
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  PencilLine,
  Plus,
  Sparkles,
  Tag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 },
};

const CreateGroup: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [touched, setTouched] = useState({
    name: false,
    destination: false,
    startDate: false,
    endDate: false,
  });
  const [formData, setFormData] = useState<CreateGroupRequest>({
    name: '',
    description: '',
    destination: '',
    startDate: new Date(),
    endDate: new Date(),
    maxMembers: 4,
    tags: [],
    travelStyle: 'CULTURE',
    requirements: [],
    budget: {
      min: 100000,
      max: 300000,
      currency: 'KRW',
    },
  });

  const [newTag, setNewTag] = useState('');
  const [newRequirement, setNewRequirement] = useState('');

  const validation = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return {
      name: formData.name.trim().length >= 2 && formData.name.trim().length <= 50,
      destination: formData.destination.trim().length >= 2,
      startDate: formData.startDate >= today,
      endDate: formData.endDate > formData.startDate,
      budget: !formData.budget || formData.budget.min <= formData.budget.max,
    };
  }, [formData]);

  const handleBlur = (field: keyof typeof touched) => {
    setTouched(prev => ({ ...prev, [field]: true }));
  };

  const travelStyles = [
    { value: 'CULTURE', label: '문화탐방' },
    { value: 'NATURE', label: '자연관광' },
    { value: 'FOOD', label: '미식투어' },
    { value: 'ADVENTURE', label: '모험가' },
    { value: 'RELAXATION', label: '힐링여행' },
    { value: 'SHOPPING', label: '쇼핑' },
  ];

  const popularTags = [
    '맛집',
    '사진촬영',
    '박물관',
    '자연관광',
    '쇼핑',
    '카페투어',
    '야경',
    '축제',
    '해변',
    '산악',
    '역사',
    '예술',
  ];

  const handleInputChange = (
    field: keyof CreateGroupRequest,
    value: CreateGroupRequest[keyof CreateGroupRequest]
  ) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleBudgetChange = (field: 'min' | 'max', value: number) => {
    setFormData(prev => ({
      ...prev,
      budget: {
        ...prev.budget!,
        [field]: value,
      },
    }));
  };

  const addTag = () => {
    if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
      handleInputChange('tags', [...formData.tags, newTag.trim()]);
      setNewTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    handleInputChange(
      'tags',
      formData.tags.filter(tag => tag !== tagToRemove)
    );
  };

  const addPopularTag = (tag: string) => {
    if (!formData.tags.includes(tag)) {
      handleInputChange('tags', [...formData.tags, tag]);
    }
  };

  const addRequirement = () => {
    if (newRequirement.trim() && !formData.requirements.includes(newRequirement.trim())) {
      handleInputChange('requirements', [...formData.requirements, newRequirement.trim()]);
      setNewRequirement('');
    }
  };

  const removeRequirement = (reqToRemove: string) => {
    handleInputChange(
      'requirements',
      formData.requirements.filter(req => req !== reqToRemove)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setTouched({
      name: true,
      destination: true,
      startDate: true,
      endDate: true,
    });

    if (!validation.name) {
      toast.warning('그룹명은 2~50자로 입력해주세요.');
      return;
    }

    if (!validation.destination) {
      toast.warning('목적지는 2자 이상 입력해주세요.');
      return;
    }

    if (!validation.endDate) {
      toast.warning('종료일은 시작일보다 늦어야 합니다.');
      return;
    }

    if (!validation.budget) {
      toast.warning('최대 예산이 최소 예산보다 크거나 같아야 합니다.');
      return;
    }

    setIsLoading(true);

    try {
      groupService.createGroup({
        ...formData,
        description: formData.description || '함께 여행할 메이트를 찾습니다!',
      });

      trackEvent('group_created');
      toast.success('그룹이 성공적으로 생성되었습니다!');
      navigate(`/groups`);
    } catch (error) {
      logError('CreateGroup.handleSubmit', error);
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (date: Date) => {
    return date.toISOString().split('T')[0];
  };

  const parseDate = (dateString: string) => {
    return new Date(dateString);
  };

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#f8f8f7] dark:bg-zinc-950">
      {/* Main Content */}
      <div className="py-6 sm:py-8 px-5 sm:px-8">
        <div className="max-w-2xl mx-auto">
          {/* Top Action Bar */}
          <div className="flex items-center justify-between mb-6">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/groups')}
              aria-label="그룹 목록으로 돌아가기"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>그룹 목록</span>
            </Button>
          </div>
          {/* Header */}
          <motion.header className="mb-8" {...fadeInUp}>
            <Badge variant="outline" className="mb-3">
              새 그룹
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-white mb-2">
              새 여행 그룹 만들기
            </h1>
            <p className="text-zinc-600 dark:text-zinc-400">함께할 여행 메이트들을 모집해보세요!</p>
          </motion.header>

          {/* Form */}
          <motion.form
            onSubmit={handleSubmit}
            className="space-y-6"
            aria-label="여행 그룹 생성 양식"
            noValidate
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            {/* Basic Info */}
            <Card className="p-6">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white mb-4 flex items-center gap-2">
                <PencilLine
                  className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                  aria-hidden="true"
                />
                기본 정보
              </h2>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="name"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    그룹명 <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    id="name"
                    value={formData.name}
                    onChange={e => handleInputChange('name', e.target.value)}
                    onBlur={() => handleBlur('name')}
                    placeholder="예: 🌸 봄 벚꽃 여행"
                    className={`w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 focus:ring-2 transition-all ${
                      touched.name && !validation.name
                        ? 'ring-2 ring-red-500 focus:ring-red-500'
                        : 'focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300'
                    }`}
                    maxLength={50}
                    required
                  />
                  {touched.name && !validation.name && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                      그룹명은 2~50자로 입력해주세요
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="destination"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    목적지 <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    id="destination"
                    value={formData.destination}
                    onChange={e => handleInputChange('destination', e.target.value)}
                    onBlur={() => handleBlur('destination')}
                    placeholder="예: 제주도, 부산, 경주"
                    className={`w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 focus:ring-2 transition-all ${
                      touched.destination && !validation.destination
                        ? 'ring-2 ring-red-500 focus:ring-red-500'
                        : 'focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300'
                    }`}
                    required
                  />
                  {touched.destination && !validation.destination && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                      목적지는 2자 이상 입력해주세요
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="description"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    그룹 설명
                  </label>
                  <textarea
                    id="description"
                    value={formData.description}
                    onChange={e => handleInputChange('description', e.target.value)}
                    placeholder="어떤 여행을 계획하고 있는지 자세히 설명해주세요..."
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all resize-none"
                    rows={4}
                    maxLength={500}
                  />
                </div>
              </div>
            </Card>

            {/* Schedule */}
            <Card className="p-6">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white mb-4 flex items-center gap-2">
                <CalendarDays
                  className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                  aria-hidden="true"
                />
                여행 일정
              </h2>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="startDate"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    시작일 <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    id="startDate"
                    value={formatDate(formData.startDate)}
                    onChange={e => handleInputChange('startDate', parseDate(e.target.value))}
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                    min={formatDate(new Date())}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="endDate"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    종료일 <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    id="endDate"
                    value={formatDate(formData.endDate)}
                    onChange={e => handleInputChange('endDate', parseDate(e.target.value))}
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                    min={formatDate(formData.startDate)}
                    required
                  />
                </div>
              </div>
            </Card>

            {/* Group Settings */}
            <Card className="p-6">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white mb-4 flex items-center gap-2">
                <Users className="h-5 w-5 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
                그룹 설정
              </h2>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="maxMembers"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    최대 인원
                  </label>
                  <select
                    id="maxMembers"
                    value={formData.maxMembers}
                    onChange={e => handleInputChange('maxMembers', parseInt(e.target.value))}
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                  >
                    {[2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
                      <option key={num} value={num}>
                        {num}명
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="travelStyle"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    여행 스타일
                  </label>
                  <select
                    id="travelStyle"
                    value={formData.travelStyle}
                    onChange={e => handleInputChange('travelStyle', e.target.value)}
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                  >
                    {travelStyles.map(style => (
                      <option key={style.value} value={style.value}>
                        {style.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>

            {/* Budget */}
            <Card className="p-6">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white mb-4 flex items-center gap-2">
                <Wallet className="h-5 w-5 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
                예산
              </h2>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="minBudget"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    최소 예산 (원)
                  </label>
                  <input
                    type="number"
                    id="minBudget"
                    value={formData.budget?.min || 0}
                    onChange={e => handleBudgetChange('min', parseInt(e.target.value) || 0)}
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                    min="0"
                    step="10000"
                  />
                </div>

                <div>
                  <label
                    htmlFor="maxBudget"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    최대 예산 (원)
                  </label>
                  <input
                    type="number"
                    id="maxBudget"
                    value={formData.budget?.max || 0}
                    onChange={e => handleBudgetChange('max', parseInt(e.target.value) || 0)}
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                    min="0"
                    step="10000"
                  />
                </div>
              </div>
            </Card>

            {/* Tags */}
            <Card className="p-6">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white mb-2 flex items-center gap-2">
                <Tag className="h-5 w-5 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
                태그
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
                여행의 특징을 나타내는 태그를 추가해주세요.
              </p>

              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={newTag}
                  onChange={e => setNewTag(e.target.value)}
                  placeholder="태그 입력..."
                  className="flex-1 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                  maxLength={20}
                  onKeyPress={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                />
                <Button type="button" onClick={addTag} className="h-auto py-3">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  추가
                </Button>
              </div>

              <div className="mb-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-2">인기 태그:</p>
                <div className="flex flex-wrap gap-2">
                  {popularTags.map(tag => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => addPopularTag(tag)}
                      className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                        formData.tags.includes(tag)
                          ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white'
                          : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-700 dark:hover:bg-zinc-800'
                      }`}
                      disabled={formData.tags.includes(tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {formData.tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData.tags.map(tag => (
                    <Badge key={tag} variant="default" className="py-1 pl-3 pr-1.5 text-sm">
                      #{tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="ml-1 hover:bg-white/20 dark:hover:bg-zinc-900/10 rounded-full w-5 h-5 flex items-center justify-center"
                        aria-label={`${tag} 태그 삭제`}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </Card>

            {/* Requirements */}
            <Card className="p-6">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white mb-2 flex items-center gap-2">
                <ClipboardList
                  className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                  aria-hidden="true"
                />
                참가 조건
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
                그룹 참가자에게 요구하는 조건이 있다면 추가해주세요.
              </p>

              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={newRequirement}
                  onChange={e => setNewRequirement(e.target.value)}
                  placeholder="예: 금연자, 새벽 일찍 출발 가능한 분"
                  className="flex-1 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-950 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                  maxLength={100}
                  onKeyPress={e => e.key === 'Enter' && (e.preventDefault(), addRequirement())}
                />
                <Button type="button" onClick={addRequirement} className="h-auto py-3">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  추가
                </Button>
              </div>

              {formData.requirements.length > 0 && (
                <div className="space-y-2">
                  {formData.requirements.map((req, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl"
                    >
                      <span className="text-zinc-800 dark:text-zinc-200">• {req}</span>
                      <button
                        type="button"
                        onClick={() => removeRequirement(req)}
                        className="text-red-600 hover:text-red-700 dark:text-red-400 p-1 rounded-md"
                        aria-label={`${req} 조건 삭제`}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Actions */}
            <div className="flex gap-4">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => navigate('/groups')}
                className="flex-1 h-14"
              >
                취소
              </Button>
              <Button type="submit" size="lg" disabled={isLoading} className="flex-1 h-14">
                {isLoading ? (
                  '생성 중...'
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" /> 그룹 만들기
                  </>
                )}
              </Button>
            </div>
          </motion.form>
        </div>
      </div>
    </div>
  );
};

export default CreateGroup;
