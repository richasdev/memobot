import { For, Show, createSignal, onCleanup, onMount } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { Mascot, type MascotMood } from "./Mascot";

export type ChatMessage = { role: "user" | "assistant"; content: string; error?: boolean };
export type ChatContext = { title: string; content: string } | null;

/** Contrato com o back-end: comando Tauri `ai_chat` recebe
 *  { messages: {role, content}[], context: {title, content} | null } e devolve o texto da resposta. */
const defaultAsk = async (messages: ChatMessage[], context: ChatContext): Promise<string> => {
  if (!("__TAURI_INTERNALS__" in window)) throw new Error("A IA funciona no app desktop.");
  return invoke<string>("ai_chat", { messages: messages.map(({ role, content }) => ({ role, content })), context });
};

const suggestions = ["Resumir esta página", "Listar tarefas", "Sugerir um título"];
const generalSuggestions = ["Revisar um texto", "Organizar uma ideia"];

export function AIChat(props: { context: () => ChatContext; onInsert?: (text: string) => void; ask?: typeof defaultAsk }) {
  const [open, setOpen] = createSignal(false);
  const [messages, setMessages] = createSignal<ChatMessage[]>([]);
  const [draft, setDraft] = createSignal("");
  const [includePage, setIncludePage] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [mood, setMood] = createSignal<MascotMood>("idle");
  const [copied, setCopied] = createSignal<number | null>(null);
  const [settings, setSettings] = createSignal(false);
  const [keyAvailable, setKeyAvailable] = createSignal(false);
  const [keySaved, setKeySaved] = createSignal(false);
  const [apiKey, setApiKey] = createSignal("");
  const [keyError, setKeyError] = createSignal("");
  let inputRef!: HTMLTextAreaElement;
  let listRef!: HTMLDivElement;
  let moodTimer: ReturnType<typeof setTimeout> | undefined;

  const scrollDown = () => requestAnimationFrame(() => listRef?.scrollTo({ top: listRef.scrollHeight, behavior: "smooth" }));
  const flashMood = (m: MascotMood) => { setMood(m); clearTimeout(moodTimer); moodTimer = setTimeout(() => setMood("idle"), 2200); };
  const toggle = (value = !open()) => { setOpen(value); if (value) requestAnimationFrame(() => inputRef?.focus()); };
  const autosize = () => { if (!inputRef) return; inputRef.style.height = "auto"; inputRef.style.height = `${Math.min(inputRef.scrollHeight, 140)}px`; };

  const send = async (text = draft()) => {
    const content = text.trim(); if (!content || busy()) return;
    const context = includePage() ? props.context() : null;
    const history = [...messages().filter((m) => !m.error).slice(-23), { role: "user" as const, content }];
    setIncludePage(false);
    setMessages([...messages(), { role: "user", content }]); setDraft(""); autosize(); setBusy(true); setMood("thinking"); scrollDown();
    try {
      const reply = await (props.ask ?? defaultAsk)(history, context);
      setMessages((m) => [...m, { role: "assistant", content: reply }]); flashMood("happy");
    } catch (error) {
      const message = typeof error === "string" ? error : error instanceof Error ? error.message : "Não consegui responder.";
      setMessages((m) => [...m.slice(0, -1), { role: "assistant", content: message, error: true }]);
      if (!draft()) setDraft(content);
      flashMood("error");
    } finally { setBusy(false); scrollDown(); requestAnimationFrame(() => inputRef?.focus()); }
  };

  const copy = async (text: string, index: number) => { try { await navigator.clipboard.writeText(text); setCopied(index); setTimeout(() => setCopied(null), 1200); } catch { /* clipboard indisponível */ } };

  const saveKey = async () => {
    if (!apiKey().trim()) return;
    setKeyError("");
    try {
      await invoke("save_ai_key", { apiKey: apiKey().trim() });
      setApiKey(""); setKeyAvailable(true); setKeySaved(true); setSettings(false);
    } catch (error) { setKeyError(typeof error === "string" ? error : "Não foi possível salvar a chave."); }
  };

  const removeKey = async () => {
    setKeyError("");
    try { await invoke("remove_ai_key"); setKeySaved(false); setKeyAvailable(false); }
    catch (error) { setKeyError(typeof error === "string" ? error : "Não foi possível remover a chave."); }
  };

  onMount(() => {
    if ("__TAURI_INTERNALS__" in window) {
      void invoke<boolean>("ai_key_available").then(setKeyAvailable).catch(() => setKeyAvailable(false));
      void invoke<boolean>("ai_key_saved").then(setKeySaved).catch(() => setKeySaved(false));
    }
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") { e.preventDefault(); toggle(); }
      else if (e.key === "Escape" && open() && !document.querySelector(".modal-backdrop")) { toggle(false); }
    };
    window.addEventListener("keydown", keys);
    onCleanup(() => { window.removeEventListener("keydown", keys); clearTimeout(moodTimer); });
  });

  return <>
    <Show when={open()}>
      <section class="ai-panel" role="dialog" aria-label="Assistente Memo">
        <header class="ai-head">
          <Mascot size={22} mood={busy() ? "thinking" : mood()}/>
          <strong>Memo</strong>
          <Show when={props.context()}>
            <label class="ai-context" title={`Enviar à IA junto com esta mensagem: ${props.context()?.title || "Sem título"}`}>
              <input type="checkbox" checked={includePage()} disabled={busy()} onChange={(e) => setIncludePage(e.currentTarget.checked)}/>
              Usar página
            </label>
          </Show>
          <div class="ai-head-actions">
            <button class="icon-button" title="Configurar IA" aria-label="Configurar IA" onClick={() => setSettings((value) => !value)}>⚙</button>
            <Show when={messages().length}><button class="icon-button" title="Nova conversa" aria-label="Nova conversa" disabled={busy()} onClick={() => { setMessages([]); setMood("idle"); inputRef?.focus(); }}>↺</button></Show>
            <button class="icon-button" title="Fechar (Esc)" aria-label="Fechar chat" onClick={() => toggle(false)}>×</button>
          </div>
        </header>

        <Show when={settings()}>
          <section class="ai-settings" aria-label="Configurar conexão com IA">
            <strong>Conectar OpenAI</strong>
            <label>Chave da API<input type="password" value={apiKey()} onInput={(event) => setApiKey(event.currentTarget.value)} placeholder={keyAvailable() ? "Chave já conectada" : "sk-…"} autocomplete="off"/></label>
            <div class="ai-settings-actions">
              <Show when={keySaved()}><button class="ai-remove-key" onClick={() => void removeKey()}>Remover</button></Show>
              <button class="ai-save-key" disabled={!apiKey().trim()} onClick={() => void saveKey()}>Salvar chave</button>
            </div>
            <p>A chave fica no Chaves do macOS. O chat envia mensagens à OpenAI ao responder.</p>
            <Show when={keyError()}><span class="ai-key-error" role="alert">{keyError()}</span></Show>
          </section>
        </Show>

        <Show when={!keyAvailable() && !settings()}>
          <button class="ai-connect-prompt" onClick={() => setSettings(true)}>Conectar uma chave da OpenAI</button>
        </Show>

        <div class="ai-list" ref={listRef} aria-live="polite">
          <Show when={messages().length} fallback={
            <div class="ai-empty">
              <Mascot size={56} mood={mood()}/>
              <p>Como posso ajudar?</p>
              <div class="ai-suggestions"><For each={includePage() && props.context() ? suggestions : generalSuggestions}>{(s) => <button onClick={() => { if (includePage()) void send(s); else { setDraft(s); inputRef?.focus(); } }}>{s}</button>}</For></div>
            </div>}>
            <For each={messages()}>{(m, i) =>
              <div class={`ai-msg ${m.role} ${m.error ? "error" : ""}`}>
                <div class="ai-text">{m.content}</div>
                <Show when={m.role === "assistant" && !m.error}>
                  <div class="ai-msg-actions">
                    <button onClick={() => void copy(m.content, i())}>{copied() === i() ? "Copiado" : "Copiar"}</button>
                    <Show when={props.onInsert && props.context()}><button onClick={() => props.onInsert!(m.content)}>Inserir na página</button></Show>
                  </div>
                </Show>
              </div>}
            </For>
            <Show when={busy()}><div class="ai-msg assistant"><div class="ai-typing" aria-label="Pensando"><i/><i/><i/></div></div></Show>
          </Show>
        </div>

        <form class="ai-input" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <textarea ref={inputRef} rows={1} value={draft()} maxLength={8000} placeholder="Pergunte algo…" aria-label="Mensagem para a IA"
            onInput={(e) => { setDraft(e.currentTarget.value); autosize(); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); void send(); } }}/>
          <button class="ai-send" type="submit" aria-label="Enviar" disabled={!draft().trim() || busy()}>↑</button>
        </form>
      </section>
    </Show>
    <button class={`ai-fab ${open() ? "open" : ""}`} title="Memo (⌘J)" aria-label="Abrir assistente" aria-expanded={open()} onClick={() => toggle()}>
      <Mascot size={26} mood={busy() ? "thinking" : mood()}/>
    </button>
  </>;
}
