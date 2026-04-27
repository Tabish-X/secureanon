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
    const qb = await queryBuilder('comments');

    const { data: comments, error } = await qb
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    return res.status(200).json({
      comments: comments || []
    });

  } catch (error) {
    console.error('Admin get comments error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}