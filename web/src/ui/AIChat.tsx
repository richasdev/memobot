import { For, Show, createSignal, onCleanup, onMount } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { Mascot, type MascotMood } from "./Mascot";
import { ProviderSettings, loadStatus, ready, unavailable } from "./ProviderSettings";
import { type AISettings, baseUrlFor, loadSettings, providerById } from "./providers";
import { Icon } from "./icons";

export type ChatMessage = { role: "user" | "assistant"; content: string; error?: boolean };
export type ChatContext = { title: string; content: string } | null;

const defaultAsk = async (messages: ChatMessage[], context: ChatContext, ai: AISettings = loadSettings()): Promise<string> => {
  if (!("__TAURI_INTERNALS__" in window)) throw new Error("A IA funciona no app desktop.");
  return invoke<string>("ai_chat", { messages: messages.map(({ role, content }) => ({ role, content })), context, provider: ai.provider, model: ai.models[ai.provider], baseUrl: baseUrlFor(ai) });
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
  const [ai, setAi] = createSignal<AISettings>(loadSettings());
  const [status, setStatus] = createSignal(unavailable);
  const [checking, setChecking] = createSignal(false);
  const desktop = () => "__TAURI_INTERNALS__" in window;
  const connected = () => Boolean(props.ask) || ready(status(), providerById(ai().provider));
  const canCompose = () => connected() && !checking() && !settings();
  const updateSettings = (next: AISettings) => {
    if (next.provider !== ai().provider) {
      setMessages([]);
      setCopied(null);
      setIncludePage(false);
      clearTimeout(moodTimer);
      setMood("idle");
    }
    setAi(next);
  };
  let inputRef!: HTMLTextAreaElement;
  let listRef!: HTMLDivElement;
  let panelRef!: HTMLElement;
  let launcherRef!: HTMLButtonElement;
  let closeRef!: HTMLButtonElement;
  let connectRef: HTMLButtonElement | undefined;
  let connectionCheck = 0;
  let moodTimer: ReturnType<typeof setTimeout> | undefined;

  const focusChat = () => requestAnimationFrame(() => {
    if (!open() || settings()) return;
    const target = canCompose() ? inputRef : connectRef?.isConnected ? connectRef : closeRef;
    target?.focus();
  });
  const toggleSettings = (next: boolean) => {
    setSettings(next);
    if (next) requestAnimationFrame(() => {
      if (settings()) panelRef?.querySelector<HTMLButtonElement>(".prov-head button")?.focus();
    });
    else focusChat();
  };
  const scrollDown = () => requestAnimationFrame(() => listRef?.scrollTo({ top: listRef.scrollHeight, behavior: "smooth" }));
  const flashMood = (m: MascotMood) => { setMood(m); clearTimeout(moodTimer); moodTimer = setTimeout(() => setMood("idle"), 2200); };
  const toggle = (value = !open()) => {
    const check = ++connectionCheck;
    setOpen(value);
    if (!value) {
      setChecking(false);
      setSettings(false);
      launcherRef?.focus();
      return;
    }
    if (desktop() && !props.ask) {
      setChecking(true);
      void loadStatus().then((next) => {
        if (check !== connectionCheck) return;
        setStatus(next);
        setChecking(false);
        if (document.activeElement === closeRef) focusChat();
      });
    }
    focusChat();
  };
  const autosize = () => { if (!inputRef) return; inputRef.style.height = "auto"; inputRef.style.height = `${Math.min(inputRef.scrollHeight, 140)}px`; };

  const send = async (text = draft()) => {
    const content = text.trim(); if (!content || busy() || !canCompose()) return;
    const context = includePage() ? props.context() : null;
    const history = [...messages().filter((m) => !m.error).slice(-23), { role: "user" as const, content }];
    setIncludePage(false);
    setMessages([...messages(), { role: "user", content }]); setDraft(""); autosize(); setBusy(true); setMood("thinking"); scrollDown();
    try {
      const reply = await (props.ask ?? defaultAsk)(history, context, ai());
      setMessages((m) => [...m, { role: "assistant", content: reply }]); flashMood("happy");
    } catch (error) {
      const message = typeof error === "string" ? error : error instanceof Error ? error.message : "Não consegui responder.";
      setMessages((m) => [...m.slice(0, -1), { role: "assistant", content: message, error: true }]);
      if (!draft()) setDraft(content);
      flashMood("error");
    } finally { setBusy(false); scrollDown(); focusChat(); }
  };

  const copy = async (text: string, index: number) => { try { await navigator.clipboard.writeText(text); setCopied(index); setTimeout(() => setCopied(null), 1200); } catch { /* clipboard indisponível */ } };

  onMount(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") { e.preventDefault(); toggle(); }
      else if (e.key === "Escape" && open() && !document.querySelector(".modal-backdrop")) {
        if (settings()) toggleSettings(false);
        else toggle(false);
      }
    };
    window.addEventListener("keydown", keys);
    onCleanup(() => { connectionCheck += 1; window.removeEventListener("keydown", keys); clearTimeout(moodTimer); });
  });

  const ConnectionPrompt = () => <div class="ai-empty">
    <Mascot size={56} mood={mood()}/>
    <Show when={checking()} fallback={
      <Show when={desktop()} fallback={<p>O chat está disponível no app desktop.</p>}>
        <button ref={connectRef} class="prov-btn primary" onClick={() => toggleSettings(true)}>Conectar {providerById(ai().provider).name}</button>
      </Show>
    }><p role="status">Verificando conexão…</p></Show>
  </div>;

  return <>
    <Show when={open()}>
      <section ref={panelRef} class="ai-panel" role="dialog" aria-label="Assistente Memo">
        <header class="ai-head" inert={settings()}>
          <Mascot size={22} mood={busy() ? "thinking" : mood()}/>
          <strong>Memo</strong>
          <Show when={props.context()}>
            <label class="ai-context" title={`Enviar à IA junto com esta mensagem: ${props.context()?.title || "Sem título"}`}>
              <input type="checkbox" checked={includePage()} disabled={busy() || !canCompose()} onChange={(e) => setIncludePage(e.currentTarget.checked)}/>
              Usar página
            </label>
          </Show>
          <div class="ai-head-actions">
            <button class="ai-provider" title="Trocar provedor de IA" aria-label={`Provedor: ${providerById(ai().provider).name}. Trocar`} disabled={busy() || checking()} onClick={() => toggleSettings(true)}><i classList={{ off: !connected() }}/>{providerById(ai().provider).short}</button>
            <Show when={messages().length}><button class="icon-button" title="Nova conversa" aria-label="Nova conversa" disabled={busy()} onClick={() => { setMessages([]); setMood("idle"); inputRef?.focus(); }}><Icon name="refresh" size={15}/></button></Show>
            <button ref={closeRef} class="icon-button" title="Fechar (Esc)" aria-label="Fechar chat" onClick={() => toggle(false)}><Icon name="close" size={16}/></button>
          </div>
        </header>

        <Show when={!settings()} fallback={
          <ProviderSettings settings={ai()} onChange={updateSettings} onClose={() => toggleSettings(false)} onStatus={setStatus}/>
        }>
          <div class="ai-list" ref={listRef} aria-live="polite">
            <Show when={messages().length} fallback={
              <Show when={canCompose()} fallback={<ConnectionPrompt/>}>
                <div class="ai-empty">
                  <Mascot size={56} mood={mood()}/>
                  <p>Como posso ajudar?</p>
                  <div class="ai-suggestions"><For each={includePage() && props.context() ? suggestions : generalSuggestions}>{(s) => <button onClick={() => { if (includePage()) void send(s); else { setDraft(s); inputRef?.focus(); } }}>{s}</button>}</For></div>
                </div>
              </Show>}>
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
              <Show when={!canCompose()}><ConnectionPrompt/></Show>
            </Show>
          </div>

          <form class="ai-input" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <textarea ref={inputRef} rows={1} value={draft()} maxLength={8000} disabled={!canCompose()} placeholder={canCompose() ? "Pergunte algo…" : undefined} aria-label="Mensagem para a IA"
              onInput={(e) => { setDraft(e.currentTarget.value); autosize(); }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); void send(); } }}/>
            <button class="ai-send" type="submit" aria-label="Enviar" disabled={!canCompose() || !draft().trim() || busy()}>↑</button>
          </form>
        </Show>
      </section>
    </Show>
    <button ref={launcherRef} class={`ai-fab ${open() ? "open" : ""}`} title="Memo (⌘J)" aria-label="Abrir assistente" aria-expanded={open()} onClick={() => toggle()}>
      <Mascot size={26} mood={busy() ? "thinking" : mood()}/>
    </button>
  </>;
}
