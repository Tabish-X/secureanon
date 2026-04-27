import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { formatDate, truncate, sanitize } from '../utils/helpers';
import PostForm from '../components/PostForm/PostForm';
import './Feed.css';

export default function Feed() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [showPostForm, setShowPostForm] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadPosts();
  }, [page]);

  async function loadPosts() {
    try {
      setLoading(true);
      const data = await api.posts.list(page);
      if (page === 1) {
        setPosts(data.posts || []);
      } else {
        setPosts(prev => [...prev, ...(data.posts || [])]);
      }
      setHasMore(data.hasMore || false);
    } catch (error) {
      console.error('Failed to load posts:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleVote(postId, voteType) {
    try {
      await api.votes.cast('post', postId, voteType);
      setPosts(prev => prev.map(post => {
        if (post.id === postId) {
          const currentVote = post.userVote;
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
            ...post,
            upvotes: post.upvotes + delta,
            userVote: newUserVote
          };
        }
        return post;
      }));
    } catch (error) {
      console.error('Vote failed:', error);
    }
  }

  async function handlePostCreated(post) {
    setPosts(prev => [post, ...prev]);
    setShowPostForm(false);
  }

  function handlePostClick(postId) {
    navigate(`/post/${postId}`);
  }

  return (
    <div className="feed-page">
      <header className="feed-header">
        <h1>Discussion Feed</h1>
        <button
          className="btn btn-primary"
          onClick={() => setShowPostForm(true)}
        >
          New Post
        </button>
      </header>

      {showPostForm && (
        <PostForm
          onSubmit={handlePostCreated}
          onCancel={() => setShowPostForm(false)}
        />
      )}

      <div className="posts-list">
        {posts.map(post => (
          <article key={post.id} className="post-card">
            <div className="post-votes">
              <button
                className={`vote-btn up ${post.userVote === 'up' ? 'active' : ''}`}
                onClick={() => handleVote(post.id, 'up')}
                aria-label="Upvote"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                  <path d="M6 2L11 8H1L6 2Z"/>
                </svg>
              </button>
              <span className="vote-count">{post.upvotes - post.downvotes}</span>
              <button
                className={`vote-btn down ${post.userVote === 'down' ? 'active' : ''}`}
                onClick={() => handleVote(post.id, 'down')}
                aria-label="Downvote"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                  <path d="M6 10L1 4H11L6 10Z"/>
                </svg>
              </button>
            </div>

            <div className="post-content" onClick={() => handlePostClick(post.id)}>
              <h2 className="post-title">{sanitize(post.title)}</h2>
              <p className="post-body">{sanitize(truncate(post.body, 300))}</p>
              <div className="post-meta">
                <span>{post.comment_count} comments</span>
                <span>{formatDate(post.created_at)}</span>
              </div>
            </div>
          </article>
        ))}

        {loading && (
          <div className="loading">
            <div className="spinner"></div>
            Loading posts...
          </div>
        )}

        {!loading && posts.length === 0 && (
          <div className="empty-state">
            <p>No posts yet. Be the first to start a discussion.</p>
          </div>
        )}

        {hasMore && !loading && (
          <button
            className="btn btn-secondary load-more"
            onClick={() => setPage(p => p + 1)}
          >
            Load More
          </button>
        )}
      </div>
    </div>
  );
}