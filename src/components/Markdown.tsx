'use client';
import { memo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy } from 'lucide-react';

function textOf(n: any): string {
  if (typeof n === 'string') return n;
  if (Array.isArray(n)) return n.map(textOf).join('');
  return n?.props?.children ? textOf(n.props.children) : '';
}
function Pre({ children }: any) {
  const [ok, setOk] = useState(false);
  const cls: string = children?.props?.className || '';
  const lang = /language-(\w+)/.exec(cls)?.[1] || 'text';
  return (
    <div className="my-3 rounded-lg overflow-hidden border border-line">
      <div className="flex items-center justify-between bg-[#161616] px-3 py-1.5 text-xs text-neutral-400">
        <span>{lang}</span>
        <button className="flex items-center gap-1 hover:text-white" onClick={() => { navigator.clipboard.writeText(textOf(children)); setOk(true); setTimeout(() => setOk(false), 1500); }}>
          {ok ? <Check size={13} /> : <Copy size={13} />}{ok ? 'Copied' : 'Copy'}</button>
      </div>
      <pre>{children}</pre>
    </div>
  );
}
export default memo(function Markdown({ text }: { text: string }) {
  return <div className="prose-chat break-words"><ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]} components={{ pre: Pre }}>{text}</ReactMarkdown></div>;
});
