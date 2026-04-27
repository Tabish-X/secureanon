import crypto from 'crypto';

const ACCESS_KEY = process.env.ACCESS_KEY;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const MAX_SESSIONS = 50;

function signSession(sessionId) {
  const timestamp = Date.now();
  const data = `${sessionId}:${timestamp}:${SESSION_SECRET}`;
  const signature = crypto.createHash('sha256').update(data).digest('hex');
  return `${sessionId}.${timestamp}.${signature}`;
}

function verifySessionSignature(cookie) {
  try {
    const [sessionId, timestamp, signature] = cookie.split('.');
    const data = `${sessionId}:${timestamp}:${SESSION_SECRET}`;
    const expectedSignature = crypto.createHash('sha256').update(data).digest('hex');

    if (signature === expectedSignature) {
      const age = Date.now() - parseInt(timestamp);
      if (age < 86400000) {
        return sessionId;
      }
    }
  } catch (e) {
    return null;
  }
  return null;
}

export function generateSessionCookie(sessionId) {
  const signed = signSession(sessionId);
  return `session=${signed}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`;
}

export function generateAdminCookie(sessionId) {
  const signed = signSession(sessionId);
  return `admin_session=${signed}; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600`;
}

export function parseSessionCookie(cookieHeader) {
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(';').reduce((acc, c) => {
    const [key, value] = c.trim().split('=');
    acc[key] = value;
    return acc;
  }, {});

  const sessionCookie = cookies['session'];
  if (sessionCookie) {
    return verifySessionSignature(sessionCookie);
  }

  return null;
}

export function validateAccessKey(key) {
  if (!key || !ACCESS_KEY) return false;
  return key === ACCESS_KEY;
}

export function validateAdminCredentials(username, password) {
  const adminUsername = process.env.ADMIN_USERNAME;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!username || !password || !adminUsername || !adminPassword) {
    return false;
  }

  return username === adminUsername && password === adminPassword;
}

export async function checkSessionLimit() {
  const { queryBuilder } = await import('./database.js');
  const qb = await queryBuilder('sessions');

  const { count } = await qb
    .select('*', { count: 'exact', head: true })
    .eq('is_blocked', false);

  return count < MAX_SESSIONS;
}

export { MAX_SESSIONS };