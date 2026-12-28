import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';

export const parsePositiveInt = (value: unknown): number | null => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
};

export const parseNonNegativeInt = (value: unknown, fallback: number): number => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw === null || raw === '') return fallback;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0) return fallback;
  return num;
};

/** Parses page/size query params with sane bounds. */
export const parsePagination = (
  q: Record<string, unknown>,
  defaultSize: number,
  maxSize = 100
): { page: number; size: number; offset: number } => {
  const page = parseNonNegativeInt(q.page, 0);
  const size = Math.min(maxSize, Math.max(1, parsePositiveInt(q.size) ?? defaultSize));
  return { page, size, offset: page * size };
};

/** Spring-style Page<T> envelope that travelmate-web's PaginatedResponse<T> expects. */
export const toPage = <T>(content: T[], totalElements: number, page: number, size: number) => {
  const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);
  return {
    content,
    totalElements,
    totalPages,
    number: page,
    size,
    first: page === 0,
    last: totalPages === 0 || page >= totalPages - 1,
    empty: content.length === 0,
  };
};

export const getAuthUserId = (req: AuthRequest): number | null => parsePositiveInt(req.user?.id);

export const toIso = (value: string | Date | null | undefined): string | undefined => {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

/**
 * Error body keeps the backend's `{ error }` convention and also exposes `message`,
 * which travelmate-web's apiClient surfaces to users.
 */
export const sendError = (res: Response, status: number, message: string, code?: string) =>
  res.status(status).json(code ? { error: message, message, code } : { error: message, message });
