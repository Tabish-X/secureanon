# SecureAnon - Anonymous Discussion Platform

A secure, production-ready web application that functions as a single-community, anonymous discussion platform designed for controlled "room" environments.

## Features

- **Anonymous Discussion**: No user registration required
- **Session-Based Identity**: Temporary anonymous session that persists via secure cookies
- **Text-Based Posts**: Create posts with title and body
- **Voting System**: Upvote/downvote posts and comments
- **Nested Comments**: Threaded comment discussions with replies
- **Admin Panel**: Manage content and block abusive users/sessions
- **Access Control**: Shared access key restricts entry to authorized members
- **Rate Limiting**: Protection against spam and abuse
- **XSS Protection**: All user inputs sanitized and escaped

## Tech Stack

- **Frontend**: React 18 + Vite
- **Backend**: Vercel Serverless Functions (Node.js)
- **Database**: Supabase (PostgreSQL)
- **Deployment**: Vercel

## Security Features

- All sensitive logic handled server-side
- No client-side validation for critical operations
- Secure HTTP-only cookies for session management
- Server-side authentication for admin panel
- Input sanitization to prevent XSS attacks
- Rate limiting on all actions
- IP and session blocking capabilities

## Project Structure

```
├── api/                    # Vercel Serverless Functions
│   ├── _lib/              # Shared libraries
│   │   ├── auth.js        # Authentication utilities
│   │   ├── database.js   # Database client
│   │   ├── middleware.js # Middleware functions
│   │   └── rateLimit.js  # Rate limiting
│   ├── auth/              # Authentication endpoints
│   ├── posts/             # Posts CRUD
│   ├── comments/          # Comments endpoints
│   ├── votes/             # Voting endpoint
│   └── admin/             # Admin endpoints
├── src/                   # React frontend
│   ├── components/        # UI components
│   ├── pages/             # Page components
│   ├── context/           # React context
│   └── utils/             # Utility functions
├── supabase/             # Database schema
├── package.json
└── vite.config.js
```

## Setup Instructions

### 1. Database Setup

1. Create a Supabase project at https://supabase.com
2. Go to the SQL Editor
3. Run the schema from `supabase/schema.sql`

### 2. Environment Variables

Create a `.env` file or set environment variables in Vercel:

```env
ACCESS_KEY=your-secure-access-key-here
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your-secure-admin-password-here
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_KEY=your-service-key-here
```

### 3. Deployment

1. Push to GitHub
2. Connect to Vercel
3. Configure environment variables
4. Deploy

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login with access key
- `GET /api/auth/verify` - Verify session
- `POST /api/auth/logout` - Logout

### Posts
- `GET /api/posts` - List posts (paginated)
- `POST /api/posts` - Create post
- `GET /api/posts/:id` - Get single post
- `DELETE /api/posts/:id` - Delete post

### Comments
- `GET /api/posts/:postId/comments` - Get comments
- `POST /api/posts/:postId/comments` - Create comment
- `DELETE /api/comments/:id` - Delete comment

### Voting
- `POST /api/votes` - Cast vote

### Admin
- `POST /api/admin/login` - Admin login
- `GET /api/admin/posts` - List all posts
- `GET /api/admin/comments` - List all comments
- `DELETE /api/admin/posts/:id` - Force delete post
- `DELETE /api/admin/comments/:id` - Force delete comment
- `POST /api/admin/block/session` - Block session
- `POST /api/admin/block/ip` - Block IP
- `GET /api/admin/blocks` - List blocks
- `DELETE /api/admin/unblock/session/:id` - Unblock session
- `DELETE /api/admin/unblock/ip/:ip` - Unblock IP

## Rate Limits

- Post creation: 5 per hour per session
- Comment creation: 20 per hour per session
- Voting: 50 per hour per session
- Login attempts: 5 per 15 minutes per IP
- General API: 100 per minute per IP

## Security Best Practices

1. Keep `ADMIN_PASSWORD` and `ACCESS_KEY` secure
2. Use strong, randomly generated keys
3. Monitor admin logs for suspicious activity
4. Regularly review blocked IPs/sessions

## License

MIT