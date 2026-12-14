import { createSignal, onCleanup, onMount } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { Icon } from "./icons";
import { settings } from "./settings/store";
import "./QuickCapture.css";

const draftKey = "memobot.quickCaptureDraft";

export function QuickCapture() {
  const [content, setContent] = createSignal(localStorage.getItem(draftKey) ?? "");
  const [error, setError] = createSignal("");
  const [saving, setSaving] = createSignal(false);
  let textarea!: HTMLTextAreaElement;
  onMount(() => {
    document.documentElement.dataset.theme = settings().theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : settings().theme;
    textarea.focus();
    const unlisten = listen("memobot:quick-capture", () => {
      setError("");
      requestAnimationFrame(() => { textarea.focus(); textarea.setSelectionRange(content().length, content().length); });
    });
    onCleanup(() => { void unlisten.then((stop) => stop()); });
  });
  const close = () => { void getCurrentWindow().hide(); };
  const save = async () => {
    if (!content().trim() || saving()) return;
    setSaving(true); setError("");
    try {
      const submitted = content();
      await invoke("quick_capture", { content: submitted });
      if (content() !== submitted) return;
      localStorage.removeItem(draftKey); setContent(""); close();
    } catch (reason) {
      setError(typeof reason === "string" ? reason : reason instanceof Error ? reason.message : "Não foi possível salvar. O texto continua aqui.");
    } finally { setSaving(false); }
  };
  return <main class="quick-capture" aria-label="Captura rápida">
    <header><div><small>MEMOBOT · CAPTURA RÁPIDA</small><h1>Jogue na caixa de entrada</h1></div><button class="quick-close" aria-label="Fechar; manter rascunho" title="Fechar e manter rascunho" onClick={close}><Icon name="close" size={16}/></button></header>
    <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <textarea ref={textarea} value={content()} onInput={(event) => { const value = event.currentTarget.value; setContent(value); localStorage.setItem(draftKey, value); }} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); close(); } else if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); void save(); } }} placeholder="Escreva uma ideia…" aria-label="Texto da captura rápida" />
      {error() && <p class="quick-error" role="alert">{error()}</p>}
      <footer><span>Enter salva · Shift+Enter quebra linha</span><button type="submit" disabled={!content().trim() || saving()}>{saving() ? "Salvando…" : "Salvar captura ↵"}</button></footer>
    </form>
  </main>;
}
