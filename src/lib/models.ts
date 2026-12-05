export type Provider = 'huggingface' | 'groq' | 'together' | 'openrouter';
export interface ModelDef { provider: Provider; id: string; label: string }

export const PROVIDERS: { id: Provider; label: string; env: string }[] = [
  { id: 'huggingface', label: 'Hugging Face', env: 'HUGGINGFACE_API_KEY' },
  { id: 'groq', label: 'Groq', env: 'GROQ_API_KEY' },
  { id: 'together', label: 'Together AI', env: 'TOGETHER_API_KEY' },
  { id: 'openrouter', label: 'OpenRouter', env: 'OPENROUTER_API_KEY' },
];

export const MODELS: ModelDef[] = [
  { provider: 'huggingface', id: 'MrBlox/Noxy-luna', label: 'Noxy Luna (Phi-3.5)' },
  { provider: 'huggingface', id: 'microsoft/Phi-3.5-mini-instruct', label: 'Phi-3.5 Mini' },
  { provider: 'groq', id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B' },
  { provider: 'groq', id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
  { provider: 'together', id: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', label: 'Llama 3.3 70B Turbo' },
  { provider: 'together', id: 'Qwen/Qwen2.5-72B-Instruct-Turbo', label: 'Qwen 2.5 72B Turbo' },
  { provider: 'openrouter', id: 'openai/gpt-4o-mini', label: 'GPT-4o mini' },
  { provider: 'openrouter', id: 'anthropic/claude-3.5-haiku', label: 'Claude 3.5 Haiku' },
];

export const DEFAULT_MODEL = 'huggingface:MrBlox/Noxy-luna';
export const modelKey = (m: ModelDef) => `${m.provider}:${m.id}`;
export function parseModelKey(k: string): { provider: Provider; id: string } | null {
  const i = k.indexOf(':');
  if (i < 0) return null;
  const provider = k.slice(0, i) as Provider;
  if (!PROVIDERS.some((p) => p.id === provider)) return null;
  return { provider, id: k.slice(i + 1) };
}
