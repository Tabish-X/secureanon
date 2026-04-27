export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
  }

  return handleAdminLogin(req, res);
}

async function handleAdminLogin(req, res) {
  try {
    const { validateAdminCredentials, generateAdminCookie } = await import('../../_lib/auth.js');
    const { queryBuilder, generateSessionId, getClientIp, getUserAgent } = await import('../../_lib/database.js');
    const { checkRateLimit } = await import('../../_lib/rateLimit.js');

    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({ error: true, code: 'INVALID_REQUEST', message: 'Username and password required' });
    }

    const ip = getClientIp(req);

    const rateResult = await checkRateLimit(null, ip, 'admin_login');
    if (!rateResult.allowed) {
      return res.status(429).json({
        error: true,
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Too many login attempts. Try again in ${rateResult.reset} seconds.`
      });
    }

    if (!validateAdminCredentials(username, password)) {
      return res.status(401).json({ error: true, code: 'INVALID_CREDENTIALS', message: 'Invalid admin credentials' });
    }

    const sessionId = generateSessionId();

    const qb = await queryBuilder('sessions');
    await qb.insert({
      id: sessionId,
      ip_address: ip,
      user_agent: getUserAgent(req),
      is_blocked: false
    });

    const cookie = generateAdminCookie(sessionId);

    res.setHeader('Set-Cookie', cookie);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    return res.status(200).json({
      success: true,
      message: 'Admin login successful'
    });

  } catch (error) {
    console.error('Admin login error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}