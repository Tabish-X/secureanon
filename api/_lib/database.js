import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn('Supabase credentials not configured');
}

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    })
  : null;

export function isSupabaseConfigured() {
  return !!(supabaseUrl && supabaseKey);
}

export async function getClient() {
  if (!isSupabaseConfigured()) {
    throw new Error('Database not configured');
  }
  return supabase;
}

export async function queryBuilder(table) {
  const client = await getClient();
  return client.from(table);
}

export async function executeQuery(query) {
  const client = await getClient();
  return query;
}

export function sanitizeInput(input) {
  if (typeof input !== 'string') {
    return '';
  }
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
    .replace(/`/g, '&#96;')
    .trim();
}

export function generateSessionId() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

export function getClientIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
         req.headers['x-real-ip'] ||
         req.socket?.remoteAddress ||
         'unknown';
}

export function getUserAgent(req) {
  return req.headers['user-agent'] || 'unknown';
}

export function sendJson(res, statusCode, data) {
  res.status(statusCode).json(data);
}

export function sendError(res, statusCode, code, message) {
  res.status(statusCode).json({ error: true, code, message });
}