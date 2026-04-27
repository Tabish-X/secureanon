export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
  }

  try {
    const { sessionMiddleware } = await import('../_lib/middleware.js');

    await new Promise((resolve, reject) => {
      sessionMiddleware(req, res, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    if (!req.session) {
      return res.status(401).json({ error: true, code: 'UNAUTHORIZED', message: 'Not authenticated' });
    }

    return res.status(200).json({
      authenticated: true,
      session: req.session,
      isAdmin: req.isAdmin || false
    });

  } catch (error) {
    console.error('Verify error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}