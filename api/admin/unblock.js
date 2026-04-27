export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
  }

  try {
    const { sessionMiddleware, blockMiddleware } = await import('../../_lib/middleware.js');

    await new Promise((resolve, reject) => {
      sessionMiddleware(req, res, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    await new Promise((resolve, reject) => {
      blockMiddleware(req, res, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    if (!req.isAdmin) {
      return res.status(401).json({ error: true, code: 'UNAUTHORIZED', message: 'Admin access required' });
    }

    const urlParts = req.url.split('/');
    const type = urlParts.includes('session') ? 'session' : urlParts.includes('ip') ? 'ip' : null;

    if (!type) {
      return res.status(400).json({ error: true, code: 'INVALID_URL', message: 'Invalid unblock URL' });
    }

    const { queryBuilder } = await import('../../_lib/database.js');

    if (type === 'session') {
      const sessionIdIndex = urlParts.indexOf('unblock') + 1;
      const sessionId = urlParts[sessionIdIndex];

      if (!sessionId || sessionId.length !== 64) {
        return res.status(400).json({ error: true, code: 'INVALID_SESSION', message: 'Invalid session ID' });
      }

      const qb = await queryBuilder('blocked_sessions');
      await qb.delete().eq('session_id', sessionId);

      const sessionsQb = await queryBuilder('sessions');
      await sessionsQb.update({ is_blocked: false }).eq('id', sessionId);

    } else if (type === 'ip') {
      const ipIndex = urlParts.indexOf('unblock') + 1;
      const ipAddress = decodeURIComponent(urlParts[ipIndex]);

      if (!ipAddress) {
        return res.status(400).json({ error: true, code: 'INVALID_IP', message: 'Invalid IP address' });
      }

      const qb = await queryBuilder('blocked_ips');
      await qb.delete().eq('ip_address', ipAddress);
    }

    const adminLogsQb = await queryBuilder('admin_logs');
    await adminLogsQb.insert({
      admin_session: req.adminSession?.id || 'unknown',
      action: `unblock_${type}`,
      target_type: type
    });

    return res.status(200).json({
      success: true,
      message: `${type === 'session' ? 'Session' : 'IP'} unblocked successfully`
    });

  } catch (error) {
    console.error('Unblock error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}