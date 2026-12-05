import { neon } from '@neondatabase/serverless';
import { Pool } from 'pg';

type Row = Record<string, any>;
let pool: Pool | null = null;
let ready: Promise<void> | null = null;

function isNeon(url: string) {
  return /neon\.tech|neon\.build/.test(url);
}

/** Tagged-template-free query helper: sql('select ... $1', [params]) */
export async function sql(text: string, params: any[] = []): Promise<Row[]> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  await init(url);
  return run(url, text, params);
}

async function run(url: string, text: string, params: any[]): Promise<Row[]> {
  if (isNeon(url)) {
    const q = neon(url);
    return (await q(text, params)) as Row[];
  }
  pool ??= new Pool({
    connectionString: url,
    ssl: /sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined,
  });
  return (await pool.query(text, params)).rows;
}

function init(url: string) {
  ready ??= (async () => {
    const stmts = [
      `create table if not exists users (
        id uuid primary key default gen_random_uuid(),
        email text unique not null,
        name text not null,
        password_hash text not null,
        created_at timestamptz not null default now())`,
      `create table if not exists chats (
        id uuid primary key default gen_random_uuid(),
        user_id uuid not null references users(id) on delete cascade,
        title text not null default 'New chat',
        model text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now())`,
      `create index if not exists chats_user_idx on chats(user_id, updated_at desc)`,
      `create table if not exists messages (
        id bigserial primary key,
        chat_id uuid not null references chats(id) on delete cascade,
        role text not null,
        content text not null,
        created_at timestamptz not null default now())`,
      `create index if not exists messages_chat_idx on messages(chat_id, id)`,
      `create table if not exists api_keys (
        user_id uuid not null references users(id) on delete cascade,
        provider text not null,
        key_enc text not null,
        primary key (user_id, provider))`,
      `create table if not exists settings (
        user_id uuid primary key references users(id) on delete cascade,
        default_model text,
        theme text not null default 'dark',
        custom_models jsonb not null default '[]')`,
    ];
    for (const s of stmts) await run(url, s, []);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}
