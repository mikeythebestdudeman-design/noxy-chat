'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { MODELS, PROVIDERS, modelKey, type ModelDef, type Provider } from '@/lib/models';

export default function SettingsPage() {
  const [defaultModel, setDefaultModel] = useState('');
  const [custom, setCustom] = useState<ModelDef[]>([]);
  const [keys, setKeys] = useState<Record<string, { set: boolean; serverDefault: boolean }>>({});
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [nm, setNm] = useState<{ provider: Provider; id: string }>({ provider: 'huggingface', id: '' });
  const [msg, setMsg] = useState('');

  function apply(j: any) { setDefaultModel(j.settings.defaultModel); setCustom(j.settings.customModels); setKeys(j.keys); }
  useEffect(() => { fetch('/api/settings').then((r) => r.json()).then(apply); }, []);

  async function save(body: any, note = 'Saved') {
    const r = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) { apply(await r.json()); setMsg(note); setTimeout(() => setMsg(''), 2000); } else setMsg('Save failed');
  }
  const all = [...MODELS, ...custom];
  const card = 'rounded-2xl border border-line bg-panel p-5 space-y-3';
  const input = 'rounded-lg bg-[#0a0a0a] border border-line px-3 py-2 outline-none focus:border-accent';
  return (
    <main className="mx-auto max-w-2xl p-4 py-8 space-y-5">
      <div className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 text-neutral-400 hover:text-white"><ArrowLeft size={18} />Back to chat</Link>
        <span className="text-sm text-accent">{msg}</span>
      </div>
      <h1 className="text-2xl font-bold">Settings</h1>
      <section className={card}>
        <h2 className="font-semibold">Theme</h2>
        <p className="text-sm text-neutral-400">Dark (red / black) — the only theme.</p>
      </section>
      <section className={card}>
        <h2 className="font-semibold">Default model</h2>
        <select value={defaultModel} onChange={(e) => save({ defaultModel: e.target.value })} className={input + ' w-full'}>
          {all.map((m) => <option key={modelKey(m)} value={modelKey(m)}>{PROVIDERS.find((p) => p.id === m.provider)?.label} — {m.label}</option>)}
        </select>
      </section>
      <section className={card}>
        <h2 className="font-semibold">Custom models</h2>
        <p className="text-sm text-neutral-400">Add any model ID served by a provider.</p>
        {custom.map((m, i) => (
          <div key={i} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
            <span>{m.provider}: {m.id}</span>
            <button onClick={() => save({ customModels: custom.filter((_, j) => j !== i) })} className="text-neutral-400 hover:text-accent"><Trash2 size={15} /></button>
          </div>
        ))}
        <div className="flex gap-2">
          <select value={nm.provider} onChange={(e) => setNm({ ...nm, provider: e.target.value as Provider })} className={input}>
            {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
          <input value={nm.id} onChange={(e) => setNm({ ...nm, id: e.target.value })} placeholder="org/model-name" className={input + ' flex-1 min-w-0'} />
          <button disabled={!nm.id.trim()} onClick={() => { save({ customModels: [...custom, { ...nm, label: nm.id.split('/').pop() }] }); setNm({ ...nm, id: '' }); }}
            className="rounded-lg bg-accent px-3 text-white disabled:opacity-40"><Plus size={18} /></button>
        </div>
      </section>
      <section className={card}>
        <h2 className="font-semibold">API keys</h2>
        <p className="text-sm text-neutral-400">Stored encrypted. A key here overrides the server default.</p>
        {PROVIDERS.map((p) => (
          <div key={p.id} className="space-y-1">
            <div className="flex justify-between text-sm"><label>{p.label}</label>
              <span className="text-neutral-500">{keys[p.id]?.set ? 'Your key saved' : keys[p.id]?.serverDefault ? 'Using server default' : 'Not set'}</span></div>
            <div className="flex gap-2">
              <input type="password" autoComplete="off" value={inputs[p.id] || ''} onChange={(e) => setInputs({ ...inputs, [p.id]: e.target.value })}
                placeholder={keys[p.id]?.set ? '••••••••••••' : 'Paste API key'} className={input + ' flex-1 min-w-0'} />
              <button disabled={!inputs[p.id]} onClick={() => { save({ apiKeys: { [p.id]: inputs[p.id] } }, 'Key saved'); setInputs({ ...inputs, [p.id]: '' }); }} className="rounded-lg bg-accent px-3 text-sm text-white disabled:opacity-40">Save</button>
              {keys[p.id]?.set && <button onClick={() => save({ apiKeys: { [p.id]: '' } }, 'Key removed')} className="rounded-lg border border-line px-3 text-sm hover:border-accent">Remove</button>}
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
