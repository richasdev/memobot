/** Os modelos sugeridos podem ser substituídos nas configurações. */
export type ProviderKind = "api" | "local";
export type ProviderId =
  | "openai" | "anthropic" | "google" | "openrouter" | "groq" | "mistral"
  | "ollama" | "lmstudio";

export type Provider = {
  id: ProviderId; kind: ProviderKind; name: string; short: string;
  note: string; models: string[]; keyHint?: string; keyUrl?: string; baseUrl?: string;
  credits?: { text: string; url: string };
};

export const providers: Provider[] = [
  { id: "openai", kind: "api", name: "OpenAI", short: "OpenAI", note: "Uso registrado na sua organização de API.", models: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini"], keyHint: "sk-…", keyUrl: "https://platform.openai.com/api-keys",
    credits: { text: "ChatGPT Pro e Business elegíveis podem vincular créditos à organização da chave.", url: "https://developers.openai.com/api/docs/guides/chatgpt-api-credits" } },
  { id: "anthropic", kind: "api", name: "Anthropic", short: "Anthropic", note: "Uso registrado na sua organização do Claude Console.", models: ["claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5-5"], keyHint: "sk-ant-…", keyUrl: "https://platform.claude.com/settings/keys",
    credits: { text: "Claude Max, Ultra e Team elegíveis podem vincular créditos à organização da chave.", url: "https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage" } },
  { id: "google", kind: "api", name: "Google Gemini", short: "Gemini API", note: "Chave do Google AI Studio.", models: ["gemini-4-hydrogen"], keyHint: "AIza…", keyUrl: "https://aistudio.google.com/apikey" },
  { id: "openrouter", kind: "api", name: "OpenRouter", short: "OpenRouter", note: "Uma chave para vários modelos de vários provedores.", models: ["openrouter/auto"], keyHint: "sk-or-…", keyUrl: "https://openrouter.ai/keys" },
  { id: "groq", kind: "api", name: "Groq", short: "Groq", note: "Modelos abertos com respostas rápidas.", models: ["openai/gpt-oss-20b", "openai/gpt-oss-120b"], keyHint: "gsk_…", keyUrl: "https://console.groq.com/keys" },
  { id: "mistral", kind: "api", name: "Mistral", short: "Mistral", note: "Cobrança por uso na sua conta Mistral.", models: ["mistral-small-latest", "mistral-large-latest"], keyUrl: "https://console.mistral.ai/api-keys" },

  { id: "ollama", kind: "local", name: "Ollama", short: "Ollama", note: "Inicie o Ollama e indique um modelo instalado no seu computador.", models: ["llama3.2", "qwen2.5", "mistral"], baseUrl: "http://127.0.0.1:11434/v1" },
  { id: "lmstudio", kind: "local", name: "LM Studio", short: "LM Studio", note: "Inicie o servidor local e informe o identificador do modelo carregado.", models: ["local-model"], baseUrl: "http://127.0.0.1:1234/v1" },
];

export const groups: { kind: ProviderKind; label: string }[] = [
  { kind: "api", label: "Chave de API" },
  { kind: "local", label: "Local" },
];

export type AISettings = { provider: ProviderId; models: Partial<Record<ProviderId, string>>; baseUrls: Partial<Record<ProviderId, string>> };
const key = "memobot.ai";
export const loadSettings = (): AISettings => {
  try { const s = JSON.parse(localStorage.getItem(key) || "null"); if (s && providers.some((p) => p.id === s.provider)) return { models: {}, baseUrls: {}, ...s }; } catch { /* configuração inválida */ }
  return { provider: "openai", models: {}, baseUrls: {} };
};
export const saveSettings = (s: AISettings) => localStorage.setItem(key, JSON.stringify(s));
export const providerById = (id: ProviderId) => providers.find((p) => p.id === id)!;
export const modelFor = (s: AISettings, id = s.provider) => s.models[id] || providerById(id).models[0];
export const baseUrlFor = (s: AISettings, id = s.provider) => s.baseUrls[id] || providerById(id).baseUrl;
