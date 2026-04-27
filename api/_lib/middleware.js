import { queryBuilder, sanitizeInput, sendError } from './database.js';

export async function blockMiddleware(req, res, next) {
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
             req.headers['x-real-ip'] ||
             req.socket?.remoteAddress;

  if (ip && ip !== 'unknown') {
    try {
      const qb = await queryBuilder('blocked_ips');
      const { data: blockedIp } = await qb
        .select('*')
        .eq('ip_address', ip)
        .single();

      if (blockedIp) {
        return sendError(res, 403, 'IP_BLOCKED', 'Your IP address has been blocked.');
      }
    } catch (error) {
      console.error('Block check failed:', error);
    }
  }

  if (req.session?.id) {
    try {
      const qb = await queryBuilder('blocked_sessions');
      const { data: blockedSession } = await qb
        .select('*')
        .eq('session_id', req.session.id)
        .single();

      if (blockedSession) {
        return sendError(res, 403, 'SESSION_BLOCKED', 'Your session has been blocked.');
      }
    } catch (error) {
      console.error('Session block check failed:', error);
    }
  }

  next();
}

export async function sessionMiddleware(req, res, next) {
  req.session = null;
  req.isAdmin = false;

  const sessionCookie = req.headers.cookie?.split(';')
    .find(c => c.trim().startsWith('session='));

  const adminCookie = req.headers.cookie?.split(';')
    .find(c => c.trim().startsWith('admin_session='));

  if (sessionCookie) {
    const sessionId = sessionCookie.split('=')[1];

    if (sessionId && sessionId.length === 64) {
      try {
        const qb = await queryBuilder('sessions');
        const { data: session } = await qb
          .select('*')
          .eq('id', sessionId)
          .single();

        if (session && !session.is_blocked) {
          const lastActive = new Date(session.last_active);
          const now = new Date();
          const hoursSinceActive = (now - lastActive) / (1000 * 60 * 60);

          if (hoursSinceActive < 24) {
            req.session = {
              id: session.id,
              createdAt: session.created_at,
              isAdmin: false
            };

            await qb
              .update({ last_active: new Date().toISOString() })
              .eq('id', sessionId);
          } else {
            await qb.delete().eq('id', sessionId);
          }
        }
      } catch (error) {
        console.error('Session verification failed:', error);
      }
    }
  }

  if (adminCookie) {
    const adminSessionId = adminCookie.split('=')[1];

    if (adminSessionId && adminSessionId.length === 64) {
      try {
        const qb = await queryBuilder('sessions');
        const { data: adminSession } = await qb
          .select('*')
          .eq('id', adminSessionId)
          .eq('is_blocked', false)
          .single();

        if (adminSession) {
          req.isAdmin = true;
          req.adminSession = {
            id: adminSession.id
          };
        }
      } catch (error) {
        console.error('Admin session verification failed:', error);
      }
    }
  }

  next();
}

export function authMiddleware(req, res, next) {
  if (!req.session) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Authentication required');
  }
  next();
}

export function adminAuthMiddleware(req, res, next) {
  if (!req.isAdmin) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Admin access required');
  }
  next();
}