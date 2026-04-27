export default async function handler(req, res) {
  const commentIdMatch = req.url.match(/\/admin\/comments\/([a-f0-9-]+)/);

  if (!commentIdMatch) {
    return res.status(400).json({ error: true, code: 'INVALID_URL', message: 'Invalid URL' });
  }

  const commentId = commentIdMatch[1];

  if (req.method === 'DELETE') {
    return handleForceDeleteComment(req, res, commentId);
  }

  return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
}

async function handleForceDeleteComment(req, res, commentId) {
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

    const { data: comment } = await qb
      .select('*')
      .eq('id', commentId)
      .single();

    if (!comment) {
      return res.status(404).json({ error: true, code: 'NOT_FOUND', message: 'Comment not found' });
    }

    await qb
      .update({ is_deleted: true })
      .eq('id', commentId);

    const adminLogsQb = await queryBuilder('admin_logs');
    await adminLogsQb.insert({
      admin_session: req.adminSession?.id || 'unknown',
      action: 'delete_comment',
      target_type: 'comment',
      target_id: commentId,
      details: { body: comment.body.substring(0, 100) }
    });

    return res.status(200).json({
      success: true,
      message: 'Comment deleted successfully'
    });

  } catch (error) {
    console.error('Admin delete comment error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}