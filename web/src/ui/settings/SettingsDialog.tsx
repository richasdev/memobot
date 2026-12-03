import { For, type JSX, Show, createSignal, onCleanup, onMount } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { type Settings, defaults, resetSettings, settings, updateSettings } from "./store";

type Section = "aparencia" | "editor" | "captura" | "atalhos";
const sections: [Section, string][] = [["aparencia", "Aparência"], ["editor", "Editor"], ["captura", "Captura rápida"], ["atalhos", "Atalhos"]];

const shortcuts: [string, string][] = [
  ["⌘ N", "Nova página"], ["⌘ K", "Buscar"], ["⌘ E", "Ler / editar"], ["⌘ J", "Abrir o Memo (IA)"],
  ["⌘ \\", "Mostrar / ocultar barra lateral"], ["⌃⌘ F / F11", "Tela cheia"], ["⌘ ,", "Configurações"], ["⌘ S", "Salvar agora"],
  ["/", "Inserir bloco (linha vazia)"], ["⌥ ↑ / ⌥ ↓", "Mover linha"], ["↑ ↓ ← →", "Navegar na árvore de páginas"],
];

function Segmented<T extends string>(props: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div class="seg" role="radiogroup" aria-label={props.label}>
    <For each={props.options}>{([v, l]) => <button role="radio" aria-checked={props.value === v} classList={{ on: props.value === v }} onClick={() => props.onChange(v)}>{l}</button>}</For>
  </div>;
}
const Toggle = (props: { checked: boolean; onChange: (v: boolean) => void; label: string }) =>
  <button class="switch" role="switch" aria-checked={props.checked} aria-label={props.label} onClick={() => props.onChange(!props.checked)}><i/></button>;
const Row = (props: { title: string; hint?: string; children: JSX.Element }) =>
  <div class="set-row"><div class="set-text"><strong>{props.title}</strong><Show when={props.hint}><span>{props.hint}</span></Show></div><div class="set-control">{props.children}</div></div>;

export function SettingsDialog(props: { onClose: () => void }) {
  const [section, setSection] = createSignal<Section>("aparencia");
  let ref!: HTMLDivElement;
  const s = settings; const set = (p: Partial<Settings>) => updateSettings(p);
  const [shortcutDraft, setShortcutDraft] = createSignal(s().quickCaptureShortcut);
  const [captureStatus, setCaptureStatus] = createSignal("");
  const applyCaptureShortcut = async () => {
    const shortcut = shortcutDraft().trim();
    if (!shortcut) { setCaptureStatus("Informe um atalho."); return; }
    try {
      await invoke("set_capture_shortcut", { shortcut, enabled: s().quickCaptureEnabled });
      set({ quickCaptureShortcut: shortcut }); setCaptureStatus("Atalho salvo.");
    } catch { setCaptureStatus("Atalho em conflito ou inválido; o atalho anterior foi mantido."); }
  };

  onMount(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.querySelector<HTMLElement>("button")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); props.onClose(); }
      if (e.key === "Tab") { // mantém o foco dentro da janela
        const items = [...ref.querySelectorAll<HTMLElement>("button,input,select")].filter((el) => !el.hasAttribute("disabled"));
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", key, true);
    onCleanup(() => { window.removeEventListener("keydown", key, true); prev?.focus?.(); });
  });

  return <div class="modal-backdrop settings-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) props.onClose(); }}>
    <div class="settings" ref={ref} role="dialog" aria-modal="true" aria-label="Configurações">
      <nav class="set-nav">
        <div class="set-nav-title">Configurações</div>
        <For each={sections}>{([id, label]) => <button classList={{ on: section() === id }} aria-current={section() === id ? "page" : undefined} onClick={() => setSection(id)}>{label}</button>}</For>
      </nav>
      <section class="set-body">
        <header class="set-head"><h2>{sections.find(([id]) => id === section())![1]}</h2><button class="icon-button" aria-label="Fechar" title="Fechar (Esc)" onClick={props.onClose}>×</button></header>

        <Show when={section() === "aparencia"}>
          <Row title="Tema" hint="Sistema segue o macOS."><Segmented label="Tema" value={s().theme} options={[["light", "Claro"], ["dark", "Escuro"], ["system", "Sistema"]]} onChange={(theme) => set({ theme })}/></Row>
          <div class="set-row column">
            <div class="set-text"><strong>Fonte das páginas</strong></div>
            <div class="font-cards" role="radiogroup" aria-label="Fonte das páginas">
              <For each={[["sans", "Padrão"], ["serif", "Serifa"], ["mono", "Mono"]] as [Settings["font"], string][]}>{([v, l]) =>
                <button role="radio" aria-checked={s().font === v} class={`font-card font-${v}`} classList={{ on: s().font === v }} onClick={() => set({ font: v })}><span>Ag</span><small>{l}</small></button>}</For>
            </div>
          </div>
          <Row title="Tamanho do texto"><Segmented label="Tamanho do texto" value={s().size} options={[["small", "Pequeno"], ["default", "Padrão"], ["large", "Grande"]]} onChange={(size) => set({ size })}/></Row>
          <Row title="Largura da página"><Segmented label="Largura da página" value={s().width} options={[["normal", "Normal"], ["wide", "Larga"], ["full", "Total"]]} onChange={(width) => set({ width })}/></Row>
          <Row title="Espaçamento entre linhas"><Segmented label="Espaçamento" value={s().density} options={[["compact", "Compacto"], ["default", "Padrão"], ["relaxed", "Amplo"]]} onChange={(density) => set({ density })}/></Row>
          <Row title="Usar a fonte da página na barra lateral"><Toggle label="Fonte na barra lateral" checked={s().sidebarFont} onChange={(sidebarFont) => set({ sidebarFont })}/></Row>
          <Row title="Reduzir animações"><Toggle label="Reduzir animações" checked={s().reduceMotion} onChange={(reduceMotion) => set({ reduceMotion })}/></Row>
          <div class="set-preview" aria-hidden="true"><h3>Prévia</h3><p>O rápido Memo marca tarefas, soma tabelas e desenha gráficos.</p></div>
        </Show>

        <Show when={section() === "editor"}>
          <Row title="Corretor ortográfico" hint="Sublinha palavras com erro ao escrever."><Toggle label="Corretor ortográfico" checked={s().spellcheck} onChange={(spellcheck) => set({ spellcheck })}/></Row>
        </Show>

        <Show when={section() === "captura"}>
          <Row title="Atalho global" hint="Abre uma janela pequena para salvar na Caixa de entrada."><Toggle label="Ativar captura rápida" checked={s().quickCaptureEnabled} onChange={(quickCaptureEnabled) => { void invoke("set_capture_shortcut", { shortcut: s().quickCaptureShortcut, enabled: quickCaptureEnabled }).then(() => { set({ quickCaptureEnabled }); setCaptureStatus(quickCaptureEnabled ? "Atalho ativado." : "Atalho desativado."); }).catch(() => setCaptureStatus("Atalho em conflito; o ajuste anterior foi mantido.")); }}/></Row>
          <Row title="Combinação de teclas" hint="Exemplo padrão: Alt+Shift+Space (⌥⇧Space)."><div class="capture-shortcut-controls"><input class="capture-shortcut-input" value={shortcutDraft()} onInput={(event) => setShortcutDraft(event.currentTarget.value)} aria-label="Atalho global da captura"/><button class="secondary" onClick={() => void applyCaptureShortcut()}>Aplicar</button></div></Row>
          <Show when={captureStatus()}><p class="capture-shortcut-status" role="status">{captureStatus()}</p></Show>
        </Show>

        <Show when={section() === "atalhos"}>
          <ul class="shortcut-list"><For each={shortcuts}>{([k, d]) => <li><span>{d}</span><kbd>{k}</kbd></li>}</For></ul>
        </Show>

        <footer class="set-foot">
          <button class="set-reset" disabled={JSON.stringify(s()) === JSON.stringify(defaults)} onClick={resetSettings}>Restaurar padrão</button>
        </footer>
      </section>
    </div>
  </div>;
}
