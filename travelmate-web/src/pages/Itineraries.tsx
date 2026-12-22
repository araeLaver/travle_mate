import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { authService } from '../services/authService';
import {
  getMyItineraries,
  getPublicItineraries,
  getPopularItineraries,
  createItinerary,
  Itinerary,
  CreateItineraryRequest,
  ItineraryVisibility,
} from '../services/itineraryService';
import './Itineraries.css';

type Tab = 'my' | 'popular' | 'public';

interface FeaturedItineraryPreview {
  id: string;
  region: string;
  badge: string;
  title: string;
  description: string;
  durationDays: number;
  durationLabel: string;
  itemCount: number;
  estimatedBudget: string;
  coverImage: string;
  ownerName: string;
  likeCount: number;
  viewCount: number;
  copyCount: number;
  highlights: string[];
  tags: string[];
}

const FEATURED_ITINERARY_PREVIEWS: FeaturedItineraryPreview[] = [
  {
    id: 'preview-jeju-3n4d',
    region: '제주',
    badge: '국내 인기 1위',
    title: '제주 3박 4일 — 올레길 · 감성 카페 · 오션뷰 드라이브',
    description:
      '애월 한담해변 노을부터 성산일출봉, 서귀포 올레 7코스까지 제주 동서남북의 핵심 힐링 스팟을 담은 베스트 코스입니다.',
    durationDays: 4,
    durationLabel: '3박 4일',
    itemCount: 12,
    estimatedBudget: '약 38만원',
    coverImage:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80',
    ownerName: '제주올레러버',
    likeCount: 324,
    viewCount: 2840,
    copyCount: 148,
    highlights: [
      'Day 1 애월 한담해변 & 오션뷰 브런치 카페',
      'Day 2 성산일출봉 · 우도 자전거 투어',
      'Day 3 올레 7코스 · 서귀포 로컬 흑돼지',
    ],
    tags: ['제주', '올레길', '카페투어'],
  },
  {
    id: 'preview-tokyo-4n5d',
    region: '도쿄',
    badge: '해외 인기 1위',
    title: '도쿄 4박 5일 — 시부야 · 나카메구로 미식 & 트렌드 투어',
    description:
      '시부야 스카이 선셋, 츠키지 장외시장 스시, 나카메구로 커피 로드를 동선 낭비 없이 엮은 도쿄 감도 높은 일정입니다.',
    durationDays: 5,
    durationLabel: '4박 5일',
    itemCount: 16,
    estimatedBudget: '약 95만원',
    coverImage:
      'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1000&q=80',
    ownerName: '도쿄미식가',
    likeCount: 412,
    viewCount: 3610,
    copyCount: 203,
    highlights: [
      'Day 1 시부야 스카이 일몰 & 오모테산도',
      'Day 2 츠키지 장외시장 · 긴자 스시 런치',
      'Day 3 나카메구로 로스터리 & 다이칸야마',
    ],
    tags: ['도쿄', '미식투어', '트렌드'],
  },
  {
    id: 'preview-osaka-2n3d',
    region: '오사카 · 교토',
    badge: '주말 연차 추천',
    title: '오사카 2박 3일 — 도톤보리 먹방 & 교토 감성 당일치기',
    description:
      '짧은 일정으로 간사이의 맛과 멋을 모두 잡는 코스! 도톤보리 로컬 맛집과 교토 기요미즈데라 산책을 알차게 담았습니다.',
    durationDays: 3,
    durationLabel: '2박 3일',
    itemCount: 10,
    estimatedBudget: '약 68만원',
    coverImage:
      'https://images.unsplash.com/photo-1590559899731-a382839e5549?auto=format&fit=crop&w=1000&q=80',
    ownerName: '간사이먹방러',
    likeCount: 289,
    viewCount: 2490,
    copyCount: 164,
    highlights: [
      'Day 1 도톤보리 야식 투어 & 쿠로몬 시장',
      'Day 2 교토 기요미즈데라 · 니넨자카 골목',
      'Day 3 우메다 전망대 & 나카자키초 카페',
    ],
    tags: ['오사카', '교토', '먹방여행'],
  },
  {
    id: 'preview-gangneung-weekend',
    region: '강릉',
    badge: '주말 힐링',
    title: '강릉 주말 힐링 — 동해바다 커피 로드 & 경포 호수 산책',
    description:
      '서울역 KTX 2시간으로 떠나는 가벼운 1박 2일! 안목해변 스페셜티 커피, 초당순두부, 경포호 자전거 코스를 추천해요.',
    durationDays: 2,
    durationLabel: '1박 2일',
    itemCount: 7,
    estimatedBudget: '약 22만원',
    coverImage:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80',
    ownerName: '동해워케이션',
    likeCount: 198,
    viewCount: 1720,
    copyCount: 95,
    highlights: [
      'Day 1 안목해변 커피거리 · 초당순두부 마을',
      'Day 2 경포호 자전거 일주 · 정동진 바다부채길',
    ],
    tags: ['강릉', '주말여행', '커피로드'],
  },
];

const formatDateInput = (offsetDays: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const ItineraryCard: React.FC<{ itinerary: Itinerary; onClick: () => void }> = ({
  itinerary,
  onClick,
}) => (
  <motion.div
    className="itinerary-card"
    onClick={onClick}
    whileHover={{ scale: 1.02 }}
    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
  >
    {itinerary.coverImage ? (
      <img src={itinerary.coverImage} alt={itinerary.title} className="itinerary-card-image" />
    ) : (
      <div className="itinerary-card-no-image">✈️</div>
    )}
    <div className="itinerary-card-body">
      <h3 title={itinerary.title}>{itinerary.title}</h3>
      <p className="itinerary-card-dates">
        {itinerary.startDate} ~ {itinerary.endDate}
      </p>
      <p className="itinerary-card-meta">
        {itinerary.duration}일 · {itinerary.itemCount}개 일정
      </p>
      <div className="itinerary-card-stats">
        <span>❤️ {itinerary.likeCount}</span>
        <span>👁️ {itinerary.viewCount}</span>
        <span>📋 {itinerary.copyCount}</span>
      </div>
      <div className="itinerary-card-owner">by {itinerary.owner.username}</div>
    </div>
  </motion.div>
);

const FeaturedPreviewCard: React.FC<{
  preview: FeaturedItineraryPreview;
  isAuthenticated: boolean;
  onStartWithTemplate: (preview: FeaturedItineraryPreview) => void;
}> = ({ preview, isAuthenticated, onStartWithTemplate }) => (
  <motion.article
    className="itinerary-card flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80"
    whileHover={{ y: -4 }}
    transition={{ type: 'spring', stiffness: 300, damping: 22 }}
  >
    <div>
      <div className="relative h-44 overflow-hidden">
        <img
          src={preview.coverImage}
          alt={`${preview.region} 여행 대표 이미지`}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-950/85 text-white border border-white/15">
          {preview.badge}
        </span>
        <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-600 text-white">
          📍 {preview.region} · {preview.durationLabel}
        </span>
      </div>

      <div className="p-4">
        <h3
          title={preview.title}
          className="text-base font-bold text-slate-900 dark:text-slate-50 leading-snug mb-1.5"
        >
          {preview.title}
        </h3>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-3 line-clamp-2">
          {preview.description}
        </p>

        <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-3">
          {preview.durationLabel} · {preview.itemCount}개 스팟 · 예상 {preview.estimatedBudget}
        </p>

        <ul className="space-y-1.5 mb-3.5 text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 rounded-xl p-3">
          {preview.highlights.map((spot, idx) => (
            <li key={idx} className="truncate">
              • {spot}
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap gap-1.5 mb-3">
          {preview.tags.map(tag => (
            <span
              key={tag}
              className="px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-800 border border-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-200 dark:border-indigo-700/60"
            >
              #{tag}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-4">
          <div className="flex items-center gap-3">
            <span>❤️ {preview.likeCount}</span>
            <span>👁️ {preview.viewCount.toLocaleString()}</span>
            <span>📋 {preview.copyCount}</span>
          </div>
          <span>by {preview.ownerName}</span>
        </div>
      </div>
    </div>

    <div className="px-4 pb-4 pt-0">
      <button
        type="button"
        className="itin-btn-primary w-full"
        onClick={() => onStartWithTemplate(preview)}
      >
        {isAuthenticated ? '이 일정으로 시작하기' : '로그인하고 이 일정으로 시작하기'}
      </button>
    </div>
  </motion.article>
);

const CreateItineraryModal: React.FC<{
  onClose: () => void;
  onCreate: (d: CreateItineraryRequest) => void;
  loading: boolean;
  initialValues?: Partial<CreateItineraryRequest>;
}> = ({ onClose, onCreate, loading, initialValues }) => {
  const [form, setForm] = useState<CreateItineraryRequest>({
    title: initialValues?.title ?? '',
    description: initialValues?.description ?? '',
    startDate: initialValues?.startDate ?? '',
    endDate: initialValues?.endDate ?? '',
    coverImage: initialValues?.coverImage,
    visibility: initialValues?.visibility ?? 'PRIVATE',
  });
  const set = (k: keyof CreateItineraryRequest, v: string) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div className="itin-modal-overlay" onClick={onClose}>
      <motion.div
        className="itin-modal-content"
        onClick={e => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
      >
        <h2>새 여행 일정 만들기</h2>
        <form
          onSubmit={e => {
            e.preventDefault();
            onCreate(form);
          }}
        >
          <div className="itin-form-group">
            <label>제목 *</label>
            <input
              required
              value={form.title}
              onChange={e => set('title', e.target.value)}
              placeholder="여행 제목을 입력하세요"
            />
          </div>
          <div className="itin-form-group">
            <label>설명</label>
            <textarea
              value={form.description}
              onChange={e => set('description', e.target.value)}
              placeholder="여행에 대해 설명해주세요"
            />
          </div>
          <div className="itin-form-row">
            <div className="itin-form-group">
              <label>시작일 *</label>
              <input
                required
                type="date"
                value={form.startDate}
                onChange={e => set('startDate', e.target.value)}
              />
            </div>
            <div className="itin-form-group">
              <label>종료일 *</label>
              <input
                required
                type="date"
                value={form.endDate}
                min={form.startDate}
                onChange={e => set('endDate', e.target.value)}
              />
            </div>
          </div>
          <div className="itin-form-group">
            <label>공개 설정</label>
            <select
              value={form.visibility}
              onChange={e => set('visibility', e.target.value as ItineraryVisibility)}
            >
              <option value="PRIVATE">비공개</option>
              <option value="LINK_ONLY">링크로 공유</option>
              <option value="FOLLOWERS">팔로워 공개</option>
              <option value="PUBLIC">전체 공개</option>
            </select>
          </div>
          <div className="itin-modal-actions">
            <button type="button" className="itin-btn-secondary" onClick={onClose}>
              취소
            </button>
            <button type="submit" className="itin-btn-primary" disabled={loading}>
              {loading ? '생성 중...' : '일정 만들기'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

const Itineraries: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const isAuthenticated = authService.isAuthenticated();
  const [activeTab, setActiveTab] = useState<Tab>(isAuthenticated ? 'my' : 'popular');
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalInitialValues, setModalInitialValues] = useState<
    Partial<CreateItineraryRequest> | undefined
  >(undefined);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const fetchItineraries = useCallback(
    async (tab: Tab, pageNum: number) => {
      if (tab === 'my' && !isAuthenticated) {
        setItineraries([]);
        setHasMore(false);
        return;
      }
      setLoading(true);
      try {
        const resp =
          tab === 'my'
            ? await getMyItineraries(pageNum)
            : tab === 'popular'
              ? await getPopularItineraries(pageNum)
              : await getPublicItineraries(pageNum);
        const content = Array.isArray(resp?.content) ? resp.content : [];
        setItineraries(prev => (pageNum === 0 ? content : [...prev, ...content]));
        setHasMore(Boolean(resp && !resp.last));
      } catch {
        // 백엔드 미연결/게스트 환경에서는 아래 추천 프리뷰 카드가 자연스럽게 표시됨
        if (pageNum === 0) {
          setItineraries([]);
          setHasMore(false);
        } else {
          toast.error('일정을 더 불러오는 데 실패했습니다.');
        }
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, toast]
  );

  useEffect(() => {
    setPage(0);
    setItineraries([]);
    fetchItineraries(activeTab, 0);
  }, [activeTab]); // eslint-disable-line

  const openBlankModal = () => {
    setModalInitialValues(undefined);
    setShowModal(true);
  };

  const handleStartWithTemplate = (preview: FeaturedItineraryPreview) => {
    if (!isAuthenticated) {
      toast.info('로그인하고 선택한 인기 일정으로 바로 시작해보세요!');
      navigate('/login');
      return;
    }

    setModalInitialValues({
      title: preview.title,
      description: `${preview.description}\n\n추천 코스:\n${preview.highlights.join('\n')}`,
      startDate: formatDateInput(7),
      endDate: formatDateInput(7 + preview.durationDays - 1),
      coverImage: preview.coverImage,
      visibility: 'PUBLIC',
    });
    setShowModal(true);
  };

  const handleCreate = async (data: CreateItineraryRequest) => {
    setCreating(true);
    try {
      const created = await createItinerary(data);
      setShowModal(false);
      setModalInitialValues(undefined);
      toast.success('여행 일정이 생성되었습니다!');
      navigate(`/itineraries/${created.id}`);
    } catch {
      toast.error('일정 생성에 실패했습니다.');
    } finally {
      setCreating(false);
    }
  };

  const renderPreviewShowcase = (headline: string, subtext: string) => (
    <section aria-label="인기 여행 일정 미리보기" className="space-y-6">
      <div className="rounded-2xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-200 dark:border-indigo-700/60">
            ✨ 추천 여행 일정 템플릿
          </span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 m-0">{headline}</h2>
          <p className="text-sm text-slate-700 dark:text-slate-300 m-0">{subtext}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isAuthenticated ? (
            <button type="button" className="itin-btn-primary" onClick={openBlankModal}>
              + 새 일정 직접 만들기
            </button>
          ) : (
            <button
              type="button"
              className="itin-btn-primary"
              onClick={() => navigate('/login')}
            >
              로그인하고 일정 만들기
            </button>
          )}
          <button
            type="button"
            className="itin-btn-secondary"
            onClick={() => navigate('/groups')}
          >
            여행 그룹 둘러보기
          </button>
        </div>
      </div>

      <motion.div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
        initial="hidden"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
      >
        {FEATURED_ITINERARY_PREVIEWS.map(preview => (
          <motion.div
            key={preview.id}
            variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}
          >
            <FeaturedPreviewCard
              preview={preview}
              isAuthenticated={isAuthenticated}
              onStartWithTemplate={handleStartWithTemplate}
            />
          </motion.div>
        ))}
      </motion.div>
    </section>
  );

  const renderContent = () => {
    if (activeTab === 'my' && !isAuthenticated) {
      return renderPreviewShowcase(
        '인기 여행 일정으로 첫 계획을 시작해보세요',
        '로그인하면 마음에 드는 추천 일정을 복사해 수정하고 동행자와 함께 실시간으로 계획할 수 있어요.'
      );
    }

    if (loading && itineraries.length === 0)
      return (
        <div className="loading-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card-skeleton" />
          ))}
        </div>
      );

    if (itineraries.length === 0) {
      if (activeTab === 'my') {
        return renderPreviewShowcase(
          '아직 내 여행 일정이 없어요 — 인기 코스로 바로 시작해보세요!',
          '제주·도쿄·오사카·강릉 인기 일정을 클릭하면 날짜와 코스가 자동으로 채워져 손쉽게 첫 일정을 만들 수 있어요.'
        );
      }
      return renderPreviewShowcase(
        '지금 여행자들이 가장 많이 찾는 인기 일정 미리보기',
        '검증된 인기 여행 코스를 둘러보고 내 일정으로 가져와 나만의 여행을 계획해보세요.'
      );
    }

    return (
      <>
        <motion.div
          className="itineraries-grid"
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
        >
          {itineraries.map(it => (
            <motion.div
              key={it.id}
              variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
            >
              <ItineraryCard itinerary={it} onClick={() => navigate(`/itineraries/${it.id}`)} />
            </motion.div>
          ))}
        </motion.div>
        {hasMore && (
          <div className="itin-load-more">
            <button
              className="itin-btn-secondary"
              onClick={() => {
                const n = page + 1;
                setPage(n);
                fetchItineraries(activeTab, n);
              }}
              disabled={loading}
            >
              {loading ? '불러오는 중...' : '더 보기'}
            </button>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="itineraries-page">
      <motion.div
        className="itineraries-header"
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1>✈️ 여행 일정</h1>
        {isAuthenticated ? (
          <button className="itin-btn-primary itin-create-btn" onClick={openBlankModal}>
            + 새 일정
          </button>
        ) : (
          <button
            className="itin-btn-primary itin-create-btn"
            onClick={() => navigate('/login')}
          >
            로그인하고 일정 만들기
          </button>
        )}
      </motion.div>
      <div className="itineraries-tabs">
        {(['my', 'popular', 'public'] as Tab[]).map(tab => (
          <button
            key={tab}
            className={`itin-tab-btn ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'my' ? '내 일정' : tab === 'popular' ? '인기 일정' : '공개 일정'}
          </button>
        ))}
      </div>
      {renderContent()}
      {showModal && (
        <CreateItineraryModal
          onClose={() => {
            setShowModal(false);
            setModalInitialValues(undefined);
          }}
          onCreate={handleCreate}
          loading={creating}
          initialValues={modalInitialValues}
        />
      )}
    </div>
  );
};

export default Itineraries;
