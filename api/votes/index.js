export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: true, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
  }

  return handleCastVote(req, res);
}

async function handleCastVote(req, res) {
  try {
    const { sessionMiddleware, blockMiddleware } = await import('../_lib/middleware.js');
    const { checkRateLimit } = await import('../_lib/rateLimit.js');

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

    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
               req.headers['x-real-ip'] ||
               req.socket?.remoteAddress;

    const rateResult = await checkRateLimit(req.session.id, ip, 'vote');
    if (!rateResult.allowed) {
      return res.status(429).json({
        error: true,
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Rate limit exceeded. Try again in ${rateResult.reset} seconds.`
      });
    }

    const { targetType, targetId, voteType } = req.body || {};

    if (!targetType || !['post', 'comment'].includes(targetType)) {
      return res.status(400).json({ error: true, code: 'INVALID_TARGET_TYPE', message: 'Invalid target type' });
    }

    if (!targetId || typeof targetId !== 'string' || targetId.length !== 36) {
      return res.status(400).json({ error: true, code: 'INVALID_TARGET_ID', message: 'Invalid target ID' });
    }

    if (!voteType || !['up', 'down'].includes(voteType)) {
      return res.status(400).json({ error: true, code: 'INVALID_VOTE_TYPE', message: 'Invalid vote type' });
    }

    const { queryBuilder } = await import('../_lib/database.js');

    if (targetType === 'post') {
      const { data: post } = await queryBuilder('posts')
        .select('*')
        .eq('id', targetId)
        .eq('is_deleted', false)
        .single();

      if (!post) {
        return res.status(404).json({ error: true, code: 'NOT_FOUND', message: 'Post not found' });
      }
    } else {
      const { data: comment } = await queryBuilder('comments')
        .select('*')
        .eq('id', targetId)
        .eq('is_deleted', false)
        .single();

      if (!comment) {
        return res.status(404).json({ error: true, code: 'NOT_FOUND', message: 'Comment not found' });
      }
    }

    const votesQb = await queryBuilder('votes');
    const { data: existingVote } = await votesQb
      .select('*')
      .eq('target_type', targetType)
      .eq('target_id', targetId)
      .eq('session_id', req.session.id)
      .single();

    if (existingVote) {
      if (existingVote.vote_type === voteType) {
        await votesQb.delete().eq('id', existingVote.id);

        const table = targetType === 'post' ? 'posts' : 'comments';
        const { data: target } = await queryBuilder(table).select('*').eq('id', targetId).single();

        return res.status(200).json({
          success: true,
          message: 'Vote removed',
          upvotes: target?.upvotes || 0,
          downvotes: target?.downvotes || 0
        });
      } else {
        await votesQb
          .update({ vote_type: voteType })
          .eq('id', existingVote.id);

        const table = targetType === 'post' ? 'posts' : 'comments';
        const { data: target } = await queryBuilder(table).select('*').eq('id', targetId).single();

        const oldVote = existingVote.vote_type;
        const oldUp = oldVote === 'up' ? -1 : 0;
        const oldDown = oldVote === 'down' ? -1 : 0;
        const newUp = voteType === 'up' ? 1 : 0;
        const newDown = voteType === 'down' ? 1 : 0;

        await queryBuilder(table)
          .update({
            upvotes: (target?.upvotes || 0) + oldUp + newUp,
            downvotes: (target?.downvotes || 0) + oldDown + newDown
          })
          .eq('id', targetId);

        return res.status(200).json({
          success: true,
          message: 'Vote changed'
        });
      }
    } else {
      await votesQb.insert({
        target_type: targetType,
        target_id: targetId,
        session_id: req.session.id,
        ip_address: ip,
        vote_type: voteType
      });

      const table = targetType === 'post' ? 'posts' : 'comments';
      const { data: currentTarget } = await queryBuilder(table).select('*').eq('id', targetId).single();

      if (currentTarget) {
        const newUpvotes = voteType === 'up' ? currentTarget.upvotes + 1 : currentTarget.upvotes;
        const newDownvotes = voteType === 'down' ? currentTarget.downvotes + 1 : currentTarget.downvotes;

        await queryBuilder(table)
          .update({ upvotes: newUpvotes, downvotes: newDownvotes })
          .eq('id', targetId);

        return res.status(201).json({
          success: true,
          message: 'Vote recorded',
          upvotes: newUpvotes,
          downvotes: newDownvotes
        });
      }

      return res.status(201).json({
        success: true,
        message: 'Vote recorded'
      });
    }

  } catch (error) {
    console.error('Vote error:', error);
    return res.status(500).json({ error: true, code: 'SERVER_ERROR', message: 'Internal server error' });
  }
}