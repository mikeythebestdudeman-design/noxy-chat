import { sql } from '@/lib/db';
import { getUserId } from '@/lib/auth';
import { json, guard } from '@/lib/api';
export const dynamic = 'force-dynamic';
export const GET = guard(async () => {
  const id = await getUserId();
  if (!id) return json({ error: 'Unauthorized' }, 401);
  const rows = await sql('select id, email, name from users where id=$1', [id]);
  return rows[0] ? json({ user: rows[0] }) : json({ error: 'Unauthorized' }, 401);
});
