import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { signToken, setAuthCookie } from '@/lib/auth';
import { json, guard } from '@/lib/api';
export const dynamic = 'force-dynamic';

export const POST = guard(async (req) => {
  const { email, name, password } = await req.json();
  const e = String(email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(e)) return json({ error: 'Valid email required' }, 400);
  if (String(password || '').length < 8) return json({ error: 'Password must be at least 8 characters' }, 400);
  const hash = await bcrypt.hash(password, 10);
  const rows = await sql(
    'insert into users (email, name, password_hash) values ($1,$2,$3) on conflict (email) do nothing returning id, email, name',
    [e, String(name || e.split('@')[0]).slice(0, 60), hash]);
  if (!rows[0]) return json({ error: 'Email already registered' }, 409);
  const res = json({ user: rows[0] }, 201);
  setAuthCookie(res, await signToken(rows[0].id));
  return res;
});
