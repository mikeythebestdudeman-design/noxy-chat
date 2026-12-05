'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Check, MessageSquare, Pencil, PanelLeft, Plus, Settings, Trash2, X, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ChatItem { id: string; title: string; updated_at: string }
function fmt(d: string) {
  const t = new Date(d), now = new Date();
  if (t.toDateString() === now.toDateString()) return t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return t.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
export default function Sidebar({ chats, activeId, onSelect, onNew, onRename, onDelete, onLogout, userName }: {
  chats: ChatItem[]; activeId: string | null; onSelect: (id: string) => void; onNew: () => void;
  onRename: (id: string, t: string) => void; onDelete: (id: string) => void; onLogout: () => void; userName?: string;
}) {
  const [pinned, setPinned] = useState(true);
  const [hover, setHover] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const open = pinned || hover;
  return (
    <div className={cn('shrink-0 transition-[width] duration-200', pinned ? 'w-64' : 'w-14')}>
      <aside onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        className={cn('fixed inset-y-0 left-0 z-20 flex flex-col border-r border-line bg-panel transition-[width] duration-200 overflow-hidden', open ? 'w-64' : 'w-14', !pinned && open && 'shadow-2xl shadow-black')}>
        <div className="flex items-center gap-1 p-2 h-14">
          <button title="Toggle sidebar" onClick={() => setPinned(!pinned)} className="p-2 rounded-lg hover:bg-[#1c1c1c] shrink-0"><PanelLeft size={20} /></button>
          {open && <span className="font-bold text-accent text-lg">Noxy</span>}
        </div>
        <div className="px-2">
          <button onClick={onNew} className={cn('flex items-center gap-2 rounded-lg bg-accent hover:bg-red-600 text-white text-sm font-medium h-10', open ? 'w-full px-3' : 'w-10 justify-center')}>
            <Plus size={18} className="shrink-0" />{open && 'New chat'}</button>
        </div>
        <div className="flex-1 overflow-y-auto mt-3 px-2 space-y-0.5">
          {!open && <div className="flex justify-center pt-2 text-neutral-600"><MessageSquare size={18} /></div>}
          {open && chats.map((c) => (
            <div key={c.id} className={cn('group flex items-center gap-1 rounded-lg px-2 py-2 cursor-pointer text-sm hover:bg-[#1c1c1c]', activeId === c.id && 'bg-[#1f1212] border border-accent/30')}
              onClick={() => editing !== c.id && onSelect(c.id)}>
              {editing === c.id ? (
                <>
                  <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => { if (e.key === 'Enter') { onRename(c.id, draft); setEditing(null); } if (e.key === 'Escape') setEditing(null); }}
                    className="min-w-0 flex-1 bg-black border border-accent rounded px-1 py-0.5 outline-none" />
                  <button onClick={(e) => { e.stopPropagation(); onRename(c.id, draft); setEditing(null); }}><Check size={15} /></button>
                  <button onClick={(e) => { e.stopPropagation(); setEditing(null); }}><X size={15} /></button>
                </>
              ) : (
                <>
                  <div className="min-w-0 flex-1"><div className="truncate">{c.title}</div><div className="text-[11px] text-neutral-500">{fmt(c.updated_at)}</div></div>
                  <button title="Rename" className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-white" onClick={(e) => { e.stopPropagation(); setEditing(c.id); setDraft(c.title); }}><Pencil size={14} /></button>
                  <button title="Delete" className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-accent" onClick={(e) => { e.stopPropagation(); if (confirm('Delete this chat?')) onDelete(c.id); }}><Trash2 size={14} /></button>
                </>
              )}
            </div>
          ))}
          {open && !chats.length && <p className="text-xs text-neutral-500 px-2 pt-2">No chats yet</p>}
        </div>
        <div className="border-t border-line p-2 space-y-1">
          <Link href="/settings" className="flex items-center gap-3 rounded-lg p-2 text-sm hover:bg-[#1c1c1c]"><Settings size={18} className="shrink-0" />{open && 'Settings'}</Link>
          <button onClick={onLogout} className="flex w-full items-center gap-3 rounded-lg p-2 text-sm hover:bg-[#1c1c1c]"><LogOut size={18} className="shrink-0" />{open && <span className="truncate">Log out{userName ? ` (${userName})` : ''}</span>}</button>
        </div>
      </aside>
    </div>
  );
}
