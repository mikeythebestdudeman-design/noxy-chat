'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { MODELS, PROVIDERS, modelKey, type ModelDef } from '@/lib/models';
import { cn } from '@/lib/utils';

export default function ModelSelect({ value, onChange, custom = [] }: { value: string; onChange: (k: string) => void; custom?: ModelDef[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);
  const all = [...MODELS, ...custom];
  const cur = all.find((m) => modelKey(m) === value);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} className="flex items-center gap-1.5 rounded-lg border border-line bg-[#141414] px-2.5 py-1.5 text-sm hover:border-accent/60">
        <span className="max-w-[180px] truncate">{cur?.label ?? value.split(':').slice(1).join(':')}</span><ChevronDown size={14} />
      </button>
      {open && (
        <div className="absolute bottom-full mb-2 left-0 z-30 w-72 max-h-80 overflow-y-auto rounded-xl border border-line bg-panel p-1 shadow-xl">
          {PROVIDERS.map((p) => {
            const ms = all.filter((m) => m.provider === p.id);
            if (!ms.length) return null;
            return (
              <div key={p.id}>
                <div className="px-2 pt-2 pb-1 text-[11px] uppercase tracking-wide text-neutral-500">{p.label}</div>
                {ms.map((m) => (
                  <button key={modelKey(m)} onClick={() => { onChange(modelKey(m)); setOpen(false); }}
                    className={cn('block w-full text-left rounded-md px-2 py-1.5 text-sm hover:bg-[#1c1c1c]', modelKey(m) === value && 'text-accent bg-[#1c1c1c]')}>{m.label}</button>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
