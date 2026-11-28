import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!url || !secret) {
  console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in server/.env');
  process.exit(1);
}

// Server-only client: bypasses Row Level Security. Never send this key to the app.
export const admin = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Reads "Authorization: Bearer <token>" and returns { user, profile } or null.
export async function getCaller(req) {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: profile } = await admin.from('profiles').select('id, role').eq('id', data.user.id).single();
  return { user: data.user, profile };
}
