import { sql } from '@/lib/db';
import { json, guard, requireUser, isUuid } from '@/lib/api';
export const dynamic = 'force-dynamic';

export const GET = guard(async (_r, { params }) => {
  const uid = await requireUser();
  if (!isUuid(params.id)) return json({ error: 'Not found' }, 404);
  const c = (await sql('select id, title, model, created_at, updated_at from chats where id=$1 and user_id=$2', [params.id, uid]))[0];
  if (!c) return json({ error: 'Not found' }, 404);
  const messages = await sql('select id, role, content, created_at from messages where chat_id=$1 order by id', [params.id]);
  return json({ chat: c, messages });
});
export const PATCH = guard(async (req, { params }) => {
  const uid = await requireUser();
  if (!isUuid(params.id)) return json({ error: 'Not found' }, 404);
  const b = await req.json();
  const rows = await sql(
    'update chats set title=coalesce($3,title), model=coalesce($4,model), updated_at=now() where id=$1 and user_id=$2 returning id, title, model, created_at, updated_at',
    [params.id, uid, b.title ? String(b.title).trim().slice(0, 120) : null, b.model ?? null]);
  return rows[0] ? json({ chat: rows[0] }) : json({ error: 'Not found' }, 404);
});
export const DELETE = guard(async (_r, { params }) => {
  const uid = await requireUser();
  if (!isUuid(params.id)) return json({ error: 'Not found' }, 404);
  await sql('delete from chats where id=$1 and user_id=$2', [params.id, uid]);
  return json({ ok: true });
});
