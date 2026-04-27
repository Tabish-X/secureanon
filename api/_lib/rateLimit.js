import { queryBuilder, sanitizeInput, sendError } from './database.js';

const RATE_LIMITS = {
  post_create: { maxRequests: 5, windowMs: 3600000 },
  comment_create: { maxRequests: 20, windowMs: 3600000 },
  vote: { maxRequests: 50, windowMs: 3600000 },
  login: { maxRequests: 5, windowMs: 900000 },
  admin_login: { maxRequests: 5, windowMs: 900000 },
  general: { maxRequests: 100, windowMs: 60000 }
};

export async function checkRateLimit(sessionId, ip, action) {
  if (!sessionId && !ip) {
    return { allowed: true };
  }

  const limit = RATE_LIMITS[action] || RATE_LIMITS.general;
  const now = Date.now();

  try {
    const qb = await queryBuilder('rate_limits');

    const { data: existing } = await qb
      .select('*')
      .eq('session_id', sessionId || 'anonymous')
      .eq('action', action)
      .single();

    if (existing) {
      const elapsed = now - new Date(existing.window_start).getTime();

      if (elapsed < limit.windowMs) {
        if (existing.count >= limit.maxRequests) {
          return {
            allowed: false,
            remaining: 0,
            reset: Math.ceil((limit.windowMs - elapsed) / 1000)
          };
        }

        await qb
          .update({ count: existing.count + 1 })
          .eq('id', existing.id);

        return {
          allowed: true,
          remaining: limit.maxRequests - existing.count - 1,
          reset: Math.ceil((limit.windowMs - elapsed) / 1000)
        };
      }

      await qb
        .update({ count: 1, window_start: new Date().toISOString() })
        .eq('id', existing.id);

      return {
        allowed: true,
        remaining: limit.maxRequests - 1,
        reset: Math.ceil(limit.windowMs / 1000)
      };
    }

    await qb.insert({
      session_id: sessionId || 'anonymous',
      ip_address: ip,
      action: action,
      count: 1,
      window_start: new Date().toISOString()
    });

    return {
      allowed: true,
      remaining: limit.maxRequests - 1,
      reset: Math.ceil(limit.windowMs / 1000)
    };
  } catch (error) {
    console.error('Rate limit check failed:', error);
    return { allowed: true };
  }
}

export function rateLimitMiddleware(action) {
  return async (req, res, next) => {
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
               req.headers['x-real-ip'] ||
               req.socket?.remoteAddress;

    const sessionId = req.session?.id;

    const result = await checkRateLimit(sessionId, ip, action);

    res.setHeader('X-RateLimit-Remaining', result.remaining || 0);
    res.setHeader('X-RateLimit-Reset', result.reset || 60);

    if (!result.allowed) {
      return sendError(res, 429, 'RATE_LIMIT_EXCEEDED', `Rate limit exceeded. Try again in ${result.reset} seconds.`);
    }

    next();
  };
}

export async function cleanupExpiredRateLimits() {
  try {
    const qb = await queryBuilder('rate_limits');
    const cutoff = new Date(Date.now() - 3600000).toISOString();

    await qb
      .delete()
      .lt('window_start', cutoff);
  } catch (error) {
    console.error('Rate limit cleanup failed:', error);
  }
}