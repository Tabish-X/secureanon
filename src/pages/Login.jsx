import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './Login.css';

export default function Login() {
  const { login } = useAuth();
  const [accessKey, setAccessKey] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(accessKey);
      window.location.href = '/';
    } catch (err) {
      setError(err.message || 'Invalid access key');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-container">
        <h1 className="login-title">SecureAnon</h1>
        <p className="login-subtitle">Private Discussion Platform</p>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="accessKey">Access Key</label>
            <input
              type="password"
              id="accessKey"
              value={accessKey}
              onChange={(e) => setAccessKey(e.target.value)}
              placeholder="Enter access key"
              autoComplete="off"
              required
              disabled={loading}
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <button
            type="submit"
            className="btn btn-primary login-btn"
            disabled={loading || !accessKey.trim()}
          >
            {loading ? 'Verifying...' : 'Enter Room'}
          </button>
        </form>

        <p className="login-hint">
          This is a private room. Access is restricted to authorized members only.
        </p>
      </div>
    </div>
  );
}