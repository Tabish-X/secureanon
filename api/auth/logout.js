export default async function handler(req, res) {
  if (req.method !== 'POST') {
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

    if (req.session) {
      try {
        const { queryBuilder } = await import('../_lib/database.js');
        const qb = await queryBuilder('sessions');
        await qb.delete().eq('id', req.session.id);
      } catch (error) {
        console.error('Session deletion failed:', error);
      }
    }

    if (req.isAdmin && req.adminSession) {
      try {
        const { queryBuilder } = await import('../_lib/database.js');
        const qb = await queryBuilder('sessions');
        await qb.delete().eq('id', req.adminSession.id);
      } catch (error) {
        console.error('Admin session deletion failed:', error);
      }
    }

    res.setHeader('Set-Cookie', [
      'session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0',
      'admin_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'
    ]);

    return res.status(200).json({ success: true, message: 'Logged out successfully' });

  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}