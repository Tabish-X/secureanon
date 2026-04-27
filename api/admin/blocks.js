export default async function handler(req, res) {
  if (req.method !== 'GET') {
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

    const { queryBuilder } = await import('../../_lib/database.js');

    const [sessionsData, ipsData] = await Promise.all([
      queryBuilder('blocked_sessions').select('*').order('blocked_at', { ascending: false }),
      queryBuilder('blocked_ips').select('*').order('blocked_at', { ascending: false })
    ]);

    return res.status(200).json({
      sessions: sessionsData.data || [],
      ips: ipsData.data || []
    });

  } catch (error) {
    console.error('Get blocks error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}