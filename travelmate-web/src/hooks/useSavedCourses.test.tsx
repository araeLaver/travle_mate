import { renderHook, act, waitFor } from '@testing-library/react';
import { useSavedCourses } from './useSavedCourses';
import { useAuthStore } from '../store/authStore';
import { createItinerary } from '../services/itineraryService';
import {
  SAVED_COURSES_STORAGE_KEY,
  SavedCourseInput,
  readSavedCourses,
  toItineraryPayload,
  upsertSavedCourse,
} from '../utils/savedCourses';
import { buildKakaoDirectionsUrl, buildKakaoPlaceUrl } from '../utils/kakaoMap';

jest.mock('../services/itineraryService', () => ({
  createItinerary: jest.fn(),
}));

const mockCreateItinerary = createItinerary as jest.MockedFunction<typeof createItinerary>;

const course: SavedCourseInput = {
  id: 'quest-namhansanseong-1',
  title: '남한산성 반나절 역사 산책',
  subtitle: '행궁부터 수어장대까지',
  region: '경기 광주',
  totalEstimatedMinutes: 180,
  stops: [
    { order: 2, name: '수어장대', latitude: 37.4766, longitude: 127.1786 },
    {
      order: 1,
      name: '남한산성 행궁',
      latitude: 37.4786,
      longitude: 127.182,
      estimatedStayMinutes: 40,
    },
  ],
};

const setAuthenticated = (isAuthenticated: boolean) => {
  act(() => {
    if (isAuthenticated) {
      useAuthStore.getState().setAuth({
        id: 1,
        email: 'tester@example.com',
        nickname: 'tester',
        rating: 0,
        reviewCount: 0,
        isEmailVerified: true,
        createdAt: '2026-01-01T00:00:00Z',
      });
    } else {
      useAuthStore.getState().clearAuth();
    }
  });
};

describe('useSavedCourses', () => {
  beforeEach(() => {
    localStorage.clear();
    mockCreateItinerary.mockReset();
    setAuthenticated(false);
  });

  it('게스트는 로그인 없이 localStorage(v1 키)에 코스를 저장한다', async () => {
    const { result } = renderHook(() => useSavedCourses());

    let saveResult: Awaited<ReturnType<typeof result.current.saveCourse>> | undefined;
    await act(async () => {
      saveResult = await result.current.saveCourse(course);
    });

    expect(saveResult).toEqual({ status: 'local', reason: 'guest' });
    expect(mockCreateItinerary).not.toHaveBeenCalled();

    const raw = JSON.parse(localStorage.getItem(SAVED_COURSES_STORAGE_KEY) ?? '{}');
    expect(raw.version).toBe(1);
    expect(raw.courses).toHaveLength(1);
    expect(raw.courses[0].id).toBe(course.id);
    // 방문 순서대로 정렬되어 저장
    expect(raw.courses[0].stops.map((s: { name: string }) => s.name)).toEqual([
      '남한산성 행궁',
      '수어장대',
    ]);
    expect(result.current.isSaved(course.id)).toBe(true);
    expect(result.current.unsyncedCourses).toHaveLength(1);
  });

  it('같은 코스를 다시 저장해도 중복되지 않는다', async () => {
    const { result } = renderHook(() => useSavedCourses());
    await act(async () => {
      await result.current.saveCourse(course);
      await result.current.saveCourse({ ...course, title: '수정된 제목' });
    });
    expect(result.current.courses).toHaveLength(1);
    expect(result.current.courses[0].title).toBe('수정된 제목');
  });

  it('로그인 상태에서 401이 나면 로그인 페이지로 보내지 않고 로컬 저장으로 폴백한다', async () => {
    setAuthenticated(true);
    mockCreateItinerary.mockRejectedValue({ status: 401, message: 'Unauthorized' });
    const { result } = renderHook(() => useSavedCourses());

    let saveResult: Awaited<ReturnType<typeof result.current.saveCourse>> | undefined;
    await act(async () => {
      saveResult = await result.current.saveCourse(course);
    });

    expect(saveResult).toEqual({ status: 'local', reason: 'unauthorized' });
    expect(readSavedCourses()).toHaveLength(1);
    expect(readSavedCourses()[0].syncedItineraryId).toBeUndefined();
  });

  it('로그인 상태에서는 서버 일정으로 저장하고 동기화 표시를 남긴다', async () => {
    setAuthenticated(true);
    mockCreateItinerary.mockResolvedValue({ id: 77 } as Awaited<
      ReturnType<typeof createItinerary>
    >);
    const { result } = renderHook(() => useSavedCourses());

    await act(async () => {
      await result.current.saveCourse(course);
    });

    expect(mockCreateItinerary).toHaveBeenCalledTimes(1);
    const payload = mockCreateItinerary.mock.calls[0][0] as ReturnType<typeof toItineraryPayload>;
    expect(payload.items.map(item => item.title)).toEqual(['남한산성 행궁', '수어장대']);
    expect(readSavedCourses()[0].syncedItineraryId).toBe(77);
  });

  it('게스트로 저장한 코스는 로그인 후 병합을 제안하고, 수락하면 서버로 옮긴다', async () => {
    const { result } = renderHook(() => useSavedCourses());
    await act(async () => {
      await result.current.saveCourse(course);
    });
    expect(result.current.mergeOffer).toBe(false);

    mockCreateItinerary.mockResolvedValue({ id: 101 } as Awaited<
      ReturnType<typeof createItinerary>
    >);
    setAuthenticated(true);

    await waitFor(() => expect(result.current.mergeOffer).toBe(true));

    let merge: Awaited<ReturnType<typeof result.current.mergeToServer>> | undefined;
    await act(async () => {
      merge = await result.current.mergeToServer();
    });

    expect(merge).toEqual({ merged: 1, failed: 0, unauthorized: false });
    expect(result.current.mergeOffer).toBe(false);
    expect(result.current.unsyncedCourses).toHaveLength(0);
    expect(readSavedCourses()[0].syncedItineraryId).toBe(101);
  });

  it('autoMerge 옵션이면 로그인 상태 진입 시 바로 병합한다', async () => {
    upsertSavedCourse(course);
    mockCreateItinerary.mockResolvedValue({ id: 5 } as Awaited<ReturnType<typeof createItinerary>>);
    setAuthenticated(true);

    renderHook(() => useSavedCourses({ autoMerge: true }));

    await waitFor(() => expect(readSavedCourses()[0].syncedItineraryId).toBe(5));
  });
});

describe('savedCourses storage', () => {
  beforeEach(() => localStorage.clear());

  it('손상되었거나 버전이 다른 데이터는 무시한다', () => {
    localStorage.setItem(SAVED_COURSES_STORAGE_KEY, '{not json');
    expect(readSavedCourses()).toEqual([]);

    localStorage.setItem(SAVED_COURSES_STORAGE_KEY, JSON.stringify({ version: 2, courses: [] }));
    expect(readSavedCourses()).toEqual([]);
  });
});

describe('kakaoMap links', () => {
  it('로그인 없이 열 수 있는 길찾기/장소 링크를 만든다', () => {
    expect(buildKakaoDirectionsUrl('남한산성 행궁', 37.4786, 127.182)).toBe(
      `https://map.kakao.com/link/to/${encodeURIComponent('남한산성 행궁')},37.4786,127.182`
    );
    expect(buildKakaoPlaceUrl('A,B', 37.1, 127.2)).toBe(
      `https://map.kakao.com/link/map/${encodeURIComponent('A B')},37.1,127.2`
    );
  });
});
