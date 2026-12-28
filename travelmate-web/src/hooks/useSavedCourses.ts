import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { createItinerary } from '../services/itineraryService';
import {
  SavedCourse,
  SavedCourseInput,
  SAVED_COURSES_STORAGE_KEY,
  getUnsyncedCourses,
  markCourseSynced,
  readSavedCourses,
  removeSavedCourse,
  toItineraryPayload,
  upsertSavedCourse,
} from '../utils/savedCourses';

export type SaveCourseResult =
  | { status: 'server'; itineraryId: number }
  | { status: 'local'; reason: 'guest' | 'unauthorized' | 'server-error' };

export interface MergeResult {
  merged: number;
  failed: number;
  /** 토큰 만료 등으로 401이 발생해 병합을 중단했는지 */
  unauthorized: boolean;
}

export interface UseSavedCoursesOptions {
  /** 로그인 전환 시 확인 없이 바로 서버로 병합할지 (기본: false → mergeOffer로 사용자에게 제안) */
  autoMerge?: boolean;
}

const getStatus = (error: unknown): number | undefined => {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    return typeof status === 'number' ? status : undefined;
  }
  return undefined;
};

const isUnauthorized = (error: unknown): boolean => {
  const status = getStatus(error);
  return status === 401 || status === 403;
};

const extractId = (value: unknown): number | undefined => {
  if (value && typeof value === 'object' && 'id' in value) {
    const id = Number((value as { id?: unknown }).id);
    return Number.isFinite(id) ? id : undefined;
  }
  return undefined;
};

async function pushToServer(course: SavedCourse): Promise<number> {
  const created = await createItinerary(toItineraryPayload(course));
  const id = extractId(created);
  if (id === undefined) {
    throw new Error('일정 ID를 확인할 수 없습니다.');
  }
  return id;
}

/**
 * 추천 코스 저장 훅.
 *
 * - 비로그인: localStorage(`fryndo.savedCourses.v1`)에만 저장 → 로그인 벽 없음.
 * - 로그인: `POST /itineraries`로 서버 저장. 401/네트워크 오류 시 로그인 페이지로 튕기지 않고
 *   로컬 저장으로 폴백한다.
 * - 게스트 → 로그인 전환 시 로컬에만 있는 코스가 있으면 `mergeOffer`를 켜서 병합을 제안한다.
 */
export function useSavedCourses(options: UseSavedCoursesOptions = {}) {
  const { autoMerge = false } = options;
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const [courses, setCourses] = useState<SavedCourse[]>(() => readSavedCourses());
  const [isMerging, setIsMerging] = useState(false);
  const [mergeOffer, setMergeOffer] = useState(false);
  const mergeHandled = useRef(false);

  // 다른 탭에서 저장한 내용 동기화
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === SAVED_COURSES_STORAGE_KEY) {
        setCourses(readSavedCourses());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const unsyncedCourses = useMemo(() => getUnsyncedCourses(courses), [courses]);

  const isSaved = useCallback((id: string) => courses.some(course => course.id === id), [courses]);

  const saveCourse = useCallback(
    async (input: SavedCourseInput): Promise<SaveCourseResult> => {
      // 1) 항상 로컬에 먼저 저장 → 서버 실패와 무관하게 사용자가 코스를 잃지 않는다.
      const local = upsertSavedCourse(input);
      setCourses(local);

      if (!isAuthenticated) {
        return { status: 'local', reason: 'guest' };
      }

      const saved = local.find(course => course.id === input.id);
      if (saved?.syncedItineraryId !== undefined) {
        return { status: 'server', itineraryId: saved.syncedItineraryId };
      }

      try {
        const itineraryId = await pushToServer(saved ?? { ...input, savedAt: '' });
        setCourses(markCourseSynced(input.id, itineraryId));
        return { status: 'server', itineraryId };
      } catch (error) {
        return {
          status: 'local',
          reason: isUnauthorized(error) ? 'unauthorized' : 'server-error',
        };
      }
    },
    [isAuthenticated]
  );

  const removeCourse = useCallback((id: string) => {
    setCourses(removeSavedCourse(id));
  }, []);

  const mergeToServer = useCallback(async (): Promise<MergeResult> => {
    const pending = getUnsyncedCourses(readSavedCourses());
    const result: MergeResult = { merged: 0, failed: 0, unauthorized: false };
    if (!isAuthenticated || pending.length === 0) {
      setMergeOffer(false);
      return result;
    }

    setIsMerging(true);
    try {
      for (const course of pending) {
        try {
          const itineraryId = await pushToServer(course);
          markCourseSynced(course.id, itineraryId);
          result.merged += 1;
        } catch (error) {
          if (isUnauthorized(error)) {
            result.unauthorized = true;
            result.failed += pending.length - result.merged - result.failed;
            break;
          }
          result.failed += 1;
        }
      }
    } finally {
      setCourses(readSavedCourses());
      setIsMerging(false);
      setMergeOffer(false);
    }
    return result;
  }, [isAuthenticated]);

  const dismissMergeOffer = useCallback(() => setMergeOffer(false), []);

  // 로그인 상태에서 로컬 전용 코스가 있으면(게스트 → 로그인 전환, 또는 로그인 후 페이지 재진입)
  // 인증 세션당 한 번만 병합을 제안/수행한다.
  useEffect(() => {
    if (!isAuthenticated) {
      mergeHandled.current = false;
      return;
    }
    if (mergeHandled.current || getUnsyncedCourses(readSavedCourses()).length === 0) return;
    mergeHandled.current = true;

    if (autoMerge) {
      void mergeToServer();
    } else {
      setMergeOffer(true);
    }
  }, [isAuthenticated, autoMerge, mergeToServer]);

  return {
    courses,
    unsyncedCourses,
    isAuthenticated,
    isSaved,
    saveCourse,
    removeCourse,
    mergeToServer,
    isMerging,
    mergeOffer,
    dismissMergeOffer,
  };
}
