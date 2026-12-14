import { For, type JSX, Show, createSignal, onCleanup, onMount } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { appPalette } from "./palette";
import { openOnboarding } from "../Onboarding";
import { type AppIconPref, type Settings, canSetAppIcon, defaults, resetSettings, settings, updateSettings } from "./store";
import iconPautado from "./app-icons/pautado.png";
import iconCaderno from "./app-icons/caderno.png";
import iconGrafite from "./app-icons/grafite.png";
import iconNota from "./app-icons/nota.png";
import iconOriginal from "./app-icons/original.png";
import iconTracoClaro from "./app-icons/traco-claro.png";
import iconTracoEscuro from "./app-icons/traco-escuro.png";
import { Icon } from "../icons";

const appIcons: [AppIconPref, string, string][] = [["pautado", "Pautado", iconPautado], ["caderno", "Caderno", iconCaderno], ["grafite", "Grafite", iconGrafite], ["nota", "Nota", iconNota], ["original", "Original", iconOriginal], ["traco-claro", "Traço claro", iconTracoClaro], ["traco-escuro", "Traço escuro", iconTracoEscuro]];

type Section = "aparencia" | "editor" | "captura" | "backup" | "atalhos";
const sections: [Section, string][] = [["aparencia", "Aparência"], ["editor", "Editor"], ["captura", "Captura rápida"], ["backup", "Backup"], ["atalhos", "Atalhos"]];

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

export function SettingsDialog(props: { onClose: () => void; onBackup: () => Promise<void>; onRestore: (file: File) => Promise<void> }) {
  const [section, setSection] = createSignal<Section>("aparencia");
  let ref!: HTMLDivElement;
  const s = settings; const set = (p: Partial<Settings>) => updateSettings(p);
  // Setas, Home e End movem a seleção dentro do grupo de ícones (padrão de radiogroup).
  const iconKeys = (e: KeyboardEvent) => {
    const ids = appIcons.map(([v]) => v); const i = ids.indexOf(s().appIcon); let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % ids.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + ids.length) % ids.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = ids.length - 1;
    else return;
    e.preventDefault(); set({ appIcon: ids[next] });
    (e.currentTarget as HTMLElement).querySelector<HTMLButtonElement>(`[data-icon="${ids[next]}"]`)?.focus();
  };
  const [shortcutDraft, setShortcutDraft] = createSignal(s().quickCaptureShortcut);
  const [captureStatus, setCaptureStatus] = createSignal("");
  const [backupStatus, setBackupStatus] = createSignal(localStorage.getItem("memobot.backupStatus") || "Nenhum backup feito ainda.");
  const [backupBusy, setBackupBusy] = createSignal(false);
  const [historyUsage, setHistoryUsage] = createSignal("Carregando histórico…");
  let backupInput!: HTMLInputElement;
  const applyCaptureShortcut = async () => {
    const shortcut = shortcutDraft().trim();
    if (!shortcut) { setCaptureStatus("Informe um atalho."); return; }
    try {
      await invoke("set_capture_shortcut", { shortcut, enabled: s().quickCaptureEnabled });
      set({ quickCaptureShortcut: shortcut }); setCaptureStatus("Atalho salvo.");
    } catch { setCaptureStatus("Atalho em conflito ou inválido; o atalho anterior foi mantido."); }
  };
  const chooseBackupFolder = async () => {
    try {
      const selected = await open({ directory: true, multiple: false, title: "Escolher pasta de backup" });
      if (typeof selected === "string") set({ backupFolder: selected });
    } catch { setBackupStatus("Não foi possível escolher a pasta."); }
  };
  const runBackup = async () => {
    setBackupBusy(true);
    try {
      await props.onBackup();
      const status = localStorage.getItem("memobot.backupStatus") || "Backup concluído.";
      setBackupStatus(status);
    } catch (error) {
      const status = error instanceof Error ? error.message : String(error);
      setBackupStatus(`Falha no backup: ${status}`);
      localStorage.setItem("memobot.backupStatus", `Falha no backup: ${status}`);
    } finally { setBackupBusy(false); }
  };
  const applyHistoryLimits = async (patch: Partial<Pick<Settings, "historyMaxVersions" | "historyMaxBytes">>) => {
    const next = { ...s(), ...patch };
    set(patch);
    try {
      const status = await invoke<{ version_count: number; storage_bytes: number }>("set_history_limits", { maxVersions: next.historyMaxVersions, maxBytes: next.historyMaxBytes });
      setHistoryUsage(`${status.version_count} versões · ${(status.storage_bytes / 1_048_576).toFixed(1)} MB usados`);
    } catch { setHistoryUsage("Histórico disponível no app desktop."); }
  };

  onMount(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.querySelector<HTMLElement>("button")?.focus();
    const backupStatusChanged = (event: Event) => setBackupStatus((event as CustomEvent<string>).detail);
    window.addEventListener("memobot:backup-status", backupStatusChanged);
    void invoke<{ version_count: number; storage_bytes: number }>("page_history_status").then((status) => setHistoryUsage(`${status.version_count} versões · ${(status.storage_bytes / 1_048_576).toFixed(1)} MB usados`)).catch(() => setHistoryUsage("Histórico disponível no app desktop."));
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
    onCleanup(() => { window.removeEventListener("keydown", key, true); window.removeEventListener("memobot:backup-status", backupStatusChanged); prev?.focus?.(); });
  });

  return <div class="modal-backdrop settings-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) props.onClose(); }}>
      <div class="settings" ref={ref} role="dialog" aria-modal="true" aria-label="Configurações">
      <nav class="set-nav">
        <div class="set-nav-title">Configurações</div>
        <For each={sections}>{([id, label]) => <button classList={{ on: section() === id }} aria-current={section() === id ? "page" : undefined} onClick={() => setSection(id)}>{label}</button>}</For>
      </nav>
      <section class="set-body">
        <header class="set-head"><h2>{sections.find(([id]) => id === section())![1]}</h2><button class="icon-button" aria-label="Fechar" title="Fechar (Esc)" onClick={props.onClose}><Icon name="close" size={16}/></button></header>

        <Show when={section() === "aparencia"}>
          <Show when={canSetAppIcon}>
            <div class="set-row column">
              <div class="set-text"><strong>Ícone do app</strong><span>Aparece no Dock enquanto o Memobot está aberto. Finder, Launchpad e o Dock com o app fechado mostram sempre o Pautado.</span></div>
              <div class="icon-cards" role="radiogroup" aria-label="Ícone do app" onKeyDown={iconKeys}>
                <For each={appIcons}>{([v, l, src]) =>
                  <button role="radio" aria-checked={s().appIcon === v} tabIndex={s().appIcon === v ? 0 : -1} data-icon={v} class="icon-card" classList={{ on: s().appIcon === v }} onClick={() => set({ appIcon: v })}><img src={src} alt="" width="56" height="56"/><small>{l}</small></button>}</For>
              </div>
            </div>
          </Show>
          <Row title="Tema" hint="Sistema segue o macOS."><Segmented label="Tema" value={s().theme} options={[["light", "Claro"], ["dark", "Escuro"], ["system", "Sistema"]]} onChange={(theme) => set({ theme })}/></Row>
          <div class="set-row column">
            <div class="set-text"><strong>Cor do app</strong><span>Seleção, foco, página aberta, tarefas e botões principais. “Tinta” mantém o preto e branco.</span></div>
            <div class="accent-grid" role="radiogroup" aria-label="Cor do app">
              <button role="radio" class="accent-swatch ink" aria-checked={!s().accent} title="Tinta (padrão)" aria-label="Tinta, padrão" onClick={() => set({ accent: "" })}/>
              <For each={appPalette}>{([name, hex]) => <button role="radio" class="accent-swatch" style={{ "--sw": hex }} aria-checked={s().accent.toLowerCase() === hex} title={name} aria-label={name} onClick={() => set({ accent: hex })}/>}</For>
              <label class="accent-swatch custom" classList={{ on: !!s().accent && !appPalette.some(([, hex]) => hex === s().accent.toLowerCase()) }} title="Escolher outra cor" style={{ "--sw": s().accent || "#888888" }}><input type="color" aria-label="Escolher outra cor" value={s().accent || "#2563eb"} onInput={(e) => set({ accent: e.currentTarget.value })}/><span aria-hidden="true">＋</span></label>
            </div>
          </div>
          <Row title="Tingir o fundo" hint="Mistura um pouco da cor no papel e na barra lateral."><Segmented label="Tingir o fundo" value={s().accent ? s().tint : "none"} options={[["none", "Não"], ["leve", "Leve"], ["medio", "Médio"], ["forte", "Forte"]]} onChange={(tint) => set({ tint, ...(s().accent ? {} : { accent: appPalette[15][1] }) })}/></Row>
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
          <Row title="Animações suaves" hint="Transições ao trocar de página, abrir menus e digitar. O macOS com “Reduzir movimento” sempre desliga."><Toggle label="Animações suaves" checked={!s().reduceMotion} onChange={(on) => set({ reduceMotion: !on })}/></Row>
          <div class="set-preview" aria-hidden="true"><h3>Prévia</h3><p>O rápido Memo marca tarefas, soma tabelas e desenha gráficos.</p></div>
        </Show>

        <Show when={section() === "editor"}>
          <Row title="Corretor ortográfico" hint="Sublinha palavras com erro ao escrever."><Toggle label="Corretor ortográfico" checked={s().spellcheck} onChange={(spellcheck) => set({ spellcheck })}/></Row>
          <Row title="Versões por página" hint="0 desativa o histórico. Novas versões são agrupadas em intervalos de cinco minutos."><select class="backup-select" value={s().historyMaxVersions} onChange={(event) => void applyHistoryLimits({ historyMaxVersions: Number(event.currentTarget.value) })}><option value="0">Desativado</option><option value="10">10</option><option value="25">25</option><option value="50">50</option><option value="100">100</option><option value="250">250</option><option value="500">500</option></select></Row>
          <Row title="Limite de armazenamento"><select class="backup-select" value={s().historyMaxBytes} onChange={(event) => void applyHistoryLimits({ historyMaxBytes: Number(event.currentTarget.value) })}><option value={5 * 1_048_576}>5 MB</option><option value={10 * 1_048_576}>10 MB</option><option value={25 * 1_048_576}>25 MB</option><option value={50 * 1_048_576}>50 MB</option><option value={100 * 1_048_576}>100 MB</option><option value={250 * 1_048_576}>250 MB</option></select></Row>
          <p class="backup-status" role="status">{historyUsage()}</p>
        </Show>

        <Show when={section() === "captura"}>
          <Row title="Atalho global" hint="Abre uma janela pequena para salvar na Caixa de entrada."><Toggle label="Ativar captura rápida" checked={s().quickCaptureEnabled} onChange={(quickCaptureEnabled) => { void invoke("set_capture_shortcut", { shortcut: s().quickCaptureShortcut, enabled: quickCaptureEnabled }).then(() => { set({ quickCaptureEnabled }); setCaptureStatus(quickCaptureEnabled ? "Atalho ativado." : "Atalho desativado."); }).catch(() => setCaptureStatus("Atalho em conflito; o ajuste anterior foi mantido.")); }}/></Row>
          <Row title="Combinação de teclas" hint="Exemplo padrão: Alt+Shift+Space (⌥⇧Space)."><div class="capture-shortcut-controls"><input class="capture-shortcut-input" value={shortcutDraft()} onInput={(event) => setShortcutDraft(event.currentTarget.value)} aria-label="Atalho global da captura"/><button class="secondary" onClick={() => void applyCaptureShortcut()}>Aplicar</button></div></Row>
          <Show when={captureStatus()}><p class="capture-shortcut-status" role="status">{captureStatus()}</p></Show>
        </Show>

        <Show when={section() === "backup"}>
          <Row title="Pasta de destino" hint="Os arquivos existentes nunca são substituídos."><div class="backup-folder-controls"><span title={s().backupFolder || "Nenhuma pasta escolhida"}>{s().backupFolder || "Escolha uma pasta"}</span><button class="secondary" onClick={() => void chooseBackupFolder()}>Escolher…</button></div></Row>
          <Row title="Intervalo automático" hint="O app cria o backup quando o intervalo vence, enquanto estiver aberto."><select class="backup-select" value={s().backupIntervalHours} onChange={(event) => set({ backupIntervalHours: Number(event.currentTarget.value) })}><option value="0">Desligado</option><option value="24">Diário</option><option value="168">Semanal</option><option value="720">Mensal</option></select></Row>
          <Row title="Manter backups" hint="0 mantém todos. Quando definido, só backups completos antigos do Memobot são removidos."><input class="backup-retention" type="number" min="0" max="1000" value={s().backupRetention} onChange={(event) => set({ backupRetention: Math.max(0, Number(event.currentTarget.value) || 0) })} aria-label="Quantidade de backups a manter"/></Row>
          <Row title="Backup manual"><button class="secondary" disabled={backupBusy() || !s().backupFolder} onClick={() => void runBackup()}>{backupBusy() ? "Salvando…" : "Fazer backup agora"}</button></Row>
          <Row title="Restaurar páginas e anexos" hint="Escolha o memobot-export.md. O app confirma antes de substituir páginas com o mesmo ID."><input ref={backupInput} type="file" accept=".md,text/markdown" hidden onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void props.onRestore(file).then(() => setBackupStatus("Backup restaurado.")).catch((error) => setBackupStatus(error instanceof Error ? error.message : String(error))); }}/><button class="secondary" onClick={() => backupInput.click()}>Escolher exportação…</button></Row>
          <p class="backup-status" role="status">{backupStatus()}</p>
        </Show>

        <Show when={section() === "atalhos"}>
          <ul class="shortcut-list"><For each={shortcuts}>{([k, d]) => <li><span>{d}</span><kbd>{k}</kbd></li>}</For></ul>
          <Row title="Boas-vindas" hint="Mostra de novo o tour inicial."><button class="ghost strong" onClick={() => { props.onClose(); openOnboarding(); }}>Rever tour</button></Row>
        </Show>

        <footer class="set-foot">
          <button class="set-reset" disabled={JSON.stringify(s()) === JSON.stringify(defaults)} onClick={resetSettings}>Restaurar padrão</button>
        </footer>
      </section>
    </div>
  </div>;
}
