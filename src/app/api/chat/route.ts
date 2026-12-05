import { sql } from '@/lib/db';
import { decrypt } from '@/lib/auth';
import { json, guard, requireUser, isUuid } from '@/lib/api';
import { PROVIDERS, parseModelKey, DEFAULT_MODEL } from '@/lib/models';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Msg = { role: 'user' | 'assistant' | 'system'; content: string };
const OPENAI_URLS: Record<string, string> = {
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  together: 'https://api.together.xyz/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
};
const SYSTEM = 'You are a helpful, concise AI assistant. Use markdown and fenced code blocks with language tags.';

/** Phi-3.5 chat template for HF legacy text-generation endpoint */
function phiPrompt(msgs: Msg[]) {
  return msgs.map((m) => `<|${m.role}|>\n${m.content}<|end|>\n`).join('') + '<|assistant|>\n';
}

const enc = new TextEncoder();
const sse = (o: any) => enc.encode(`data: ${JSON.stringify(o)}\n\n`);

/** Iterate "data:" payload lines (or raw JSON lines) of an upstream stream */
async function* lines(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (l) yield l;
    }
  }
  if (buf.trim()) yield buf.trim();
}

export const POST = guard(async (req) => {
  const uid = await requireUser();
  const b = await req.json();
  const messages: Msg[] = (b.messages || []).filter((m: any) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string');
  if (!messages.length || messages[messages.length - 1].role !== 'user') return json({ error: 'Last message must be from the user' }, 400);
  const target = parseModelKey(b.model || DEFAULT_MODEL);
  if (!target) return json({ error: 'Invalid model' }, 400);
  const chatId: string | null = b.chatId && isUuid(b.chatId) ? b.chatId : null;
  if (chatId && !(await sql('select 1 from chats where id=$1 and user_id=$2', [chatId, uid]))[0]) return json({ error: 'Chat not found' }, 404);

  const prov = PROVIDERS.find((p) => p.id === target.provider)!;
  const row = (await sql('select key_enc from api_keys where user_id=$1 and provider=$2', [uid, prov.id]))[0];
  const key = (row && decrypt(row.key_enc)) || process.env[prov.env];
  if (!key) return json({ error: `No ${prov.label} API key. Add one in Settings or set ${prov.env}.` }, 400);

  const full: Msg[] = [{ role: 'system', content: SYSTEM }, ...messages];
  let upstream: Response;
  try {
  if (prov.id === 'huggingface') {
    // api-inference.huggingface.co no longer exists. A model id goes to the HF router;
    // a full https:// URL (e.g. a dedicated Inference Endpoint) is used as-is.
    const hfUrl = /^https?:\/\//.test(target.id) ? target.id : `https://router.huggingface.co/hf-inference/models/${target.id}`;
    upstream = await fetch(hfUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inputs: phiPrompt(full),
        parameters: { max_new_tokens: 1024, temperature: 0.7, top_p: 0.95, return_full_text: false, do_sample: true },
        stream: true,
        options: { wait_for_model: true },
      }),
      signal: req.signal,
    });
  } else {
    upstream = await fetch(OPENAI_URLS[prov.id], {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: target.id, messages: full, stream: true }),
      signal: req.signal,
    });
  }
  } catch (e: any) {
    if (e?.name === 'AbortError') return json({ error: 'Cancelled' }, 499);
    return json({ error: `Could not reach ${prov.label}: ${e?.cause?.code || e?.message}` }, 502);
  }
  if (!upstream.ok || !upstream.body) {
    const t = await upstream.text().catch(() => '');
    let msg = t.startsWith('<') ? 'model not available on this endpoint (is it deployed for inference?)' : t.slice(0, 300);
    try { const j = JSON.parse(t); msg = j.error?.message || j.error || msg; } catch {}
    return json({ error: `${prov.label} error ${upstream.status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}` }, 502);
  }

  let answer = '';
  const body = upstream.body;
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const raw of lines(body)) {
          const payload = raw.startsWith('data:') ? raw.slice(5).trim() : raw;
          if (payload === '[DONE]') break;
          let j: any;
          try { j = JSON.parse(payload); } catch { continue; }
          let delta = '';
          if (prov.id === 'huggingface') {
            if (j.error) throw new Error(typeof j.error === 'string' ? j.error : JSON.stringify(j.error));
            // legacy format: {token:{text,special}, generated_text?}; some deployments return an array
            const o = Array.isArray(j) ? j[0] : j;
            if (o?.token && !o.token.special) delta = o.token.text ?? '';
            else if (o?.token?.special && /<\|(end|endoftext)\|>/.test(o.token.text || '')) break;
            delta = delta.replace(/<\|(end|assistant|endoftext)\|>/g, '');
          } else {
            if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
            delta = j.choices?.[0]?.delta?.content ?? '';
          }
          if (delta) { answer += delta; controller.enqueue(sse({ delta })); }
        }
        if (chatId && answer) {
          // replace stored history with the conversation including this answer
          await sql('delete from messages where chat_id=$1', [chatId]);
          const all = [...messages, { role: 'assistant', content: answer }];
          await sql(`insert into messages (chat_id, role, content) select $1, r, c from unnest($2::text[], $3::text[]) with ordinality as t(r, c, n) order by n`,
            [chatId, all.map((m) => m.role), all.map((m) => m.content)]);
          await sql('update chats set updated_at=now(), model=$2 where id=$1', [chatId, b.model]);
        }
        controller.enqueue(sse({ done: true }));
        controller.enqueue(enc.encode('data: [DONE]\n\n'));
      } catch (e: any) {
        if (e?.name !== 'AbortError') controller.enqueue(sse({ error: e?.message || 'Stream failed' }));
      } finally { controller.close(); }
    },
    cancel() { /* client aborted */ },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' },
  });
});
