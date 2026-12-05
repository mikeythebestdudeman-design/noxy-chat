import { sql } from '@/lib/db';
import { json, guard, requireUser } from '@/lib/api';
export const dynamic = 'force-dynamic';

export const GET = guard(async () => {
  const uid = await requireUser();
  const chats = await sql('select id, title, model, created_at, updated_at from chats where user_id=$1 order by updated_at desc limit 200', [uid]);
  return json({ chats });
});
export const POST = guard(async (req) => {
  const uid = await requireUser();
  const b = await req.json().catch(() => ({}));
  const rows = await sql('insert into chats (user_id, title, model) values ($1,$2,$3) returning id, title, model, created_at, updated_at',
    [uid, String(b.title || 'New chat').slice(0, 120), b.model || null]);
  return json({ chat: rows[0] }, 201);
});
