interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const MAX_TRACKED_KEYS = 5000;

export class FixedWindowRateLimiter {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  public check(key: string, now = Date.now()): RateLimitResult {
    this.pruneIfNeeded(now);

    const existing = this.store.get(key);
    if (!existing || now >= existing.resetAt) {
      this.store.set(key, { count: 1, resetAt: now + this.windowMs });
      return {
        allowed: true,
        remaining: Math.max(0, this.maxRequests - 1),
        retryAfterSeconds: Math.ceil(this.windowMs / 1000),
      };
    }

    if (existing.count >= this.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - existing.count),
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  private pruneIfNeeded(now: number): void {
    if (this.store.size < MAX_TRACKED_KEYS) return;
    for (const [k, entry] of this.store.entries()) {
      if (now >= entry.resetAt) {
        this.store.delete(k);
      }
    }
    // If still at capacity under high cardinality flood, evict oldest entries
    if (this.store.size >= MAX_TRACKED_KEYS) {
      const toDrop = Math.floor(MAX_TRACKED_KEYS * 0.25);
      let dropped = 0;
      for (const k of this.store.keys()) {
        this.store.delete(k);
        dropped += 1;
        if (dropped >= toDrop) break;
      }
    }
  }
}

// 12 live scans per minute per client IP
export const scanRateLimiter = new FixedWindowRateLimiter(12, 60_000);

// 5 audit pack lead submissions per 10 minutes per client IP
export const leadRateLimiter = new FixedWindowRateLimiter(5, 600_000);

export function extractClientKey(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first && first.length <= 64) return first;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp && realIp.length <= 64) return realIp;
  return 'local-client';
}
