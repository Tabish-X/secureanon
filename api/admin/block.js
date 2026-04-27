export default async function handler(req, res) {
  if (req.method !== 'POST') {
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

    const { type, sessionId, ipAddress, reason } = req.body || {};

    if (!type || !['session', 'ip'].includes(type)) {
      return res.status(400).json({ error: true, code: 'INVALID_TYPE', message: 'Invalid block type' });
    }

    if (type === 'session' && !sessionId) {
      return res.status(400).json({ error: true, code: 'INVALID_SESSION', message: 'Session ID required' });
    }

    if (type === 'ip' && !ipAddress) {
      return res.status(400).json({ error: true, code: 'INVALID_IP', message: 'IP address required' });
    }

    const { queryBuilder } = await import('../../_lib/database.js');

    if (type === 'session') {
      const targetId = sessionId.length === 64 ? sessionId : null;

      if (!targetId) {
        return res.status(400).json({ error: true, code: 'INVALID_SESSION', message: 'Invalid session ID format' });
      }

      const qb = await queryBuilder('blocked_sessions');
      const { error } = await qb.insert({
        session_id: targetId,
        reason: reason || 'No reason provided',
        blocked_by: req.adminSession?.id || 'unknown'
      }).onConflict('session_id').merge({
        reason: reason || 'No reason provided',
        blocked_by: req.adminSession?.id || 'unknown',
        blocked_at: new Date().toISOString()
      });

      if (error) throw error;

      const sessionsQb = await queryBuilder('sessions');
      await sessionsQb.update({ is_blocked: true }).eq('id', targetId);

    } else if (type === 'ip') {
      const qb = await queryBuilder('blocked_ips');
      const { error } = await qb.insert({
        ip_address: ipAddress,
        reason: reason || 'No reason provided',
        blocked_by: req.adminSession?.id || 'unknown'
      }).onConflict('ip_address').merge({
        reason: reason || 'No reason provided',
        blocked_by: req.adminSession?.id || 'unknown',
        blocked_at: new Date().toISOString()
      });

      if (error) throw error;
    }

    const adminLogsQb = await queryBuilder('admin_logs');
    await adminLogsQb.insert({
      admin_session: req.adminSession?.id || 'unknown',
      action: `block_${type}`,
      target_type: type,
      target_id: type === 'session' ? sessionId : null,
      details: { [type === 'session' ? 'sessionId' : 'ipAddress']: type === 'session' ? sessionId : ipAddress, reason }
    });

    return res.status(200).json({
      success: true,
      message: `${type === 'session' ? 'Session' : 'IP'} blocked successfully`
    });

  } catch (error) {
    console.error('Block error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}