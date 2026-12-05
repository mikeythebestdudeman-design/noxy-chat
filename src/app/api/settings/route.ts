import { sql } from '@/lib/db';
import { encrypt } from '@/lib/auth';
import { json, guard, requireUser } from '@/lib/api';
import { PROVIDERS, DEFAULT_MODEL } from '@/lib/models';
export const dynamic = 'force-dynamic';

async function load(uid: string) {
  const s = (await sql('select default_model, theme, custom_models from settings where user_id=$1', [uid]))[0];
  const keys = await sql('select provider from api_keys where user_id=$1', [uid]);
  return {
    settings: {
      defaultModel: s?.default_model || DEFAULT_MODEL,
      theme: 'dark',
      customModels: s?.custom_models || [],
    },
    // never return key material, only whether one is stored / provided by the server env
    keys: Object.fromEntries(PROVIDERS.map((p) => [p.id, {
      set: keys.some((k) => k.provider === p.id),
      serverDefault: !!process.env[p.env],
    }])),
  };
}
export const GET = guard(async () => json(await load(await requireUser())));

export const POST = guard(async (req) => {
  const uid = await requireUser();
  const b = await req.json();
  await sql('insert into settings (user_id) values ($1) on conflict do nothing', [uid]);
  if (typeof b.defaultModel === 'string')
    await sql('update settings set default_model=$2 where user_id=$1', [uid, b.defaultModel]);
  if (Array.isArray(b.customModels)) {
    const cm = b.customModels.filter((m: any) => m && PROVIDERS.some((p) => p.id === m.provider) && typeof m.id === 'string' && m.id.trim())
      .slice(0, 30).map((m: any) => ({ provider: m.provider, id: m.id.trim(), label: String(m.label || m.id).trim().slice(0, 60) }));
    await sql('update settings set custom_models=$2::jsonb where user_id=$1', [uid, JSON.stringify(cm)]);
  }
  if (b.apiKeys && typeof b.apiKeys === 'object') {
    for (const p of PROVIDERS) {
      const v = b.apiKeys[p.id];
      if (v === undefined) continue;
      if (v === '' || v === null) await sql('delete from api_keys where user_id=$1 and provider=$2', [uid, p.id]);
      else await sql('insert into api_keys (user_id, provider, key_enc) values ($1,$2,$3) on conflict (user_id, provider) do update set key_enc=excluded.key_enc',
        [uid, p.id, encrypt(String(v).trim())]);
    }
  }
  return json(await load(uid));
});
