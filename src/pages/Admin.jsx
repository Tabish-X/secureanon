import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { formatDate, sanitize } from '../utils/helpers';
import './Admin.css';

export default function Admin() {
  const navigate = useNavigate();
  const [showLogin, setShowLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);

  const [posts, setPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [blocks, setBlocks] = useState({ sessions: [], ips: [] });
  const [activeTab, setActiveTab] = useState('posts');

  const [blockTarget, setBlockTarget] = useState('');
  const [blockReason, setBlockReason] = useState('');

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');

    try {
      await api.admin.login(username, password);
      setShowLogin(false);
      loadData();
    } catch (error) {
      setLoginError(error.message || 'Invalid credentials');
    }
  }

  async function loadData() {
    try {
      const [postsData, commentsData, blocksData] = await Promise.all([
        api.admin.getPosts(),
        api.admin.getComments(),
        api.admin.getBlocks()
      ]);
      setPosts(postsData.posts || []);
      setComments(commentsData.comments || []);
      setBlocks(blocksData);
    } catch (error) {
      console.error('Failed to load admin data:', error);
    }
  }

  async function handleDeletePost(postId) {
    if (!confirm('Are you sure you want to delete this post?')) return;

    try {
      await api.admin.deletePost(postId);
      setPosts(prev => prev.filter(p => p.id !== postId));
    } catch (error) {
      console.error('Failed to delete post:', error);
      alert('Failed to delete post');
    }
  }

  async function handleDeleteComment(commentId) {
    if (!confirm('Are you sure you want to delete this comment?')) return;

    try {
      await api.admin.deleteComment(commentId);
      setComments(prev => prev.filter(c => c.id !== commentId));
    } catch (error) {
      console.error('Failed to delete comment:', error);
      alert('Failed to delete comment');
    }
  }

  async function handleBlockSession(e) {
    e.preventDefault();
    if (!blockTarget.trim()) return;

    try {
      await api.admin.blockSession(blockTarget.trim(), blockReason || 'No reason provided');
      setBlockTarget('');
      setBlockReason('');
      loadData();
    } catch (error) {
      console.error('Failed to block session:', error);
      alert('Failed to block session');
    }
  }

  async function handleBlockIp(e) {
    e.preventDefault();
    if (!blockTarget.trim()) return;

    try {
      await api.admin.blockIp(blockTarget.trim(), blockReason || 'No reason provided');
      setBlockTarget('');
      setBlockReason('');
      loadData();
    } catch (error) {
      console.error('Failed to block IP:', error);
      alert('Failed to block IP');
    }
  }

  async function handleUnblockSession(sessionId) {
    if (!confirm('Unblock this session?')) return;

    try {
      await api.admin.unblockSession(sessionId);
      loadData();
    } catch (error) {
      console.error('Failed to unblock session:', error);
    }
  }

  async function handleUnblockIp(ipAddress) {
    if (!confirm('Unblock this IP?')) return;

    try {
      await api.admin.unblockIp(ipAddress);
      loadData();
    } catch (error) {
      console.error('Failed to unblock IP:', error);
    }
  }

  if (showLogin) {
    return (
      <div className="admin-page">
        <div className="admin-login">
          <h1>Admin Login</h1>
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {loginError && <div className="error-message">{loginError}</div>}
            <button type="submit" className="btn btn-primary">Login</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <h1>Admin Panel</h1>
        <Link to="/" className="back-link">Back to Feed</Link>
      </header>

      <nav className="admin-tabs">
        <button
          className={`tab ${activeTab === 'posts' ? 'active' : ''}`}
          onClick={() => setActiveTab('posts')}
        >
          Posts
        </button>
        <button
          className={`tab ${activeTab === 'comments' ? 'active' : ''}`}
          onClick={() => setActiveTab('comments')}
        >
          Comments
        </button>
        <button
          className={`tab ${activeTab === 'blocks' ? 'active' : ''}`}
          onClick={() => setActiveTab('blocks')}
        >
          Blocks
        </button>
      </nav>

      <div className="admin-content">
        {activeTab === 'posts' && (
          <div className="admin-section">
            <h2>All Posts</h2>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Author</th>
                  <th>Votes</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {posts.map(post => (
                  <tr key={post.id}>
                    <td>{sanitize(post.title.substring(0, 50))}</td>
                    <td className="text-muted">{post.author_session?.substring(0, 8)}...</td>
                    <td>{post.upvotes - post.downvotes}</td>
                    <td>{formatDate(post.created_at)}</td>
                    <td>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeletePost(post.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {posts.length === 0 && (
                  <tr>
                    <td colSpan="5" className="text-muted">No posts found</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'comments' && (
          <div className="admin-section">
            <h2>All Comments</h2>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Body</th>
                  <th>Author</th>
                  <th>Post ID</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {comments.map(comment => (
                  <tr key={comment.id}>
                    <td>{sanitize(comment.body.substring(0, 50))}...</td>
                    <td className="text-muted">{comment.author_session?.substring(0, 8)}...</td>
                    <td>{comment.post_id?.substring(0, 8)}...</td>
                    <td>{formatDate(comment.created_at)}</td>
                    <td>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteComment(comment.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {comments.length === 0 && (
                  <tr>
                    <td colSpan="5" className="text-muted">No comments found</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'blocks' && (
          <div className="admin-section">
            <h2>Block Management</h2>

            <form className="block-form" onSubmit={handleBlockSession}>
              <h3>Block Session</h3>
              <div className="form-row">
                <input
                  type="text"
                  placeholder="Session ID"
                  value={blockTarget}
                  onChange={(e) => setBlockTarget(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Reason (optional)"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                />
                <button type="submit" className="btn btn-danger">Block Session</button>
              </div>
            </form>

            <form className="block-form" onSubmit={handleBlockIp}>
              <h3>Block IP Address</h3>
              <div className="form-row">
                <input
                  type="text"
                  placeholder="IP Address"
                  value={blockTarget}
                  onChange={(e) => setBlockTarget(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Reason (optional)"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                />
                <button type="submit" className="btn btn-danger">Block IP</button>
              </div>
            </form>

            <div className="block-list">
              <h3>Blocked Sessions</h3>
              <ul>
                {blocks.sessions.map(session => (
                  <li key={session.session_id}>
                    <span className="block-id">{session.session_id}</span>
                    <span className="block-reason">{session.reason}</span>
                    <span className="block-date">{formatDate(session.blocked_at)}</span>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleUnblockSession(session.session_id)}
                    >
                      Unblock
                    </button>
                  </li>
                ))}
                {blocks.sessions.length === 0 && (
                  <li className="text-muted">No blocked sessions</li>
                )}
              </ul>

              <h3>Blocked IP Addresses</h3>
              <ul>
                {blocks.ips.map(ip => (
                  <li key={ip.ip_address}>
                    <span className="block-id">{ip.ip_address}</span>
                    <span className="block-reason">{ip.reason}</span>
                    <span className="block-date">{formatDate(ip.blocked_at)}</span>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleUnblockIp(ip.ip_address)}
                    >
                      Unblock
                    </button>
                  </li>
                ))}
                {blocks.ips.length === 0 && (
                  <li className="text-muted">No blocked IPs</li>
                )}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}