import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const WINDOW_MS = 10 * 60 * 1000;

// Requests allowed per IP within the 10 minute window, per AI endpoint.
const BUCKET_LIMITS = {
  "generate-cv": 5,
  "analyze-job": 10,
  "optimize-cv": 10,
  "improve-experience": 30,
  "review-loop": 20,
} as const;

export type RateLimitBucket = keyof typeof BUCKET_LIMITS;

const memory = new Map<string, { count: number; reset: number }>();
const limiters = new Map<RateLimitBucket, Ratelimit>();

type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
};

function getUpstashLimiter(bucket: RateLimitBucket) {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }

  let limiter = limiters.get(bucket);

  if (!limiter) {
    limiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(BUCKET_LIMITS[bucket], "10 m"),
      analytics: true,
      prefix: `ai-cv-generator:${bucket}`,
    });
    limiters.set(bucket, limiter);
  }

  return limiter;
}

function localLimit(bucket: RateLimitBucket, identifier: string): RateLimitResult {
  const limit = BUCKET_LIMITS[bucket];
  const key = `${bucket}:${identifier}`;
  const now = Date.now();
  const current = memory.get(key);

  if (!current || current.reset <= now) {
    const reset = now + WINDOW_MS;
    memory.set(key, { count: 1, reset });
    return { success: true, limit, remaining: limit - 1, reset };
  }

  if (current.count >= limit) {
    return { success: false, limit, remaining: 0, reset: current.reset };
  }

  current.count += 1;

  return {
    success: true,
    limit,
    remaining: limit - current.count,
    reset: current.reset,
  };
}

export function getClientIdentifier(headers: Headers) {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "local"
  );
}

export async function checkRateLimit(
  bucket: RateLimitBucket,
  identifier: string,
): Promise<RateLimitResult> {
  const limiter = getUpstashLimiter(bucket);

  if (!limiter) {
    return localLimit(bucket, identifier);
  }

  const result = await limiter.limit(identifier);

  return {
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
  };
}

/**
 * Applies the bucket's rate limit to an API request. Returns a 429 response
 * when the limit is exceeded, or null when the request may proceed.
 */
export async function rateLimitRequest(
  request: Request,
  bucket: RateLimitBucket,
): Promise<Response | null> {
  const result = await checkRateLimit(bucket, getClientIdentifier(request.headers));

  if (result.success) {
    return null;
  }

  const retryAfterSeconds = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));

  return Response.json(
    {
      message: `Alcanzaste el limite de ${result.limit} solicitudes en 10 minutos. Intenta nuevamente en ${Math.ceil(retryAfterSeconds / 60)} min.`,
    },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    },
  );
}
