export default async function handler(req, res) {
  const commentIdMatch = req.url.match(/\/comments\/([a-f0-9-]+)/);

  if (!commentIdMatch) {
    return res.status(400).json({ error: true, code: 'INVALID_URL', message: 'Invalid URL' });
  }

  const commentId = commentIdMatch[1];

  if (req.method === 'DELETE') {
    return handleDeleteComment(req, res, commentId);
  }

  return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
}

async function handleDeleteComment(req, res, commentId) {
  try {
    const { sessionMiddleware, blockMiddleware } = await import('../_lib/middleware.js');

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

    if (!req.session) {
      return res.status(401).json({ error: true, code: 'UNAUTHORIZED', message: 'Authentication required' });
    }

    const { queryBuilder } = await import('../_lib/database.js');
    const qb = await queryBuilder('comments');

    const { data: comment, error } = await qb
      .select('*')
      .eq('id', commentId)
      .single();

    if (error || !comment) {
      return res.status(404).json({ error: true, code: 'NOT_FOUND', message: 'Comment not found' });
    }

    if (comment.author_session !== req.session.id && !req.isAdmin) {
      return res.status(403).json({ error: true, code: 'FORBIDDEN', message: 'Not authorized to delete this comment' });
    }

    await qb
      .update({ is_deleted: true })
      .eq('id', commentId);

    const { data: post } = await queryBuilder('posts')
      .select('comment_count')
      .eq('id', comment.post_id)
      .single();

    if (post) {
      await queryBuilder('posts')
        .update({ comment_count: Math.max(0, post.comment_count - 1) })
        .eq('id', comment.post_id);
    }

    return res.status(200).json({ success: true, message: 'Comment deleted' });

  } catch (error) {
    console.error('Delete comment error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}