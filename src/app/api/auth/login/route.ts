import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { signToken, setAuthCookie } from '@/lib/auth';
import { json, guard } from '@/lib/api';
export const dynamic = 'force-dynamic';

export const POST = guard(async (req) => {
  const { email, password } = await req.json();
  const rows = await sql('select id, email, name, password_hash from users where email=$1', [String(email || '').trim().toLowerCase()]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(String(password || ''), u.password_hash))) return json({ error: 'Invalid email or password' }, 401);
  const res = json({ user: { id: u.id, email: u.email, name: u.name } });
  setAuthCookie(res, await signToken(u.id));
  return res;
});
