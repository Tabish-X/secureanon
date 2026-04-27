export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
  }

  try {
    const { accessKey } = req.body || {};

    if (!accessKey || typeof accessKey !== 'string') {
      return res.status(400).json({ error: true, code: 'INVALID_REQUEST', message: 'Access key required' });
    }

    const { validateAccessKey, generateSessionCookie, generateAdminCookie, checkSessionLimit } = await import('../_lib/auth.js');
    const { queryBuilder, sanitizeInput, getClientIp, getUserAgent, sendError } = await import('../_lib/database.js');
    const { checkRateLimit } = await import('../_lib/rateLimit.js');

    const ip = getClientIp(req);

    const rateLimitResult = await checkRateLimit(null, ip, 'login');
    if (!rateLimitResult.allowed) {
      return res.status(429).json({
        error: true,
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Too many login attempts. Try again in ${rateLimitResult.reset} seconds.`
      });
    }

    if (!validateAccessKey(accessKey)) {
      return res.status(401).json({ error: true, code: 'INVALID_KEY', message: 'Invalid access key' });
    }

    const withinLimit = await checkSessionLimit();
    if (!withinLimit) {
      return res.status(503).json({
        error: true,
        code: 'ROOM_FULL',
        message: 'Room is full. Please try again later.'
      });
    }

    const { generateSessionId } = await import('../_lib/database.js');
    const sessionId = generateSessionId();

    const qb = await queryBuilder('sessions');
    await qb.insert({
      id: sessionId,
      ip_address: ip,
      user_agent: getUserAgent(req),
      is_blocked: false
    });

    const isAdmin = accessKey.startsWith('ADMIN:');

    let cookie;
    if (isAdmin) {
      cookie = generateAdminCookie(sessionId);
    } else {
      cookie = generateSessionCookie(sessionId);
    }

    res.setHeader('Set-Cookie', cookie);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    return res.status(200).json({
      success: true,
      session: {
        id: sessionId,
        createdAt: new Date().toISOString()
      },
      isAdmin: isAdmin
    });

  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}