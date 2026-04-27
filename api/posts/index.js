export default async function handler(req, res) {
  if (req.method === 'GET') {
    return handleGetPosts(req, res);
  }

  if (req.method === 'POST') {
    return handleCreatePost(req, res);
  }

  return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
}

async function handleGetPosts(req, res) {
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

    const page = parseInt(req.query.page) || 1;
    const limit = 20;
    const offset = (page - 1) * limit;

    const { queryBuilder } = await import('../_lib/database.js');
    const qb = await queryBuilder('posts');

    const { data: posts, error } = await qb
      .select('*')
      .eq('is_deleted', false)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    const { data: votes } = await queryBuilder('votes')
      .select('*')
      .eq('session_id', req.session.id);

    const votesMap = new Map();
    votes?.forEach(v => {
      votesMap.set(`${v.target_type}:${v.target_id}`, v.vote_type);
    });

    const postsWithVotes = posts?.map(post => ({
      ...post,
      userVote: votesMap.get(`post:${post.id}`) || null
    })) || [];

    const { count } = await qb
      .select('*', { count: 'exact', head: true })
      .eq('is_deleted', false);

    return res.status(200).json({
      posts: postsWithVotes,
      hasMore: offset + limit < count,
      total: count
    });

  } catch (error) {
    console.error('Get posts error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}

async function handleCreatePost(req, res) {
  try {
    const { sessionMiddleware, blockMiddleware } = await import('../_lib/middleware.js');
    const { rateLimitMiddleware } = await import('../_lib/rateLimit.js');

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

    const rateLimit = await import('../_lib/rateLimit.js');
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
              req.headers['x-real-ip'] ||
              req.socket?.remoteAddress;

    const rateResult = await rateLimit.checkRateLimit(req.session.id, ip, 'post_create');
    if (!rateResult.allowed) {
      return res.status(429).json({
        error: true,
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Rate limit exceeded. Try again in ${rateResult.reset} seconds.`
      });
    }

    const { title, body } = req.body || {};

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ error: true, code: 'INVALID_TITLE', message: 'Title is required' });
    }

    if (!body || typeof body !== 'string' || body.trim().length === 0) {
      return res.status(400).json({ error: true, code: 'INVALID_BODY', message: 'Body is required' });
    }

    const sanitizedTitle = title.trim().slice(0, 200);
    const sanitizedBody = body.trim().slice(0, 10000);

    if (sanitizedTitle.length === 0) {
      return res.status(400).json({ error: true, code: 'TITLE_TOO_SHORT', message: 'Title is required' });
    }

    if (sanitizedBody.length === 0) {
      return res.status(400).json({ error: true, code: 'BODY_TOO_SHORT', message: 'Body is required' });
    }

    const { queryBuilder, getClientIp } = await import('../_lib/database.js');
    const qb = await queryBuilder('posts');

    const ip = getClientIp(req);

    const { data: post, error } = await qb.insert({
      title: sanitizedTitle,
      body: sanitizedBody,
      author_session: req.session.id,
      author_ip: ip,
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      is_deleted: false
    }).select().single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      post: {
        ...post,
        userVote: null
      }
    });

  } catch (error) {
    console.error('Create post error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}