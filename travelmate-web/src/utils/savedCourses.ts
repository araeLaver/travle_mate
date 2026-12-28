import type { CreateItemRequest, CreateItineraryRequest } from '../services/itineraryService';

/**
 * 비로그인(게스트) 사용자가 저장한 추천 코스를 localStorage에 보관하는 버전 관리형 저장소.
 *
 * - 키에 버전(`v1`)을 포함해 스키마가 바뀌면 새 키로 마이그레이션할 수 있게 한다.
 * - 파싱 실패/스토리지 차단(사파리 프라이빗 모드 등) 시에도 예외를 던지지 않는다.
 */
export const SAVED_COURSES_STORAGE_KEY = 'fryndo.savedCourses.v1';
export const SAVED_COURSES_VERSION = 1;
export const MAX_SAVED_COURSES = 50;

export interface SavedCourseStop {
  order: number;
  name: string;
  latitude: number;
  longitude: number;
  description?: string;
  category?: string;
  estimatedStayMinutes?: number;
}

export interface SavedCourse {
  /** 추천 결과의 코스 ID (중복 저장 방지 키) */
  id: string;
  title: string;
  subtitle?: string;
  region?: string;
  totalEstimatedMinutes?: number;
  stops: SavedCourseStop[];
  /** ISO 8601 */
  savedAt: string;
  /** 서버 일정으로 병합된 경우 해당 일정 ID */
  syncedItineraryId?: number;
}

export type SavedCourseInput = Omit<SavedCourse, 'savedAt' | 'syncedItineraryId'>;

interface SavedCoursesEnvelope {
  version: number;
  courses: SavedCourse[];
}

const getStorage = (): Storage | null => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isValidStop = (value: unknown): value is SavedCourseStop => {
  if (!value || typeof value !== 'object') return false;
  const stop = value as Record<string, unknown>;
  return (
    typeof stop.name === 'string' &&
    isFiniteNumber(stop.latitude) &&
    isFiniteNumber(stop.longitude) &&
    isFiniteNumber(stop.order)
  );
};

const isValidCourse = (value: unknown): value is SavedCourse => {
  if (!value || typeof value !== 'object') return false;
  const course = value as Record<string, unknown>;
  return (
    typeof course.id === 'string' &&
    typeof course.title === 'string' &&
    typeof course.savedAt === 'string' &&
    Array.isArray(course.stops) &&
    course.stops.every(isValidStop)
  );
};

export function readSavedCourses(): SavedCourse[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(SAVED_COURSES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<SavedCoursesEnvelope>;
    if (parsed?.version !== SAVED_COURSES_VERSION || !Array.isArray(parsed.courses)) {
      return [];
    }
    return parsed.courses.filter(isValidCourse);
  } catch {
    return [];
  }
}

export function writeSavedCourses(courses: SavedCourse[]): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const envelope: SavedCoursesEnvelope = {
      version: SAVED_COURSES_VERSION,
      courses: courses.slice(0, MAX_SAVED_COURSES),
    };
    storage.setItem(SAVED_COURSES_STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

/** 코스를 맨 앞에 추가(같은 ID면 덮어쓰기)하고 갱신된 목록을 반환한다. */
export function upsertSavedCourse(
  input: SavedCourseInput,
  extra: Pick<SavedCourse, 'syncedItineraryId'> = {},
  now: Date = new Date()
): SavedCourse[] {
  const existing = readSavedCourses();
  const previous = existing.find(course => course.id === input.id);
  const next: SavedCourse = {
    ...input,
    stops: [...input.stops].sort((a, b) => a.order - b.order),
    savedAt: now.toISOString(),
    syncedItineraryId: extra.syncedItineraryId ?? previous?.syncedItineraryId,
  };
  const courses = [next, ...existing.filter(course => course.id !== input.id)];
  writeSavedCourses(courses);
  return readSavedCourses();
}

export function removeSavedCourse(id: string): SavedCourse[] {
  writeSavedCourses(readSavedCourses().filter(course => course.id !== id));
  return readSavedCourses();
}

export function markCourseSynced(id: string, itineraryId: number): SavedCourse[] {
  writeSavedCourses(
    readSavedCourses().map(course =>
      course.id === id ? { ...course, syncedItineraryId: itineraryId } : course
    )
  );
  return readSavedCourses();
}

export function getUnsyncedCourses(courses: SavedCourse[] = readSavedCourses()): SavedCourse[] {
  return courses.filter(course => course.syncedItineraryId === undefined);
}

const toDateOnly = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export type CreateItineraryWithItemsRequest = CreateItineraryRequest & {
  items: CreateItemRequest[];
};

/**
 * 저장된 코스를 `POST /itineraries` 요청 본문으로 변환한다.
 * (Node 백엔드는 body.items 배열을 함께 받아 한 트랜잭션으로 생성한다.)
 */
export function toItineraryPayload(
  course: SavedCourse,
  today: Date = new Date()
): CreateItineraryWithItemsRequest {
  const date = toDateOnly(today);
  const descriptionParts = [course.subtitle, course.region ? `지역: ${course.region}` : undefined];
  return {
    title: course.title,
    description: descriptionParts.filter(Boolean).join(' · ') || undefined,
    startDate: date,
    endDate: date,
    visibility: 'PRIVATE',
    items: course.stops.map((stop, index) => ({
      dayNumber: 1,
      orderIndex: index,
      type: 'ATTRACTION',
      title: stop.name,
      description: stop.description,
      placeName: stop.name,
      latitude: stop.latitude,
      longitude: stop.longitude,
      durationMinutes: stop.estimatedStayMinutes,
    })),
  };
}
