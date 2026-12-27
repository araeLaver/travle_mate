import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';

interface Bucket {
  count: number;
  resetAt: number;
}

interface RateLimitOptions {
  /** Window length in ms. */
  windowMs: number;
  /** Max requests per window for signed-in users. */
  maxAuthenticated: number;
  /** Max requests per window for anonymous visitors (keyed by IP). */
  maxAnonymous: number;
  /** Bucket namespace so separate limiters don't share counters. */
  name: string;
}

/**
 * Small in-memory fixed-window limiter. Fly runs a single machine for this app,
 * so per-process state is sufficient; swap for Redis if we scale horizontally.
 * Used to cap spend on paid upstreams (LLM calls).
 */
export const rateLimit = (opts: RateLimitOptions) => {
  const buckets = new Map<string, Bucket>();

  // Periodic cleanup so the map doesn't grow unbounded.
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, opts.windowMs);
  sweep.unref();

  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const userId = req.user?.id;
    const key = userId ? `${opts.name}:u:${userId}` : `${opts.name}:ip:${req.ip}`;
    const limit = userId ? opts.maxAuthenticated : opts.maxAnonymous;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limit - bucket.count)));

    if (bucket.count > limit) {
      const retryAfterSec = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: userId
          ? 'AI 요청 한도를 초과했어요. 잠시 후 다시 시도해 주세요.'
          : 'AI 체험 한도를 초과했어요. 로그인하면 더 많이 이용할 수 있어요.',
        retryAfterSeconds: retryAfterSec,
      });
    }
    next();
  };
};
