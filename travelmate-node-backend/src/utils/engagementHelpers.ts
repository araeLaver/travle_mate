/**
 * Shared request/response helpers for engagement APIs
 * (bookmarks, reviews, achievements, points).
 */
import { Response } from 'express';
import { isDatabaseConfigured } from '../config/db';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Error body contains both `error` (Node backend convention) and `message`
 * (what the web apiClient reads).
 */
export const sendError = (res: Response, status: number, message: string) =>
  res.status(status).json({ error: message, message });

export const handleControllerError = (res: Response, tag: string, err: unknown, fallback: string) => {
  if (err instanceof HttpError) {
    return sendError(res, err.status, err.message);
  }
  console.error(`[${tag}]`, err);
  return sendError(res, 500, fallback);
};

export const ensureDbReady = (res: Response): boolean => {
  if (!isDatabaseConfigured()) {
    sendError(res, 503, 'Database is not configured');
    return false;
  }
  return true;
};

export const getParamString = (val: string | string[] | undefined): string => {
  if (Array.isArray(val)) return val[0] ?? '';
  return val ?? '';
};

export const parsePositiveInt = (val: unknown): number | null => {
  let raw: string;
  if (typeof val === 'number') raw = String(val);
  else if (typeof val === 'string') raw = val.trim();
  else if (Array.isArray(val) && typeof val[0] === 'string') raw = val[0].trim();
  else return null;
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
};

export const getQueryString = (val: unknown): string | undefined => {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(val) && typeof val[0] === 'string') {
    const trimmed = val[0].trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
};

export const parsePagination = (
  queryObj: Record<string, unknown>,
  defaultSize = 20,
  maxSize = 100
): { page: number; size: number; offset: number } => {
  const rawPage = Number(getQueryString(queryObj.page) ?? 0);
  const rawSize = Number(getQueryString(queryObj.size) ?? defaultSize);
  const page = Number.isFinite(rawPage) && rawPage >= 0 ? Math.min(Math.floor(rawPage), 100000) : 0;
  const size =
    Number.isFinite(rawSize) && rawSize > 0 ? Math.min(Math.floor(rawSize), maxSize) : defaultSize;
  return { page, size, offset: page * size };
};

export const parseLimit = (val: unknown, defaultLimit = 50, maxLimit = 100): number => {
  const n = Number(getQueryString(val) ?? defaultLimit);
  if (!Number.isFinite(n) || n <= 0) return defaultLimit;
  return Math.min(Math.floor(n), maxLimit);
};

/** Spring Data style page object used by the web client (PaginatedResponse / PageResponse). */
export const buildPage = <T>(content: T[], totalElements: number, page: number, size: number) => {
  const totalPages = size > 0 ? Math.ceil(totalElements / size) : 0;
  return {
    content,
    totalElements,
    totalPages,
    number: page,
    size,
    first: page === 0,
    last: page >= totalPages - 1,
    empty: content.length === 0,
  };
};

export const toIsoString = (val: unknown): string => {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  const parsed = new Date(String(val));
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
};

export const optionalTrimmedString = (
  val: unknown,
  field: string,
  maxLength: number
): string | null | undefined => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val !== 'string') throw new HttpError(400, `${field} 형식이 올바르지 않습니다.`);
  const trimmed = val.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${field}은(는) ${maxLength}자 이하여야 합니다.`);
  }
  return trimmed.length > 0 ? trimmed : null;
};
