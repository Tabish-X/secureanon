export default async function handler(req, res) {
  const postIdMatch = req.url.match(/\/admin\/posts\/([a-f0-9-]+)/);

  if (!postIdMatch) {
    return res.status(400).json({ error: true, code: 'INVALID_URL', message: 'Invalid URL' });
  }

  const postId = postIdMatch[1];

  if (req.method === 'DELETE') {
    return handleForceDeletePost(req, res, postId);
  }

  return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
}

async function handleForceDeletePost(req, res, postId) {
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
    const qb = await queryBuilder('posts');

    const { data: post } = await qb
      .select('*')
      .eq('id', postId)
      .single();

    if (!post) {
      return res.status(404).json({ error: true, code: 'NOT_FOUND', message: 'Post not found' });
    }

    await qb
      .update({ is_deleted: true })
      .eq('id', postId);

    const adminLogsQb = await queryBuilder('admin_logs');
    await adminLogsQb.insert({
      admin_session: req.adminSession?.id || 'unknown',
      action: 'delete_post',
      target_type: 'post',
      target_id: postId,
      details: { title: post.title }
    });

    return res.status(200).json({
      success: true,
      message: 'Post deleted successfully'
    });

  } catch (error) {
    console.error('Admin delete post error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}