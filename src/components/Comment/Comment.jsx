import React, { useState } from 'react';
import { formatDate, sanitize } from '../../utils/helpers';
import './Comment.css';

export default function Comment({ comment, allComments, onReply, onDelete }) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyBody, setReplyBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const childComments = allComments.filter(c => c.parent_id === comment.id);

  async function handleReplySubmit(e) {
    e.preventDefault();
    if (!replyBody.trim()) return;

    setSubmitting(true);
    try {
      await onReply(comment.id, replyBody.trim());
      setReplyBody('');
      setShowReplyForm(false);
    } catch (error) {
      console.error('Failed to post reply:', error);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="comment">
      <div className="comment-votes">
        <button
          className={`vote-btn up ${comment.userVote === 'up' ? 'active' : ''}`}
          onClick={() => {}}
          disabled
        >
          <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 2L11 8H1L6 2Z"/>
          </svg>
        </button>
        <span className="vote-count">{comment.upvotes - comment.downvotes}</span>
        <button
          className={`vote-btn down ${comment.userVote === 'down' ? 'active' : ''}`}
          onClick={() => {}}
          disabled
        >
          <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 10L1 4H11L6 10Z"/>
          </svg>
        </button>
      </div>

      <div className="comment-body">
        <div className="comment-header">
          <span className="comment-meta">
            {comment.author_session?.substring(0, 8)}...
          </span>
          <span className="comment-date">{formatDate(comment.created_at)}</span>
        </div>

        <p className="comment-text">{sanitize(comment.body)}</p>

        <div className="comment-actions">
          <button
            className="action-btn"
            onClick={() => setShowReplyForm(!showReplyForm)}
          >
            Reply
          </button>
        </div>

        {showReplyForm && (
          <form onSubmit={handleReplySubmit} className="reply-form">
            <textarea
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder="Write a reply..."
              maxLength={5000}
              disabled={submitting}
            />
            <div className="reply-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowReplyForm(false)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={submitting || !replyBody.trim()}
              >
                {submitting ? 'Posting...' : 'Reply'}
              </button>
            </div>
          </form>
        )}

        {childComments.length > 0 && (
          <div className="comment-children">
            {childComments.map(child => (
              <Comment
                key={child.id}
                comment={child}
                allComments={allComments}
                onReply={onReply}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}