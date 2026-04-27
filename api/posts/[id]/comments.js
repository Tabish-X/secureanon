export default async function handler(req, res) {
  const { id } = req.query;

  if (!id || typeof id !== 'string' || id.length !== 36) {
    return res.status(400).json({ error: true, code: 'INVALID_ID', message: 'Invalid post ID' });
  }

  if (req.method === 'GET') {
    return handleGetComments(req, res, id);
  }

  if (req.method === 'POST') {
    return handleCreateComment(req, res, id);
  }

  return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
}

async function handleGetComments(req, res, postId) {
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

    if (!req.session) {
      return res.status(401).json({ error: true, code: 'UNAUTHORIZED', message: 'Authentication required' });
    }

    const { queryBuilder } = await import('../../_lib/database.js');

    const postQb = await queryBuilder('posts');
    const { data: post } = await postQb
      .select('*')
      .eq('id', postId)
      .eq('is_deleted', false)
      .single();

    if (!post) {
      return res.status(404).json({ error: true, code: 'NOT_FOUND', message: 'Post not found' });
    }

    const { data: comments, error } = await queryBuilder('comments')
      .select('*')
      .eq('post_id', postId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: true });

    if (error) throw error;

    let votesMap = new Map();
    if (req.session) {
      const { data: votes } = await queryBuilder('votes')
        .select('*')
        .eq('session_id', req.session.id)
        .eq('target_type', 'comment');

      votes?.forEach(v => {
        votesMap.set(v.target_id, v.vote_type);
      });
    }

    const commentsWithVotes = comments?.map(comment => ({
      ...comment,
      userVote: votesMap.get(comment.id) || null
    })) || [];

    return res.status(200).json({
      comments: commentsWithVotes
    });

  } catch (error) {
    console.error('Get comments error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}

async function handleCreateComment(req, res, postId) {
  try {
    const { sessionMiddleware, blockMiddleware } = await import('../../_lib/middleware.js');
    const { checkRateLimit } = await import('../../_lib/rateLimit.js');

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

    const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
               req.headers['x-real-ip'] ||
               req.socket?.remoteAddress;

    const rateResult = await checkRateLimit(req.session.id, clientIp, 'comment_create');
    if (!rateResult.allowed) {
      return res.status(429).json({
        error: true,
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Rate limit exceeded. Try again in ${rateResult.reset} seconds.`
      });
    }

    const { body, parentId } = req.body || {};

    if (!body || typeof body !== 'string' || body.trim().length === 0) {
      return res.status(400).json({ error: true, code: 'INVALID_BODY', message: 'Comment body is required' });
    }

    const sanitizedBody = body.trim().slice(0, 5000);

    if (sanitizedBody.length === 0) {
      return res.status(400).json({ error: true, code: 'BODY_TOO_SHORT', message: 'Comment body is required' });
    }

    const { queryBuilder, getClientIp } = await import('../../_lib/database.js');

    const postQb = await queryBuilder('posts');
    const { data: post } = await postQb
      .select('*')
      .eq('id', postId)
      .eq('is_deleted', false)
      .single();

    if (!post) {
      return res.status(404).json({ error: true, code: 'NOT_FOUND', message: 'Post not found' });
    }

    if (parentId) {
      const { data: parentComment } = await queryBuilder('comments')
        .select('*')
        .eq('id', parentId)
        .eq('post_id', postId)
        .eq('is_deleted', false)
        .single();

      if (!parentComment) {
        return res.status(400).json({ error: true, code: 'INVALID_PARENT', message: 'Parent comment not found' });
      }
    }

    const ip = getClientIp(req);
    const qb = await queryBuilder('comments');

    const { data: comment, error } = await qb.insert({
      post_id: postId,
      parent_id: parentId || null,
      body: sanitizedBody,
      author_session: req.session.id,
      author_ip: ip,
      upvotes: 0,
      downvotes: 0,
      is_deleted: false
    }).select().single();

    if (error) throw error;

    await queryBuilder('posts')
      .update({ comment_count: post.comment_count + 1 })
      .eq('id', postId);

    return res.status(201).json({
      success: true,
      comment: {
        ...comment,
        userVote: null
      }
    });

  } catch (error) {
    console.error('Create comment error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}