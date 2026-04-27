export default async function handler(req, res) {
  const { id } = req.query;

  if (!id || typeof id !== 'string' || id.length !== 36) {
    return res.status(400).json({ error: true, code: 'INVALID_ID', message: 'Invalid post ID' });
  }

  if (req.method === 'GET') {
    return handleGetPost(req, res, id);
  }

  if (req.method === 'DELETE') {
    return handleDeletePost(req, res, id);
  }

  return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
}

async function handleGetPost(req, res, id) {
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
    const qb = await queryBuilder('posts');

    const { data: post, error } = await qb
      .select('*')
      .eq('id', id)
      .eq('is_deleted', false)
      .single();

    if (error || !post) {
      return res.status(404).json({ error: true, code: 'NOT_FOUND', message: 'Post not found' });
    }

    let userVote = null;
    if (req.session) {
      const { data: vote } = await queryBuilder('votes')
        .select('vote_type')
        .eq('target_type', 'post')
        .eq('target_id', id)
        .eq('session_id', req.session.id)
        .single();

      userVote = vote?.vote_type || null;
    }

    return res.status(200).json({
      post: {
        ...post,
        userVote
      }
    });

  } catch (error) {
    console.error('Get post error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}

async function handleDeletePost(req, res, id) {
  try {
    const { sessionMiddleware, blockMiddleware, authMiddleware } = await import('../_lib/middleware.js');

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
    const qb = await queryBuilder('posts');

    const { data: post, error } = await qb
      .select('*')
      .eq('id', id)
      .single();

    if (error || !post) {
      return res.status(404).json({ error: true, code: 'NOT_FOUND', message: 'Post not found' });
    }

    if (post.author_session !== req.session.id && !req.isAdmin) {
      return res.status(403).json({ error: true, code: 'FORBIDDEN', message: 'Not authorized to delete this post' });
    }

    await qb
      .update({ is_deleted: true })
      .eq('id', id);

    return res.status(200).json({ success: true, message: 'Post deleted' });

  } catch (error) {
    console.error('Delete post error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}