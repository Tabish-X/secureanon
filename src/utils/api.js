const API_BASE = '/api';

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;

  const config = {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  };

  if (options.body && typeof options.body === 'object') {
    config.body = JSON.stringify(options.body);
  }

  try {
    const response = await fetch(url, config);
    const data = await response.json();

    if (!response.ok) {
      throw new ApiError(data.message || 'Request failed', response.status);
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError('Network error', 0);
  }
}

export const api = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),

  post: (endpoint, body) => request(endpoint, { method: 'POST', body }),

  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),

  auth: {
    login: (accessKey) => api.post('/auth/login', { accessKey }),
    verify: () => api.get('/auth/verify'),
    logout: () => api.post('/auth/logout', {})
  },

  posts: {
    list: (page = 1) => api.get(`/posts?page=${page}`),
    get: (id) => api.get(`/posts/${id}`),
    create: (title, body) => api.post('/posts', { title, body }),
    delete: (id) => api.delete(`/posts/${id}`)
  },

  comments: {
    list: (postId) => api.get(`/posts/${postId}/comments`),
    create: (postId, body, parentId = null) =>
      api.post(`/posts/${postId}/comments`, { body, parentId }),
    delete: (id) => api.delete(`/comments/${id}`)
  },

  votes: {
    cast: (targetType, targetId, voteType) =>
      api.post('/votes', { targetType, targetId, voteType })
  },

  admin: {
    login: (username, password) => api.post('/admin/login', { username, password }),
    getPosts: () => api.get('/admin/posts'),
    getComments: () => api.get('/admin/comments'),
    deletePost: (id) => api.delete(`/admin/posts/${id}`),
    deleteComment: (id) => api.delete(`/admin/comments/${id}`),
    blockSession: (sessionId, reason) =>
      api.post('/admin/block/session', { sessionId, reason }),
    blockIp: (ipAddress, reason) =>
      api.post('/admin/block/ip', { ipAddress, reason }),
    getBlocks: () => api.get('/admin/blocks'),
    unblockSession: (sessionId) =>
      api.delete(`/admin/unblock/session/${sessionId}`),
    unblockIp: (ipAddress) =>
      api.delete(`/admin/unblock/ip/${encodeURIComponent(ipAddress)}`)
  }
};

export { ApiError };