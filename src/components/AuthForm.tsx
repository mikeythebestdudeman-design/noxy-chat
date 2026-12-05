'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const [email, setEmail] = useState(''); const [name, setName] = useState(''); const [password, setPassword] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const reg = mode === 'register';
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    const r = await fetch(`/api/auth/${mode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, name, password }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) window.location.href = '/'; else { setErr(j.error || 'Something went wrong'); setBusy(false); }
  }
  const input = 'w-full rounded-lg bg-[#111] border border-line px-3 py-2.5 outline-none focus:border-accent';
  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-panel p-7">
        <div className="text-center"><div className="text-3xl font-bold text-accent">Noxy</div>
          <p className="text-sm text-neutral-400 mt-1">{reg ? 'Create your account' : 'Sign in to continue'}</p></div>
        {reg && <input className={input} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />}
        <input className={input} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={input} type="password" required minLength={reg ? 8 : 1} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-accent hover:bg-red-600 py-2.5 font-medium text-white flex justify-center disabled:opacity-60">
          {busy ? <Loader2 className="animate-spin" size={20} /> : reg ? 'Create account' : 'Sign in'}</button>
        <p className="text-center text-sm text-neutral-400">
          {reg ? <>Have an account? <Link className="text-accent" href="/login">Sign in</Link></> : <>New here? <Link className="text-accent" href="/register">Create account</Link></>}</p>
      </form>
    </main>
  );
}
