# Anonymous Discussion Platform - SPEC.md

## Project Overview

**Project Name**: SecureAnon - Private Community Discussion Platform
**Project Type**: Single-page web application with serverless backend
**Core Functionality**: Anonymous text-based discussion platform with voting, nested comments, and admin moderation
**Target Users**: Small private communities requiring controlled, secure discussions

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React)                         │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────────────┐   │
│  │  Login  │  │   Feed  │  │  Post   │  │ Comments Panel  │   │
│  │  Page   │  │  View   │  │  View   │  │                 │   │
│  └─────────┘  └─────────┘  └─────────┘  └─────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    VERCEL SERVERLESS FUNCTIONS                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────────┐  │
│  │ /api/    │  │ /api/    │  │ /api/    │  │ /api/admin/*   │  │
│  │ auth     │  │ posts    │  │ comments │  │                │  │
│  └──────────┘  └──────────┘  └──────────┘  └────────────────┘  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────────┐  │
│  │ /api/    │  │ /api/    │  │ /api/    │  │ /api/votes     │  │
│  │ rate     │  │ session  │  │ sanitize │  │                │  │
│  └──────────┘  └──────────┘  └──────────┘  └────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         SUPABASE DATABASE                        │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────────────┐    │
│  │ posts   │  │comments │  │ votes   │  │ sessions        │    │
│  └─────────┘  └─────────┘  └─────────┘  └─────────────────┘    │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────────────┐    │
│  │ rate_   │  │ ip_     │  │ admin_  │  │ blocked_        │    │
│  │ limits  │  │ blocks  │  │ logs    │  │ sessions        │    │
│  └─────────┘  └─────────┘  └─────────┘  └─────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

---

## Technical Stack

### Frontend
- **Framework**: React 18 with Vite
- **Styling**: CSS Modules (no external UI libraries)
- **State Management**: React Context + Hooks
- **HTTP Client**: Native fetch API with custom wrapper

### Backend
- **Runtime**: Node.js 18+ (Vercel Serverless Functions)
- **API**: RESTful endpoints
- **Security**: Helmet.js, express-rate-limit patterns adapted for serverless
- **Validation**: Custom input sanitization middleware

### Database
- **Provider**: Supabase (PostgreSQL)
- **Tables**: posts, comments, votes, sessions, rate_limits, blocked_ips, admin_logs

---

## Database Schema

### posts
```sql
CREATE TABLE posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  author_session VARCHAR(64) NOT NULL,
  author_ip VARCHAR(45) NOT NULL,
  upvotes INTEGER DEFAULT 0,
  downvotes INTEGER DEFAULT 0,
  comment_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN DEFAULT FALSE
);
```

### comments
```sql
CREATE TABLE comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES comments(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  author_session VARCHAR(64) NOT NULL,
  author_ip VARCHAR(45) NOT NULL,
  upvotes INTEGER DEFAULT 0,
  downvotes INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN DEFAULT FALSE
);
```

### votes
```sql
CREATE TABLE votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('post', 'comment')),
  target_id UUID NOT NULL,
  session_id VARCHAR(64) NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  vote_type VARCHAR(10) NOT NULL CHECK (vote_type IN ('up', 'down')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(target_type, target_id, session_id)
);
```

### sessions
```sql
CREATE TABLE sessions (
  id VARCHAR(64) PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ip_address VARCHAR(45) NOT NULL,
  user_agent TEXT,
  is_blocked BOOLEAN DEFAULT FALSE
);
```

### rate_limits
```sql
CREATE TABLE rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id VARCHAR(64),
  ip_address VARCHAR(45) NOT NULL,
  action VARCHAR(50) NOT NULL,
  count INTEGER DEFAULT 1,
  window_start TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(session_id, action)
);
```

### blocked_ips
```sql
CREATE TABLE blocked_ips (
  ip_address VARCHAR(45) PRIMARY KEY,
  reason TEXT,
  blocked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  blocked_by VARCHAR(64)
);
```

### blocked_sessions
```sql
CREATE TABLE blocked_sessions (
  session_id VARCHAR(64) PRIMARY KEY,
  reason TEXT,
  blocked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  blocked_by VARCHAR(64)
);
```

### admin_logs
```sql
CREATE TABLE admin_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_session VARCHAR(64) NOT NULL,
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(50),
  target_id UUID,
  details JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

---

## API Endpoints

### Authentication
- `POST /api/auth/login` - Authenticate with access key, returns session token
- `POST /api/auth/verify` - Verify current session is valid
- `POST /api/auth/logout` - Invalidate session

### Posts
- `GET /api/posts` - List all posts (paginated)
- `GET /api/posts/:id` - Get single post with comments
- `POST /api/posts` - Create new post
- `DELETE /api/posts/:id` - Delete own post (or admin)

### Comments
- `GET /api/posts/:id/comments` - Get comments for a post
- `POST /api/posts/:id/comments` - Add comment to post
- `POST /api/comments/:id/reply` - Reply to comment
- `DELETE /api/comments/:id` - Delete own comment (or admin)

### Votes
- `POST /api/votes` - Cast vote (requires target_type, target_id, vote_type)

### Admin (Protected)
- `POST /api/admin/login` - Admin authentication
- `GET /api/admin/posts` - List all posts (including deleted)
- `GET /api/admin/comments` - List all comments (including deleted)
- `DELETE /api/admin/posts/:id` - Force delete post
- `DELETE /api/admin/comments/:id` - Force delete comment
- `POST /api/admin/block/session` - Block session
- `POST /api/admin/block/ip` - Block IP address
- `GET /api/admin/blocks` - List blocked sessions/IPs
- `DELETE /api/admin/unblock/session/:id` - Unblock session
- `DELETE /api/admin/unblock/ip/:ip` - Unblock IP

---

## Security Implementation

### Input Sanitization
- All text inputs sanitized using DOMPurify-style rules
- HTML entities escaped (no HTML allowed)
- Length limits enforced server-side:
  - Post title: 200 characters
  - Post body: 10,000 characters
  - Comment body: 5,000 characters

### Session Security
- Sessions stored in HTTP-only cookies
- Session tokens are cryptographically random (32 bytes, hex encoded)
- Session bound to IP address and user agent
- Session expires after 24 hours of inactivity
- All sensitive operations require valid session

### Rate Limiting
- **Post creation**: 5 per hour per session
- **Comment creation**: 20 per hour per session
- **Voting**: 50 per hour per session
- **Login attempts**: 5 per 15 minutes per IP
- **General API**: 100 per minute per IP

### Admin Security
- Admin credentials stored in environment variables
- Admin sessions have separate authentication
- Admin routes use different prefix (`/api/admin/*`)
- All admin actions logged with timestamp and IP
- Admin sessions expire after 1 hour

### IP Blocking
- Blocked IPs cannot access any API endpoint
- Blocking check happens at middleware level
- Both session and IP can be blocked independently

---

## Access Control

### Room Access
- Shared access key required for initial login
- Access key stored in environment variable
- No registration or account creation
- Session assigned on successful authentication

### Session Management
- Maximum 50 concurrent sessions
- Sessions stored in database with timestamp
- Expired sessions cleaned up on cleanup job
- User sees "room full" if limit reached

---

## UI Components

### Login Page
- Single input field for access key
- Submit button
- Error message display
- Clean, minimal design

### Feed Page
- List of posts sorted by creation date (newest first)
- Each post shows:
  - Title
  - Body preview (truncated)
  - Vote controls (+/- buttons with count)
  - Comment count
  - Timestamp
- "Create Post" button
- Pagination (20 posts per page)

### Post View Page
- Full post display
- Vote controls
- Nested comment thread
- Reply button on each comment
- Back to feed link

### Create Post Modal
- Title input
- Body textarea
- Submit button
- Cancel button

### Admin Panel (separate route)
- Login form
- Post management table
- Comment management table
- Block management
- All operations require admin authentication

---

## File Structure

```
/
├── api/
│   ├── auth/
│   │   ├── login.js
│   │   ├── verify.js
│   │   └── logout.js
│   ├── posts/
│   │   ├── index.js
│   │   └── [id].js
│   ├── comments/
│   │   └── [id].js
│   ├── votes/
│   │   └── index.js
│   └── admin/
│       ├── login.js
│       ├── posts.js
│       ├── comments.js
│       ├── block.js
│       └── unblock.js
├── src/
│   ├── components/
│   │   ├── Header/
│   │   │   ├── Header.jsx
│   │   │   └── Header.css
│   │   ├── PostCard/
│   │   │   ├── PostCard.jsx
│   │   │   └── PostCard.css
│   │   ├── PostForm/
│   │   │   ├── PostForm.jsx
│   │   │   └── PostForm.css
│   │   ├── Comment/
│   │   │   ├── Comment.jsx
│   │   │   └── Comment.css
│   │   ├── VoteControl/
│   │   │   ├── VoteControl.jsx
│   │   │   └── VoteControl.css
│   │   └── Admin/
│   │       ├── AdminPanel.jsx
│   │       └── AdminPanel.css
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Feed.jsx
│   │   ├── Post.jsx
│   │   └── Admin.jsx
│   ├── context/
│   │   └── AuthContext.jsx
│   ├── utils/
│   │   ├── api.js
│   │   └── sanitize.js
│   ├── App.jsx
│   ├── App.css
│   └── main.jsx
├── public/
│   └── index.html
├── package.json
├── vite.config.js
├── .env.example
└── README.md
```

---

## Environment Variables

```env
# Access Configuration
ACCESS_KEY=your-secure-access-key-here

# Admin Configuration
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your-secure-admin-password-here

# Supabase Configuration
SUPABASE_URL=your-supabase-url
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_KEY=your-supabase-service-key

# Security
SESSION_SECRET=your-session-secret-min-32-chars
```

---

## Error Handling

### HTTP Status Codes
- 200: Success
- 201: Created
- 400: Bad Request (validation error)
- 401: Unauthorized (no valid session)
- 403: Forbidden (blocked or no permission)
- 404: Not Found
- 429: Too Many Requests (rate limited)
- 500: Internal Server Error

### Error Response Format
```json
{
  "error": true,
  "code": "ERROR_CODE",
  "message": "Human readable message"
}
```

---

## Deployment Steps

1. Create Supabase project and run schema SQL
2. Create Vercel project
3. Set environment variables in Vercel dashboard
4. Deploy from GitHub
5. Verify deployment with test requests

---

## Testing Checklist

- [ ] Login with valid access key
- [ ] Reject login with invalid access key
- [ ] Create post with valid content
- [ ] Reject post with content exceeding limits
- [ ] Upvote/downvote functionality
- [ ] Prevent duplicate voting
- [ ] Create nested comments
- [ ] Rate limit enforcement
- [ ] Admin login with valid credentials
- [ ] Reject admin login with invalid credentials
- [ ] Block session/IP functionality
- [ ] Blocked session cannot access platform
- [ ] Blocked IP cannot access platform
