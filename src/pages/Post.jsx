import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { formatDate, sanitize } from '../utils/helpers';
import Comment from '../components/Comment/Comment';
import './Post.css';

export default function Post() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadPost();
  }, [id]);

  async function loadPost() {
    try {
      setLoading(true);
      const [postData, commentsData] = await Promise.all([
        api.posts.get(id),
        api.comments.list(id)
      ]);
      setPost(postData.post);
      setComments(commentsData.comments || []);
    } catch (error) {
      console.error('Failed to load post:', error);
      navigate('/');
    } finally {
      setLoading(false);
    }
  }

  async function handleVote(voteType) {
    try {
      await api.votes.cast('post', post.id, voteType);
      setPost(prev => {
        const currentVote = prev.userVote;
        let delta = 0;
        let newUserVote = voteType;

        if (currentVote === voteType) {
          newUserVote = null;
          delta = voteType === 'up' ? -1 : 1;
        } else if (currentVote) {
          delta = voteType === 'up' ? 2 : -2;
        } else {
          delta = voteType === 'up' ? 1 : -1;
        }

        return {
          ...prev,
          upvotes: prev.upvotes + delta,
          userVote: newUserVote
        };
      });
    } catch (error) {
      console.error('Vote failed:', error);
    }
  }

  async function handleSubmitComment(e) {
    e.preventDefault();
    if (!newComment.trim()) return;

    setSubmitting(true);
    try {
      const comment = await api.comments.create(post.id, newComment.trim());
      setComments(prev => [...prev, comment]);
      setNewComment('');
    } catch (error) {
      console.error('Failed to post comment:', error);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReply(parentId, body) {
    try {
      const reply = await api.comments.create(post.id, body, parentId);
      setComments(prev => [...prev, reply]);
    } catch (error) {
      console.error('Failed to post reply:', error);
      throw error;
    }
  }

  async function handleDeleteComment(commentId) {
    try {
      await api.comments.delete(commentId);
      setComments(prev => prev.filter(c => c.id !== commentId));
    } catch (error) {
      console.error('Failed to delete comment:', error);
    }
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        Loading...
      </div>
    );
  }

  if (!post) {
    return <div className="container">Post not found</div>;
  }

  const topLevelComments = comments.filter(c => !c.parent_id);

  return (
    <div className="post-page">
      <Link to="/" className="back-link">Back to Feed</Link>

      <article className="post-detail">
        <div className="post-votes">
          <button
            className={`vote-btn up ${post.userVote === 'up' ? 'active' : ''}`}
            onClick={() => handleVote('up')}
            aria-label="Upvote"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <path d="M6 2L11 8H1L6 2Z"/>
            </svg>
          </button>
          <span className="vote-count">{post.upvotes - post.downvotes}</span>
          <button
            className={`vote-btn down ${post.userVote === 'down' ? 'active' : ''}`}
            onClick={() => handleVote('down')}
            aria-label="Downvote"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <path d="M6 10L1 4H11L6 10Z"/>
            </svg>
          </button>
        </div>

        <div className="post-content">
          <h1 className="post-title">{sanitize(post.title)}</h1>
          <p className="post-body">{sanitize(post.body)}</p>
          <div className="post-meta">
            <span>{comments.length} comments</span>
            <span>{formatDate(post.created_at)}</span>
          </div>
        </div>
      </article>

      <section className="comments-section">
        <h2>Comments</h2>

        <form onSubmit={handleSubmitComment} className="comment-form">
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Write a comment..."
            maxLength={5000}
            disabled={submitting}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || !newComment.trim()}
          >
            {submitting ? 'Posting...' : 'Post Comment'}
          </button>
        </form>

        <div className="comments-list">
          {topLevelComments.map(comment => (
            <Comment
              key={comment.id}
              comment={comment}
              allComments={comments}
              onReply={handleReply}
              onDelete={handleDeleteComment}
            />
          ))}

          {!loading && comments.length === 0 && (
            <p className="no-comments">No comments yet. Be the first to comment.</p>
          )}
        </div>
      </section>
    </div>
  );
}