'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, RefreshCw, Send, Square } from 'lucide-react';
import Sidebar, { type ChatItem } from './Sidebar';
import Markdown from './Markdown';
import ModelSelect from './ModelSelect';
import { DEFAULT_MODEL, type ModelDef } from '@/lib/models';
import { cn } from '@/lib/utils';

interface Msg { role: 'user' | 'assistant'; content: string }

export default function ChatApp() {
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [custom, setCustom] = useState<ModelDef[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [user, setUser] = useState<string>();
  const [copied, setCopied] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const loadChats = useCallback(async () => {
    const r = await fetch('/api/chats'); if (r.ok) setChats((await r.json()).chats);
  }, []);
  const openChat = useCallback(async (id: string) => {
    const r = await fetch(`/api/chats/${id}`);
    if (!r.ok) { setActiveId(null); setMessages([]); history.replaceState(null, '', '/'); return; }
    const j = await r.json();
    setActiveId(id); setMessages(j.messages.map((m: any) => ({ role: m.role, content: m.content })));
    if (j.chat.model) setModel(j.chat.model);
    history.replaceState(null, '', `/?c=${id}`); setError('');
  }, []);

  useEffect(() => {
    (async () => {
      const me = await fetch('/api/auth/me'); if (!me.ok) { window.location.href = '/login'; return; }
      setUser((await me.json()).user.name);
      const s = await fetch('/api/settings');
      if (s.ok) { const j = await s.json(); setModel(j.settings.defaultModel); setCustom(j.settings.customModels.map((m: any) => ({ ...m }))); }
      loadChats();
      const c = new URLSearchParams(location.search).get('c'); if (c) openChat(c);
    })();
  }, [loadChats, openChat]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages]);
  useEffect(() => {
    const t = taRef.current; if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 200) + 'px';
  }, [input]);

  function newChat() { abort.current?.abort(); setActiveId(null); setMessages([]); setError(''); history.replaceState(null, '', '/'); }

  async function stream(history_: Msg[], chatId: string) {
    setBusy(true); setError('');
    const ctl = new AbortController(); abort.current = ctl;
    setMessages([...history_, { role: 'assistant', content: '' }]);
    let acc = '';
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
        body: JSON.stringify({ chatId, model, messages: history_ }) });
      if (!r.ok || !r.body) { const j = await r.json().catch(() => ({})); throw new Error(j.error || `Request failed (${r.status})`); }
      const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const ev = buf.slice(0, i); buf = buf.slice(i + 2);
          const d = ev.replace(/^data:\s*/, ''); if (d === '[DONE]') continue;
          try {
            const j = JSON.parse(d);
            if (j.error) throw new Error(j.error);
            if (j.delta) { acc += j.delta; const t = acc; setMessages((m) => [...m.slice(0, -1), { role: 'assistant', content: t }]); }
          } catch (e: any) { if (e.message && !(e instanceof SyntaxError)) throw e; }
        }
      }
      if (!acc) throw new Error('The model returned an empty response.');
    } catch (e: any) {
      if (e.name !== 'AbortError') setError(e.message);
      if (!acc) setMessages(history_);
    } finally { setBusy(false); abort.current = null; loadChats(); }
  }

  async function send(text: string, base: Msg[] = messages) {
    text = text.trim(); if (!text || busy) return;
    const next = [...base, { role: 'user' as const, content: text }];
    let id = activeId;
    if (!id) {
      const r = await fetch('/api/chats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: text.slice(0, 50), model }) });
      if (!r.ok) { setError('Could not create chat'); return; }
      id = (await r.json()).chat.id as string; setActiveId(id); history.replaceState(null, '', `/?c=${id}`);
    }
    setInput(''); await stream(next, id!);
  }
  function regenerate() {
    if (busy || !activeId) return;
    let base = [...messages]; while (base.length && base[base.length - 1].role === 'assistant') base.pop();
    if (!base.length) return; stream(base, activeId);
  }
  async function rename(id: string, title: string) {
    if (!title.trim()) return;
    await fetch(`/api/chats/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title }) }); loadChats();
  }
  async function del(id: string) { await fetch(`/api/chats/${id}`, { method: 'DELETE' }); if (id === activeId) newChat(); loadChats(); }
  async function logout() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }

  const lastAsst = messages.length - 1;
  return (
    <div className="flex h-screen">
      <Sidebar chats={chats} activeId={activeId} onSelect={openChat} onNew={newChat} onRename={rename} onDelete={del} onLogout={logout} userName={user} />
      <main className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-4 py-6 space-y-6">
            {!messages.length && (
              <div className="pt-[22vh] text-center">
                <div className="text-4xl font-bold text-accent">Noxy</div>
                <p className="mt-2 text-neutral-400">How can I help you today?</p>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={cn('group flex', m.role === 'user' && 'justify-end')}>
                <div className={cn(m.role === 'user' ? 'max-w-[85%] rounded-2xl bg-[#1f1212] border border-accent/30 px-4 py-2.5 whitespace-pre-wrap break-words' : 'w-full')}>
                  {m.role === 'user' ? m.content : m.content ? <Markdown text={m.content} /> : <span className="inline-block h-4 w-2 animate-pulse bg-accent" />}
                  {m.role === 'assistant' && m.content && !(busy && i === lastAsst) && (
                    <div className="mt-1 flex gap-1 opacity-0 group-hover:opacity-100 transition text-neutral-500">
                      <button title="Copy" className="p-1.5 rounded hover:bg-[#1c1c1c] hover:text-white" onClick={() => { navigator.clipboard.writeText(m.content); setCopied(i); setTimeout(() => setCopied(null), 1500); }}>
                        {copied === i ? <Check size={15} /> : <Copy size={15} />}</button>
                      {i === lastAsst && <button title="Regenerate" className="p-1.5 rounded hover:bg-[#1c1c1c] hover:text-white" onClick={regenerate}><RefreshCw size={15} /></button>}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {error && <div className="rounded-lg border border-accent/40 bg-[#1f1212] px-4 py-3 text-sm text-red-300">{error}</div>}
            <div ref={endRef} />
          </div>
        </div>
        <div className="px-4 pb-4">
          <div className="mx-auto max-w-3xl rounded-2xl border border-line bg-panel p-2 focus-within:border-accent/60">
            <textarea ref={taRef} rows={1} value={input} placeholder="Message Noxy…" onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
              className="w-full resize-none bg-transparent px-2 py-2 outline-none placeholder:text-neutral-600" />
            <div className="flex items-center justify-between px-1 pt-1">
              <ModelSelect value={model} onChange={setModel} custom={custom} />
              {busy
                ? <button onClick={() => abort.current?.abort()} title="Stop" className="rounded-lg bg-accent p-2 text-white"><Square size={16} /></button>
                : <button onClick={() => send(input)} disabled={!input.trim()} title="Send" className="rounded-lg bg-accent p-2 text-white disabled:opacity-40"><Send size={16} /></button>}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
