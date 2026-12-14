import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Page } from "./types";
import { Mascot } from "./Mascot";
import { AIChat } from "./AIChat";
import { FileTree } from "./FileTree";
import { PageCover } from "./cover/Cover";
import { getCover, setCover } from "./cover/store";
import { Reader } from "./blocks/Reader";
import { resolvedTheme, settings, updateSettings } from "./settings/store";
import { SettingsDialog } from "./settings/SettingsDialog";
import { EditorContextMenu, fileToMarkdown } from "./editor/ContextMenu";
import { BlockEditor } from "./BlockEditor";
import { OptionsBall } from "./OptionsBall";
import { Icon } from "./icons";
import { dialog } from "./dialog";
import { downloadMarkdown, exportBackupMarkdown, exportMarkdown, parseMarkdown, type ImportedPage, type ImportedMarkdown } from "./markdownTransfer";
import { restoreAllAssets } from "./editor/assets";
import { interceptDownloads } from "./saveFile";
import { QuickCapture } from "./QuickCapture";
import { enter } from "./motion";
import { loadTemplates, mergeTemplates, saveTemplates, type PageTemplate } from "./templates";

const browserKey = "memobot.pages";
const isDesktop = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
const isCaptureWindow = new URLSearchParams(window.location.search).get("capture") === "1";
const localRead = (): Page[] => (JSON.parse(localStorage.getItem(browserKey) || "[]") as Page[]).map((page) => ({ ...page, favorite: Boolean(page.favorite), deleted_at: page.deleted_at ?? null }));
const localHistoryKey = "memobot.history";
const readLocalHistory = (): Record<string, PageVersion[]> => { try { return JSON.parse(localStorage.getItem(localHistoryKey) || "{}"); } catch { return {}; } };
const trimLocalHistory = (history: Record<string, PageVersion[]>, maxVersions = settings().historyMaxVersions, maxBytes = settings().historyMaxBytes) => {
  if (maxVersions <= 0 || maxBytes <= 0) return {};
  for (const id of Object.keys(history)) history[id] = (history[id] ?? []).slice(-maxVersions);
  const all = Object.entries(history).flatMap(([pageId, versions]) => versions.map((version) => ({ pageId, version, size: new Blob([version.title, version.content]).size }))).sort((a, b) => a.version.saved_at.localeCompare(b.version.saved_at));
  let used = all.reduce((sum, item) => sum + item.size, 0);
  while (used > maxBytes && all.length) { const removed = all.shift()!; history[removed.pageId] = (history[removed.pageId] ?? []).filter((version) => version.id !== removed.version.id); used -= removed.size; }
  for (const id of Object.keys(history)) if (!history[id]?.length) delete history[id];
  return history;
};
const captureLocalVersion = (page: Page, force = false) => {
  const history = readLocalHistory(); const versions = history[page.id] ?? [];
  const latest = versions.at(-1); const lastTime = latest ? Date.parse(latest.saved_at) : 0;
  if (!force && latest && Date.now() - lastTime < 5 * 60 * 1000) return;
  versions.push({ id: crypto.randomUUID(), page_id: page.id, title: page.title, content: page.content, saved_at: new Date().toISOString() }); history[page.id] = versions;
  localStorage.setItem(localHistoryKey, JSON.stringify(trimLocalHistory(history)));
};
const call = async <T,>(command: string, args?: Record<string, unknown>): Promise<T> => {
  if (isDesktop) return invoke<T>(command, args);
  const pages = localRead();
  if (command === "list_pages" || command === "search_pages") return (command === "list_pages" ? pages.filter((p) => !p.deleted_at) : pages.filter((p) => !p.deleted_at && `${p.title} ${p.content}`.toLowerCase().includes(String(args?.query).toLowerCase()))) as T;
  if (command === "get_page") return pages.find((p) => p.id === args?.id && !p.deleted_at) as T;
  if (command === "create_page") { const now = new Date().toISOString(); const page = { id: crypto.randomUUID(), title: args?.title as string, content: (args?.content as string | undefined) ?? "", parent_id: ((args?.parentId ?? args?.parent_id) as string | null) ?? null, updated_at: now, favorite: false, deleted_at: null }; pages.push(page); localStorage.setItem(browserKey, JSON.stringify(pages)); return page as T; }
  if (command === "import_page") { const now = new Date().toISOString(); const requestedId = String(args?.id ?? crypto.randomUUID()); const page = { id: pages.some((p) => p.id === requestedId) ? crypto.randomUUID() : requestedId, title: args?.title as string, content: args?.content as string, parent_id: ((args?.parentId ?? args?.parent_id) as string | null) ?? null, updated_at: now, favorite: false, deleted_at: null }; pages.push(page); localStorage.setItem(browserKey, JSON.stringify(pages)); return page as T; }
  if (command === "update_page") { const i = pages.findIndex((p) => p.id === args?.id && !p.deleted_at); if (i < 0) throw new Error("Page not found"); if (pages[i].title !== args?.title || pages[i].content !== args?.content) captureLocalVersion(pages[i]); pages[i] = { ...pages[i], title: args?.title as string, content: args?.content as string, parent_id: ("parentId" in (args ?? {}) ? args?.parentId : args?.parent_id) as string | null ?? null, updated_at: new Date().toISOString() }; localStorage.setItem(browserKey, JSON.stringify(pages)); return pages[i] as T; }
  if (command === "set_page_favorite") { const i = pages.findIndex((p) => p.id === args?.id); if (i < 0) throw new Error("Page not found"); pages[i] = { ...pages[i], favorite: Boolean(args?.favorite) }; localStorage.setItem(browserKey, JSON.stringify(pages)); return pages[i] as T; }
  if (command === "delete_page") { const remove = new Set([String(args?.id)]); let count = 0; while (count !== remove.size) { count = remove.size; pages.forEach((p) => { if (p.parent_id && remove.has(p.parent_id)) remove.add(p.id); }); } const deletedAt = new Date().toISOString(); pages.forEach((p) => { if (remove.has(p.id)) p.deleted_at = deletedAt; }); localStorage.setItem(browserKey, JSON.stringify(pages)); return undefined as T; }
  if (command === "list_trash") return pages.filter((p) => p.deleted_at && (!p.parent_id || !pages.some((parent) => parent.id === p.parent_id && parent.deleted_at))) as T;
  if (command === "restore_page") { const restore = new Set([String(args?.id)]); let count = 0; while (count !== restore.size) { count = restore.size; pages.forEach((p) => { if (p.parent_id && restore.has(p.parent_id) && p.deleted_at) restore.add(p.id); }); } pages.forEach((p) => { if (restore.has(p.id)) p.deleted_at = null; }); localStorage.setItem(browserKey, JSON.stringify(pages)); return undefined as T; }
  if (command === "list_page_versions") return (readLocalHistory()[String(args?.id)] ?? []).slice().reverse() as T;
  if (command === "restore_page_version") { const id = String(args?.id); const version = (readLocalHistory()[id] ?? []).find((item) => item.id === args?.versionId); const i = pages.findIndex((page) => page.id === id && !page.deleted_at); if (!version || i < 0) throw new Error("Version not found"); captureLocalVersion(pages[i], true); pages[i] = { ...pages[i], title: version.title, content: version.content, updated_at: new Date().toISOString() }; localStorage.setItem(browserKey, JSON.stringify(pages)); return pages[i] as T; }
  if (command === "page_history_status") { const all = Object.values(readLocalHistory()).flat(); return { version_count: all.length, storage_bytes: all.reduce((sum, item) => sum + new Blob([item.title, item.content]).size, 0), max_versions: settings().historyMaxVersions, max_bytes: settings().historyMaxBytes } as T; }
  if (command === "set_history_limits") { const history = trimLocalHistory(readLocalHistory(), Number(args?.maxVersions), Number(args?.maxBytes)); localStorage.setItem(localHistoryKey, JSON.stringify(history)); const all = Object.values(history).flat(); return { version_count: all.length, storage_bytes: all.reduce((sum, item) => sum + new Blob([item.title, item.content]).size, 0), max_versions: Number(args?.maxVersions), max_bytes: Number(args?.maxBytes) } as T; }
  throw new Error(`Unsupported command ${command}`);
};


const TrashIcon = () => <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.75 4.25h10.5M6.25 4.25V2.75h3.5v1.5M4.25 4.25l.6 8.4a1 1 0 0 0 1 .93h4.3a1 1 0 0 0 1-.93l.6-8.4"/></svg>;
const FullscreenIcon = () => <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 2.5h-3v3M10.5 2.5h3v3M2.5 10.5v3h3M13.5 10.5v3h-3"/></svg>;
type SlashState = { start: number; index: number; top: number };
type WikiSuggestion = { area: HTMLTextAreaElement; start: number; end: number; query: string; index: number; top: number; left: number };
type PageVersion = { id: string; page_id: string; title: string; content: string; saved_at: string };
type HistoryStatus = { version_count: number; storage_bytes: number; max_versions: number; max_bytes: number };
type NotesSnapshot = { version: number; pages: Page[] | null };
const formatVersionDate = (value: string) => new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`).toLocaleString();
const blocks: [string, string][] = [["Texto", ""], ["Título 1", "# "], ["Título 2", "## "], ["Título 3", "### "], ["Tarefa", "- [ ] "], ["Lista", "- "], ["Lista numerada", "1. "], ["Citação", "> "], ["Código", "```\n\n```"], ["Divisor", "---\n"],
  ["Tabela simples", "| Nome | Detalhes |\n| --- | --- |\n| ‸ | |\n| | |\n"],
  ["Tabela de planejamento", "| Atividade | Responsável | Prazo | Status |\n| --- | --- | --- | --- |\n| ‸ | | | A fazer |\n"],
  ["Tabela de orçamento", "| Item | Qtd | Preço | Total |\n| --- | ---: | ---: | ---: |\n| ‸Item 1 | 1 | 10 | =B1*C1 |\n| Item 2 | 2 | 5 | =B2*C2 |\n| **Total** | | | =soma(D1:D2) |\n"],
  ["Gráfico de barras", "```grafico\ntipo: barras\ntitulo: ‸\nA: 10\nB: 20\nC: 15\n```\n"],
  ["Gráfico de linhas", "```grafico\ntipo: linhas\ntitulo: ‸\nJan: 10\nFev: 14\nMar: 12\nAbr: 18\n```\n"],
  ["Gráfico de barras horizontais", "```grafico\ntipo: barras-h\ntitulo: ‸\nA: 10\nB: 20\nC: 15\n```\n"],
  ["Gráfico de área", "```grafico\ntipo: area\ntitulo: ‸\nJan: 10\nFev: 14\nMar: 12\n```\n"],
  ["Gráfico de pizza", "```grafico\ntipo: pizza\ntitulo: ‸\nA: 50\nB: 30\nC: 20\n```\n"],
  ["Gráfico de rosca", "```grafico\ntipo: rosca\ntitulo: ‸\nA: 50\nB: 30\nC: 20\n```\n"],
  ["Contas", "```calc\n‸valor = 100\ntaxa = 10%\nvalor * (1 + taxa)\n```\n"],
  ["Fórmula", "$$\n‸\\frac{a}{b}\n$$\n"]];
/** Ícone curto, atalho em Markdown e grupo de cada bloco do menu "/". */
const blockMeta = (label: string, value: string): { icon: string; hint: string; group: string } => {
  if (label.startsWith("Tabela")) return { icon: "▦", hint: "", group: "Tabelas" };
  if (label.startsWith("Gráfico")) return { icon: label.includes("pizza") || label.includes("rosca") ? "◔" : label.includes("linhas") || label.includes("área") ? "⟋" : "▥", hint: "", group: "Gráficos" };
  if (label === "Contas") return { icon: "=", hint: "", group: "Matemática" };
  if (label === "Fórmula") return { icon: "∑", hint: "$$", group: "Matemática" };
  const icons: Record<string, string> = { Texto: "Aa", "Título 1": "H1", "Título 2": "H2", "Título 3": "H3", Tarefa: "☐", Lista: "•", "Lista numerada": "1.", Citação: "“", Código: "</>", Divisor: "—" };
  return { icon: icons[label] ?? "·", hint: value.split("\n")[0].trim(), group: "Básicos" };
};
const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const caretTop = (area: HTMLTextAreaElement, position: number) => {
  const mirror = document.createElement("div"); const style = getComputedStyle(area);
  for (const key of ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "padding", "border", "boxSizing", "whiteSpace", "wordWrap"] as const) (mirror.style as unknown as Record<string, string>)[key] = style[key] as string;
  Object.assign(mirror.style, { position: "absolute", visibility: "hidden", width: `${area.clientWidth}px`, whiteSpace: "pre-wrap", overflowWrap: "break-word" });
  mirror.textContent = area.value.slice(0, position); const marker = document.createElement("span"); marker.textContent = "\u200b"; mirror.appendChild(marker);
  document.body.appendChild(mirror); const top = marker.offsetTop + marker.offsetHeight; mirror.remove(); return area.offsetTop + top;
};

/**
 * Diferença por linha: corta o início e o fim iguais e compara só o meio pela maior
 * subsequência comum. Se o meio ainda for grande demais, marca o meio inteiro como
 * alterado (nunca esconde uma mudança) e avisa com `rough`.
 */
function lineDiff(before: string, after: string) {
  const a = before.replace(/\s+$/, "").split("\n"), b = after.replace(/\s+$/, "").split("\n");
  let head = 0; while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0; while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const midA = a.slice(head, a.length - tail), midB = b.slice(head, b.length - tail);
  const changedA = new Array<boolean>(a.length).fill(false), changedB = new Array<boolean>(b.length).fill(false);
  let rough = false;
  if (midA.length * midB.length > 1_000_000) {
    rough = true;
    midA.forEach((_, i) => { changedA[head + i] = true; }); midB.forEach((_, j) => { changedB[head + j] = true; });
  } else {
    const lcs = Array.from({ length: midA.length + 1 }, () => new Uint32Array(midB.length + 1));
    for (let i = midA.length - 1; i >= 0; i--) for (let j = midB.length - 1; j >= 0; j--) lcs[i][j] = midA[i] === midB[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    midA.forEach((_, i) => { changedA[head + i] = true; }); midB.forEach((_, j) => { changedB[head + j] = true; });
    for (let i = 0, j = 0; i < midA.length && j < midB.length;) {
      if (midA[i] === midB[j]) { changedA[head + i++] = false; changedB[head + j++] = false; }
      else if (lcs[i + 1][j] >= lcs[i][j + 1]) i++; else j++;
    }
  }
  return { rough, old: a.map((text, i) => ({ text, changed: changedA[i] })), now: b.map((text, j) => ({ text, changed: changedB[j] })) };
}

export default function App() {
  if (isCaptureWindow) return <QuickCapture/>;
  const theme = resolvedTheme;
  const toggleTheme = () => updateSettings({ theme: theme() === "dark" ? "light" : "dark" });
  const [prefs, setPrefs] = createSignal(false);
  const [pages, setPages] = createSignal<Page[]>([]);
  const [active, setActive] = createSignal<Page | null>(null);
  const [title, setTitle] = createSignal("");
  const [content, setContent] = createSignal("");
  const [templates, setTemplates] = createSignal<PageTemplate[]>(loadTemplates());
  const [templateMenu, setTemplateMenu] = createSignal(false);
  let templateButton: HTMLButtonElement | undefined;
  // O cartão de modelos abre logo abaixo do botão "Modelos" (antes cobria o próprio botão).
  const templateMenuPlace = () => {
    const box = templateButton?.isConnected ? templateButton.getBoundingClientRect() : null;
    return box ? { top: `${Math.round(box.bottom + 4)}px`, left: `${Math.round(box.left)}px` } : {};
  };
  const closeTemplateMenu = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (templateMenu() && !target?.closest?.(".template-menu") && !templateButton?.contains(target)) setTemplateMenu(false);
  };
  document.addEventListener("mousedown", closeTemplateMenu);
  onCleanup(() => document.removeEventListener("mousedown", closeTemplateMenu));
  const [historyOpen, setHistoryOpen] = createSignal(false);
  const [historyVersions, setHistoryVersions] = createSignal<PageVersion[]>([]);
  const [selectedHistoryId, setSelectedHistoryId] = createSignal("");
  const selectedHistory = createMemo(() => historyVersions().find((version) => version.id === selectedHistoryId()) ?? historyVersions()[0]);
  const [query, setQuery] = createSignal("");
  const [status, setStatus] = createSignal("Salvo");
  const [sidebar, setSidebar] = createSignal(true);
  const [fullscreen, setFullscreen] = createSignal(false);
  const toggleFullscreen = async () => {
    try {
      if (isDesktop) {
        const current = getCurrentWindow();
        const next = !(await current.isFullscreen());
        await current.setFullscreen(next);
        setFullscreen(next);
        return;
      }
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      setFullscreen(!!document.fullscreenElement);
    } catch (error) {
      console.error("Não foi possível alternar para tela cheia", error);
    }
  };
  const [mode, setMode] = createSignal<"edit" | "read">(localStorage.getItem("memobot.mode") === "read" ? "read" : "edit");
  const [editorStyle, setEditorStyle] = createSignal<"blocks" | "markdown">(localStorage.getItem("memobot.editorStyle") === "markdown" ? "markdown" : "blocks");
  const toggleMode = () => { const next = mode() === "edit" ? "read" : "edit"; setMode(next); localStorage.setItem("memobot.mode", next); setSlash(null); if (next === "edit") setTimeout(() => (editorStyle() === "blocks" ? document.querySelector<HTMLElement>(".block-editor textarea") : editorRef)?.focus(), 0); };
  const toggleEditorStyle = () => { const next = editorStyle() === "blocks" ? "markdown" : "blocks"; setEditorStyle(next); localStorage.setItem("memobot.editorStyle", next); setSlash(null); setTimeout(() => (next === "blocks" ? document.querySelector<HTMLElement>(".block-editor textarea") : editorRef)?.focus(), 0); };
  const [slash, setSlash] = createSignal<SlashState | null>(null);
  const [wiki, setWiki] = createSignal<WikiSuggestion | null>(null);
  const wikiItems = createMemo(() => {
    const state = wiki(); if (!state) return [];
    const query = normalize(state.query.trim());
    return pages().filter((page) => page.id !== active()?.id && (!query || normalize(page.title).includes(query))).slice(0, 8);
  });
  const syncWiki = (event: InputEvent) => {
    const area = event.target as HTMLTextAreaElement;
    if (!(area instanceof HTMLTextAreaElement) || area.closest(".block-code")) return;
    const cursor = area.selectionStart;
    const match = /\[\[([^\]\n]*)$/.exec(area.value.slice(0, cursor));
    if (!match) { setWiki(null); return; }
    const rect = area.getBoundingClientRect();
    setWiki({ area, start: cursor - match[0].length, end: cursor, query: match[1], index: 0, top: Math.min(window.innerHeight - 280, Math.max(8, rect.top + 44)), left: Math.min(window.innerWidth - 330, rect.left + 8) });
  };
  const insertWikiLink = (page: Page) => {
    const state = wiki(); if (!state) return;
    const label = (page.title || "Sem título").replace(/[\]\n|]/g, " ").trim();
    state.area.setRangeText(`[[${label}|${page.id}]]`, state.start, state.end, "end");
    state.area.focus();
    setWiki(null);
    state.area.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const wikiKeyDown = (event: KeyboardEvent) => {
    const state = wiki(); if (!state) return;
    const items = wikiItems();
    if (event.key === "Escape") { event.preventDefault(); setWiki(null); }
    else if (event.key === "ArrowDown" && items.length) { event.preventDefault(); setWiki({ ...state, index: (state.index + 1) % items.length }); }
    else if (event.key === "ArrowUp" && items.length) { event.preventDefault(); setWiki({ ...state, index: (state.index + items.length - 1) % items.length }); }
    else if (event.key === "Enter" && items.length) { event.preventDefault(); insertWikiLink(items[state.index] ?? items[0]); }
  };
  const backlinks = createMemo(() => {
    const id = active()?.id;
    return id ? pages().filter((page) => page.id !== id && page.content.includes(`|${id}]]`)) : [];
  });
  const slashQuery = () => { const st = slash(); if (!st || !editorRef) return ""; return content().slice(st.start + 1, editorRef.selectionEnd); };
  const slashItems = createMemo(() => { const available = blocks.filter(([label]) => label !== "Título 1"); const q = normalize(slashQuery().trim()); return q ? available.filter(([label]) => normalize(label).split(/\s+/).some((word) => word.startsWith(q)) || normalize(label).startsWith(q)) : available; });
  const [caretTick, setCaretTick] = createSignal(0);
  const [deleteId, setDeleteId] = createSignal<string | null>(null);
  const [trashOpen, setTrashOpen] = createSignal(false);
  const [trashPages, setTrashPages] = createSignal<Page[]>([]);
  const [importPages, setImportPages] = createSignal<ImportedPage[] | null>(null);
  const [importTemplates, setImportTemplates] = createSignal<PageTemplate[]>([]);
  let importInput!: HTMLInputElement;
  let editorRef!: HTMLTextAreaElement;
  const [ctxMenu, setCtxMenu] = createSignal<{ x: number; y: number; editor: HTMLTextAreaElement; onChange: (value: string) => void } | null>(null);
  const showEditorMenu = (event: MouseEvent, editor: HTMLTextAreaElement, onChange: (value: string) => void = (value) => { setContent(value); scheduleSave(); }) => {
    event.preventDefault(); setSlash(null); setCtxMenu({ x: event.clientX, y: event.clientY, editor, onChange });
  };
  const [toast, setToast] = createSignal("");
  let toastTimer: number | undefined;
  const notify = (text: string) => { setToast(text); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => setToast(""), 4000); };
  /** Imagens e arquivos colados ou soltos no editor entram como Markdown na posição do cursor. */
  const insertFiles = async (files: File[]) => {
    if (!editorRef || !files.length) return;
    const at = editorRef.selectionStart; const parts: string[] = [];
    for (const f of files) { try { parts.push(await fileToMarkdown(f)); } catch (e) { notify(e instanceof Error ? e.message : "Não foi possível enviar o arquivo."); } }
    if (!parts.length) return;
    const v = content(); const before = v.slice(0, at); const md = (before && !before.endsWith("\n") ? "\n" : "") + parts.join("\n") + "\n";
    setContent(before + md + v.slice(editorRef.selectionEnd)); scheduleSave();
    setTimeout(() => { editorRef.focus(); editorRef.setSelectionRange(at + md.length, at + md.length); }, 0);
  };
  onCleanup(interceptDownloads(notify));
  /* Confirmação dentro do app. window.confirm não serve: no app desktop ele devolve uma Promise (sempre
     verdadeira) e a ação seguia sem perguntar. */
  type Question = { title: string; text: string; action: string; resolve: (yes: boolean) => void };
  const [question, setQuestion] = createSignal<Question | null>(null);
  const confirmAction = (title: string, text: string, action: string) => new Promise<boolean>((resolve) => { question()?.resolve(false); setQuestion({ title, text, action, resolve }); });
  const answer = (yes: boolean) => { const current = question(); setQuestion(null); current?.resolve(yes); };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingSave: Promise<void> | undefined;
  let notesDataVersion: number | undefined;
  let checkingNotes = false;
  let initialized = false;

  /* Mantém a mesma referência das páginas que não mudaram: assim salvar ou sincronizar não redesenha a árvore
     inteira da barra lateral (era o "recarregando" a cada salvamento). */
  const samePage = (a: Page, b: Page) => a.title === b.title && a.content === b.content && a.updated_at === b.updated_at && a.parent_id === b.parent_id && a.favorite === b.favorite && a.deleted_at === b.deleted_at;
  const mergePages = (all: Page[]) => {
    const old = new Map(pages().map((page) => [page.id, page]));
    const merged = all.map((page) => { const prev = old.get(page.id); return prev && samePage(prev, page) ? prev : page; });
    const current = pages();
    if (merged.length === current.length && merged.every((page, i) => page === current[i])) return current;
    setPages(merged); return merged;
  };
  const refresh = async () => mergePages(await call<Page[]>("list_pages"));
  const save = (): Promise<void> => {
    if (pendingSave) return pendingSave;
    const page = active(); if (!page) return Promise.resolve();
    const edited = { id: page.id, title: title(), content: content(), parentId: page.parent_id };
    if (page.title === edited.title && page.content === edited.content) { setStatus("Salvo"); return Promise.resolve(); }
    setStatus("Salvando…");
    pendingSave = (async () => {
      try {
        const next = await call<Page>("update_page", edited);
        setActive(next);
        if (isDesktop && next.title !== page.title) await refresh();
        else setPages((all) => all.map((item) => item.id === next.id
          ? samePage(item, next) ? item : next
          : item));
        if (!timer) {
          if (title() !== edited.title || content() !== edited.content) scheduleSave();
          else setStatus("Salvo");
        }
      } catch { setStatus("Não foi possível salvar"); }
      finally { pendingSave = undefined; }
    })();
    return pendingSave;
  };
  /* Título único da página, como no Notion: quebra linha sozinho, Enter ou ↓ no fim descem para o corpo. */
  const fitTitle = (el: HTMLTextAreaElement) => requestAnimationFrame(() => { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; });
  const titleKeyDown = (event: KeyboardEvent) => {
    const el = event.currentTarget as HTMLTextAreaElement;
    const atEnd = el.selectionStart === el.value.length;
    if ((event.key === "Enter" && !event.isComposing) || (event.key === "ArrowDown" && atEnd)) {
      event.preventDefault();
      const body = document.querySelector<HTMLTextAreaElement>(".block-editor textarea, .content-input");
      body?.focus(); body?.setSelectionRange(0, 0);
    }
  };
  createEffect(() => { title(); active(); const el = document.querySelector<HTMLTextAreaElement>(".title-input"); if (el) fitTitle(el); });
  // Animações suaves: a página entra com fade ao trocar de página ou entre Editar/Ler.
  // Compara o id: salvar troca o objeto da página ativa e não deve animar nada.
  let shownKey = "";
  createEffect(() => {
    const key = active() ? `${active()!.id}:${mode()}` : "";
    if (key === shownKey) return;
    const first = !shownKey; shownKey = key;
    if (key && !first) requestAnimationFrame(() => enter(document.querySelector(".workspace .editor")));
  });
  onMount(() => { const refit = () => { const el = document.querySelector<HTMLTextAreaElement>(".title-input"); if (el) fitTitle(el); }; addEventListener("resize", refit); onCleanup(() => removeEventListener("resize", refit)); });
  const flush = async () => {
    for (;;) {
      if (timer) { clearTimeout(timer); timer = undefined; void save(); }
      if (pendingSave) { await pendingSave; if (status() !== "Salvo" && status() !== "Não foi possível salvar") continue; }
      if (status() === "Alterações pendentes") { await save(); continue; }
      if (status() === "Salvando…") { await save(); continue; }
      return status() === "Salvo";
    }
  };
  let backupInFlight = false;
  const backupNow = async () => {
    if (!isDesktop) throw new Error("Backup automático está disponível no app desktop.");
    const folder = settings().backupFolder;
    if (!folder) throw new Error("Escolha uma pasta de destino nas Configurações → Backup.");
    if (active() && !(await flush())) throw new Error("Salve a página aberta antes do backup.");
    if (backupInFlight) return;
    backupInFlight = true;
    try {
      const draft = await invoke<{ id: string; created_at: number; pages: { page: Page; cover: { src: string; y: number } | null }[] }>("begin_backup", { folder });
      const markdown = await exportBackupMarkdown(draft.pages.map(({ page, cover }) => ({ ...page, cover })), templates());
      const path = await invoke<string>("finish_backup", { id: draft.id, markdown, retention: settings().backupRetention });
      const timestamp = Date.now();
      localStorage.setItem("memobot.backupLast", String(timestamp));
      const status = `Último backup: ${new Date(timestamp).toLocaleString()}`;
      localStorage.setItem("memobot.backupStatus", status);
      window.dispatchEvent(new CustomEvent("memobot:backup-status", { detail: status }));
      notify(`Backup salvo em ${path}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const status = `Falha no backup: ${message}`;
      localStorage.setItem("memobot.backupStatus", status);
      window.dispatchEvent(new CustomEvent("memobot:backup-status", { detail: status }));
      throw error;
    } finally {
      backupInFlight = false;
    }
  };
  const checkScheduledBackup = () => {
    const pref = settings();
    if (!isDesktop || !pref.backupFolder || pref.backupIntervalHours <= 0 || backupInFlight) return;
    const last = Number(localStorage.getItem("memobot.backupLast") || 0);
    if (Date.now() - last >= pref.backupIntervalHours * 60 * 60 * 1000) void backupNow().catch(() => undefined);
  };
  const restoreBackup = async (file: File): Promise<boolean> => {
    if (!(await flush())) throw new Error("Salve a página aberta antes de restaurar.");
    const source = await file.text();
    if (!source.startsWith("<!-- memobot-backup:1 -->")) throw new Error("Escolha o arquivo memobot-export.md de um backup completo.");
    if (!(await confirmAction("Restaurar este backup?", "As páginas que também estão no backup voltam ao texto e ao título guardados nele. As que faltam são recriadas.", "Restaurar backup"))) return false;
    const assetManifest = source.match(/<!-- memobot-assets:([^>]+) -->/)?.[1];
    if (!assetManifest) throw new Error("Backup sem manifesto de anexos.");
    await restoreAllAssets(decodeURIComponent(assetManifest));
    const parsed = await parseMarkdown(file);
    const incoming = parsed.pages;
    const available = await call<Page[]>("list_pages");
    const trash = await call<Page[]>("list_trash");
    const known = new Map(available.map((page) => [page.id, page]));
    const pending = [...incoming];
    let count = 0;
    while (pending.length) {
      const index = pending.findIndex((page) => !page.parent_id || known.has(page.parent_id) || !pending.some((other) => other.id === page.parent_id));
      const [page] = pending.splice(index < 0 ? 0 : index, 1);
      if (trash.some((item) => item.id === page.id)) await call("restore_page", { id: page.id });
      if (known.has(page.id) || trash.some((item) => item.id === page.id)) {
        await call<Page>("update_page", { id: page.id, title: page.title, content: page.content, parentId: page.parent_id });
      } else {
        await call<Page>("import_page", { id: page.id, title: page.title, content: page.content, parentId: known.has(page.parent_id ?? "") ? page.parent_id : null });
      }
      await call("set_page_favorite", { id: page.id, favorite: page.favorite });
      await setCover(page.id, page.cover);
      known.set(page.id, { ...page, updated_at: new Date().toISOString(), deleted_at: null });
      count += 1;
    }
    if (parsed.templates.length) { const merged = mergeTemplates(templates(), parsed.templates); setTemplates(merged); saveTemplates(merged); }
    const restored = await refresh();
    // A página aberta também pode ter sido substituída: sem isto, a próxima tecla gravaria o texto antigo por cima.
    const open = restored.find((page) => page.id === active()?.id);
    if (open) { setActive(open); setTitle(open.title); setContent(open.content); }
    notify(`Backup restaurado: ${count} página(s).`);
    return true;
  };
  const choose = async (page: Page) => { if (!(await flush())) return; setWiki(null); if (!page.content.trim()) setMode("edit"); setActive(page); setTitle(page.title); setContent(page.content); localStorage.setItem("memobot.lastPage", page.id); };
  /* Persistência silenciosa após a pausa de digitação; nenhuma indicação muda a cada tecla. */
  const scheduleSave = () => { if (status() === "Salvo" || status() === "Salvando…") setStatus("Alterações pendentes"); clearTimeout(timer); timer = setTimeout(() => { timer = undefined; void save(); }, 1500); };
  const create = async (parentId: string | null = null) => { if (!(await flush())) return; setWiki(null); const page = await call<Page>("create_page", { title: "", parentId }); await refresh(); setMode("edit"); setActive(page); setTitle(page.title); setContent(""); localStorage.setItem("memobot.lastPage", page.id); setTimeout(() => document.querySelector<HTMLTextAreaElement>(".title-input")?.focus(), 0); };
  const createFromTemplate = async (template: PageTemplate) => {
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const dateTitle = template.id === "daily" ? `Diário · ${new Intl.DateTimeFormat(navigator.language, { dateStyle: "long" }).format(now)}` : "";
    setTemplateMenu(false);
    if (template.id === "daily") {
      const storageKey = `memobot.daily.${dateKey}`;
      let existing = pages().find((page) => page.id === localStorage.getItem(storageKey)) ?? pages().find((page) => page.title === dateTitle);
      if (!existing) {
        const trashed = (await call<Page[]>("list_trash")).find((page) => page.id === localStorage.getItem(storageKey));
        if (trashed) { await call("restore_page", { id: trashed.id }); await refresh(); existing = pages().find((page) => page.id === trashed.id); }
      }
      if (existing) { localStorage.setItem(storageKey, existing.id); await choose(existing); return; }
    }
    if (!(await flush())) return;
    const page = await call<Page>("create_page", { title: dateTitle || template.title, content: template.content, parentId: null });
    if (template.id === "daily") localStorage.setItem(`memobot.daily.${dateKey}`, page.id);
    await refresh(); setMode("edit"); setActive(page); setTitle(page.title); setContent(page.content); localStorage.setItem("memobot.lastPage", page.id);
    setTimeout(() => document.querySelector<HTMLTextAreaElement>(".title-input")?.focus(), 0);
  };
  const openHistory = async () => {
    const page = active(); if (!page || !(await flush())) return;
    try {
      const versions = await call<PageVersion[]>("list_page_versions", { id: page.id });
      setHistoryVersions(versions); setSelectedHistoryId(versions[0]?.id ?? ""); setHistoryOpen(true);
    } catch (error) { notify(error instanceof Error ? error.message : "Não foi possível abrir o histórico."); }
  };
  const restoreHistory = async () => {
    const page = active(); const version = selectedHistory();
    if (!page || !version || !(await confirmAction("Restaurar esta versão?", `A página volta a ser como era em ${formatVersionDate(version.saved_at)}. O texto atual fica guardado no histórico.`, "Restaurar versão"))) return;
    if (!(await flush())) return;
    try {
      const restored = await call<Page>("restore_page_version", { id: page.id, versionId: version.id });
      setActive(restored); setTitle(restored.title); setContent(restored.content); setPages((all) => all.map((item) => item.id === restored.id ? restored : item)); setStatus("Salvo");
      setHistoryVersions(await call<PageVersion[]>("list_page_versions", { id: page.id })); notify("Versão restaurada."); setHistoryOpen(false);
    } catch (error) { notify(error instanceof Error ? error.message : "Não foi possível restaurar a versão."); }
  };
  const move = async (id: string, parentId: string | null) => {
    const isActive = active()?.id === id;
    if (isActive && !(await flush())) return;
    const page = pages().find((p) => p.id === id); if (!page) return;
    try {
      const next = await call<Page>("update_page", { id, title: isActive ? title() : page.title, content: isActive ? content() : page.content, parentId });
      if (isActive) setActive(next);
      await refresh();
    } catch { setStatus("Não foi possível salvar"); }
  };
  const setFavorite = async (id: string, favorite: boolean) => {
    try {
      const next = await call<Page>("set_page_favorite", { id, favorite });
      setPages((all) => all.map((page) => page.id === id ? { ...page, favorite: next.favorite } : page));
      setActive((page) => page?.id === id ? { ...page, favorite: next.favorite } : page);
    } catch { setStatus("Não foi possível salvar"); }
  };
  const remove = async () => {
    const id = deleteId(); if (!id) return;
    let current = active(); let removesActive = false;
    while (current) { if (current.id === id) { removesActive = true; break; } current = pages().find((page) => page.id === current?.parent_id) ?? null; }
    if (removesActive && !(await flush())) return;
    await call("delete_page", { id }); setDeleteId(null); await refresh();
    const selected = active(); if (selected && !pages().some((p) => p.id === selected.id)) { setActive(null); setTitle(""); setContent(""); localStorage.removeItem("memobot.lastPage"); }
  };
  const openTrash = async () => { setTrashPages(await call<Page[]>("list_trash")); setTrashOpen(true); };
  const restore = async (page: Page) => { await call("restore_page", { id: page.id }); await refresh(); setTrashPages(await call<Page[]>("list_trash")); };
  const exportSpace = async () => {
    if (!(await flush())) return;
    try {
      const all = await call<Page[]>("list_pages");
      const pagesWithCovers = await Promise.all(all.map(async (page) => ({ ...page, cover: await getCover(page.id) })));
      if (await downloadMarkdown(await exportMarkdown(pagesWithCovers, templates()), "memobot-export.md")) notify("Páginas exportadas em Markdown.");
    } catch (error) { notify(typeof error === "string" ? error : error instanceof Error ? error.message : "Não foi possível exportar."); }
  };
  const exportCurrentPage = async () => {
    const current = active(); if (!current || !(await flush())) return;
    try {
      const all = await call<Page[]>("list_pages");
      const included = new Set([current.id]); let changed = true;
      while (changed) { changed = false; all.forEach((page) => { if (page.parent_id && included.has(page.parent_id) && !included.has(page.id)) { included.add(page.id); changed = true; } }); }
      const branch = all.filter((page) => included.has(page.id));
      const pagesWithCovers = await Promise.all(branch.map(async (page) => ({ ...page, cover: await getCover(page.id) })));
      const filename = (current.title || "pagina").replace(/[\\/:*?"<>|]/g, "-").trim() || "pagina";
      if (await downloadMarkdown(await exportMarkdown(pagesWithCovers), `${filename}.md`)) notify("Página exportada com subpáginas.");
    } catch (error) { notify(typeof error === "string" ? error : error instanceof Error ? error.message : "Não foi possível exportar."); }
  };
  const chooseMarkdown = async (files: FileList | null) => {
    if (!files?.length) return;
    setImportTemplates([]);
    try {
      const parsed: ImportedMarkdown[] = await Promise.all([...files].filter((file) => file.name.toLowerCase().endsWith(".md") || file.type === "text/markdown" || file.type === "text/plain").map(parseMarkdown));
      const imported = parsed.flatMap((document) => document.pages);
      setImportTemplates(parsed.flatMap((document) => document.templates));
      if (!imported.length) throw new Error("Escolha um ou mais arquivos Markdown.");
      setImportPages(imported);
    } catch (error) { notify(error instanceof Error ? error.message : "Não foi possível importar."); }
    finally { if (importInput) importInput.value = ""; }
  };
  const confirmImport = async () => {
    const incoming = importPages(); if (!incoming?.length) return;
    if (!(await flush())) return;
    const oldIds = new Set(incoming.map((page) => page.id));
    const pending = [...incoming]; const ids = new Map<string, string>();
    const titles = new Set(pages().map((page) => page.title.trim().toLocaleLowerCase()));
    try {
      while (pending.length) {
        let index = pending.findIndex((page) => !page.parent_id || ids.has(page.parent_id) || !oldIds.has(page.parent_id));
        if (index < 0) index = 0;
        const page = pending.splice(index, 1)[0];
        let nextTitle = page.title.trim() || "Sem título";
        if (titles.has(nextTitle.toLocaleLowerCase())) {
          const base = `${nextTitle} (importado)`; nextTitle = base; let suffix = 2;
          while (titles.has(nextTitle.toLocaleLowerCase())) nextTitle = `${base} ${suffix++}`;
        }
        titles.add(nextTitle.toLocaleLowerCase());
        const parentId = page.parent_id ? ids.get(page.parent_id) ?? null : null;
        const created = await call<Page>("import_page", { id: page.id, title: nextTitle, parentId, content: page.content });
        ids.set(page.id, created.id);
        if (page.favorite) await call("set_page_favorite", { id: created.id, favorite: true });
        if (page.cover) await setCover(created.id, page.cover);
      }
      const templatesToImport = importTemplates();
      if (templatesToImport.length) { const merged = mergeTemplates(templates(), templatesToImport); setTemplates(merged); saveTemplates(merged); }
      setImportPages(null); setImportTemplates([]); await refresh(); notify(`Importadas ${incoming.length} páginas${templatesToImport.length ? ` e ${templatesToImport.length} modelos` : ""}.`);
    } catch (error) { notify(`Importação parcial. ${error instanceof Error ? error.message : "Tente novamente."}`); await refresh(); }
  };
  const filtered = createMemo(() => { const q = query().trim().toLowerCase(); return q ? pages().filter((p) => `${p.title} ${p.content}`.toLowerCase().includes(q)) : pages(); });
  const tree = createMemo(() => {
    const all = filtered();
    const visibleIds = new Set(all.map((page) => page.id));
    const children = new Map<string | null, Page[]>();
    for (const page of all) {
      const parent = page.parent_id && visibleIds.has(page.parent_id) ? page.parent_id : null;
      const siblings = children.get(parent);
      if (siblings) siblings.push(page);
      else children.set(parent, [page]);
    }
    return children;
  });
  const addMarkdown = (event: KeyboardEvent) => {
    if (event.isComposing || event.keyCode === 229) return;
    const st = slash();
    if (st) {
      const items = slashItems();
      if (event.key === "Escape") { event.preventDefault(); setSlash(null); return; }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); if (items.length) { setSlash({ ...st, index: (st.index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length }); revealSlash(); } return; }
      if (event.key === "Enter" || event.key === "Tab") { if (items.length) { event.preventDefault(); applySlash(items[Math.min(st.index, items.length - 1)][1]); return; } setSlash(null); }
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      clearTimeout(timer);
      timer = undefined;
      void save();
    }
    const editor = event.currentTarget as HTMLTextAreaElement;
    const value = content();
    const cursor = editor.selectionStart;
    const lineStart = value.lastIndexOf("\n", cursor - 1) + 1;
    const lineEnd = value.indexOf("\n", cursor) < 0 ? value.length : value.indexOf("\n", cursor);
    const lineBefore = value.slice(lineStart, cursor);
    const line = value.slice(lineStart, lineEnd);
    const replaceLine = (text: string, offset = text.length) => { const next = value.slice(0, lineStart) + text + value.slice(lineEnd); setContent(next); scheduleSave(); requestAnimationFrame(() => { editor.focus(); editor.setSelectionRange(lineStart + offset, lineStart + offset); }); };
    if (event.key === "/" && line.trim() === "" && cursor === editor.selectionEnd) { setSlash({ start: cursor, index: 0, top: caretTop(editor, cursor) }); setTimeout(() => document.querySelector(".slash-menu")?.scrollIntoView({ block: "nearest" }), 0); return; }
    if ((event.key === "Enter" || event.key === "Backspace") && (event.metaKey || event.ctrlKey || event.altKey)) return;
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && value.slice(0, cursor).split("```").length % 2 === 0) { event.preventDefault(); setContent(value.slice(0, cursor) + "\n```" + value.slice(cursor)); scheduleSave(); return; }
    if (event.key === "Enter" && cursor === lineEnd) {
      const listPrefix = line.match(/^\s*(- \[ \] |- \[x\] |- |\* |\+ |\d+\. )/i)?.[0];
      if (listPrefix) {
        event.preventDefault();
        if (line.trim() === listPrefix.trim()) { replaceLine(""); return; }
        const numbered = listPrefix.match(/^(\s*)(\d+)\. /);
        const nextPrefix = numbered ? `${numbered[1]}${Number(numbered[2]) + 1}. ` : listPrefix;
        const next = value.slice(0, cursor) + "\n" + nextPrefix + value.slice(cursor);
        setContent(next); scheduleSave(); requestAnimationFrame(() => { editor.focus(); editor.setSelectionRange(cursor + nextPrefix.length + 1, cursor + nextPrefix.length + 1); }); return;
      }
    }
    if (event.key === "Backspace" && cursor === lineStart && cursor === editor.selectionEnd) {
      const marker = line.match(/^\s*(#{1,3} |[-*+] |\d+\. |> |- \[[ xX]\] )/);
      if (marker) { event.preventDefault(); replaceLine(line.slice(marker[0].length), 0); return; }
      if (lineStart > 0) { event.preventDefault(); const previousEnd = lineStart - 1; const next = value.slice(0, previousEnd) + line + value.slice(lineEnd); setContent(next); scheduleSave(); requestAnimationFrame(() => { editor.focus(); editor.setSelectionRange(previousEnd, previousEnd); }); return; }
    }
    if (event.altKey && !event.metaKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault(); const lines = value.split("\n"); const current = value.slice(0, cursor).split("\n").length - 1; const other = current + (event.key === "ArrowUp" ? -1 : 1); if (other < 0 || other >= lines.length) return; [lines[current], lines[other]] = [lines[other], lines[current]]; setContent(lines.join("\n")); scheduleSave(); const offset = lines.slice(0, other).join("\n").length + (other ? 1 : 0) + Math.min(cursor - lineStart, lines[other].length); requestAnimationFrame(() => { editor.focus(); editor.setSelectionRange(offset, offset); }); return;
    }
    if (event.key === " " && cursor === lineStart + lineBefore.length) {
      const replacements: Record<string, string> = { "#": "# ", "##": "## ", "###": "### ", "-": "- ", "1.": "1. ", "[]": "- [ ] ", ">": "> ", "---": "---\n", "```": "```\n\n```" };
      if (replacements[lineBefore]) { event.preventDefault(); replaceLine(replacements[lineBefore], lineBefore === "```" ? 4 : undefined); }
    }
  };

  const applySlash = (markdown: string) => {
    const st = slash(); setSlash(null); if (!st) return;
    const value = content(); const end = Math.max(editorRef?.selectionEnd ?? st.start + 1, st.start + 1);
    const marker = markdown.indexOf("‸"); const text = markdown.replace("‸", "");
    const next = value.slice(0, st.start) + text + value.slice(end); setContent(next); scheduleSave();
    const caret = st.start + (marker >= 0 ? marker : text.startsWith("```") ? 4 : text.length);
    setTimeout(() => { editorRef?.focus(); editorRef?.setSelectionRange(caret, caret); }, 0);
  };
  const revealSlash = () => setTimeout(() => document.querySelector(".slash-menu button.selected")?.scrollIntoView({ block: "nearest" }), 0);
  const syncSlash = () => { const st = slash(); if (!st || !editorRef) return; const value = content(); const pos = editorRef.selectionEnd; const typed = value.slice(st.start + 1, pos); if (value[st.start] !== "/" || pos <= st.start || /[\s]/.test(typed) || typed.length > 20) setSlash(null); else { if (st.index >= slashItems().length) setSlash({ ...st, index: 0 }); setCaretTick((n) => n + 1); } };
  createEffect(() => { content(); active(); settings(); requestAnimationFrame(() => { if (!editorRef) return; editorRef.style.height = "auto"; editorRef.style.height = `${editorRef.scrollHeight}px`; }); });
  const retrySave = () => { if (timer) { clearTimeout(timer); timer = undefined; } void save(); };

  const checkExternalNotes = async () => {
    if (!initialized || checkingNotes || status() !== "Salvo" || document.visibilityState !== "visible") return;
    checkingNotes = true;
    const selected = active();
    const previousPages = pages();
    const editorUnchanged = () => active() === selected && pages() === previousPages && status() === "Salvo";
    try {
      const { version, pages: all } = await call<NotesSnapshot>("sync_notes", { knownVersion: notesDataVersion });
      if (!all || !editorUnchanged()) return;
      notesDataVersion = version;
      mergePages(all);
      if (!selected) return;
      const latest = all.find((page) => page.id === selected.id);
      if (!latest) {
        setActive(null); setTitle(""); setContent("");
        localStorage.removeItem("memobot.lastPage");
      } else if (latest.updated_at !== selected.updated_at || latest.content !== selected.content ||
                 latest.title !== selected.title || latest.parent_id !== selected.parent_id) {
        setActive(latest); setTitle(latest.title); setContent(latest.content);
      }
    } catch {
      // Recheck on the next interval after a transient database error.
    } finally {
      checkingNotes = false;
    }
  };

  onMount(() => {
    if (!localStorage.getItem("memobot.templates")) saveTemplates(templates());
    if (isDesktop) void invoke("set_capture_shortcut", { shortcut: settings().quickCaptureShortcut, enabled: settings().quickCaptureEnabled }).catch(() => notify("Atalho global indisponível. Confira Configurações → Captura rápida."));
    const backupScheduler = window.setInterval(checkScheduledBackup, 5 * 60 * 1000);
    checkScheduledBackup();
    onCleanup(() => window.clearInterval(backupScheduler));
    void (async () => {
      let all: Page[];
      if (isDesktop) {
        const snapshot = await call<NotesSnapshot>("sync_notes").catch(() => null);
        if (snapshot) {
          notesDataVersion = snapshot.version;
          all = snapshot.pages ?? [];
          setPages(all);
        } else {
          all = await refresh();
        }
      } else {
        all = await refresh();
      }
      const last = localStorage.getItem("memobot.lastPage");
      const page = all.find((item) => item.id === last);
      if (page && !active()) { setActive(page); setTitle(page.title); setContent(page.content); }
      initialized = true;
    })();
    const keyboard = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "e" && active()) { event.preventDefault(); toggleMode(); } if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n") { event.preventDefault(); if (event.shiftKey) setTemplateMenu((value) => !value); else void create(); } if (event.key === "Escape") setTemplateMenu(false); if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); document.querySelector<HTMLInputElement>(".search input")?.focus(); } if ((event.metaKey || event.ctrlKey) && event.key === "\\") { event.preventDefault(); setSidebar((v) => !v); } if ((event.metaKey || event.ctrlKey) && event.key === ",") { event.preventDefault(); setPrefs((v) => !v); } if ((event.metaKey && event.ctrlKey && event.key.toLowerCase() === "f") || (event.key === "F11" && !event.metaKey && !event.ctrlKey)) { event.preventDefault(); void toggleFullscreen(); } };
    window.addEventListener("keydown", keyboard);
    const fullscreenChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", fullscreenChange);
    let removeResizeListener: (() => void) | undefined;
    if (isDesktop) {
      void getCurrentWindow().isFullscreen().then(setFullscreen);
      // O botão verde e o menu Janela também alternam a tela cheia.
      void getCurrentWindow().onResized(() => { void getCurrentWindow().isFullscreen().then(setFullscreen); }).then((unlisten) => { removeResizeListener = unlisten; });
    }
    // Ao sair da janela (trocar de app, Dock → Encerrar), salva já, sem esperar a pausa de digitação.
    const saveNow = () => { if (timer) void flush(); };
    window.addEventListener("blur", saveNow);
    let removeCloseListener: (() => void) | undefined;
    if (isDesktop) void getCurrentWindow().onCloseRequested(async (event) => { if (status() === "Salvo") return; event.preventDefault(); if ((await flush()) || (await confirmAction("Sair sem salvar?", "Não foi possível gravar as últimas mudanças desta página. Se sair agora, elas se perdem.", "Sair sem salvar"))) await getCurrentWindow().destroy(); }).then((unlisten) => { removeCloseListener = unlisten; });
    const external = isDesktop ? setInterval(() => void checkExternalNotes(), 10000) : undefined;
    onCleanup(() => { window.removeEventListener("keydown", keyboard); document.removeEventListener("fullscreenchange", fullscreenChange); window.removeEventListener("blur", saveNow); removeResizeListener?.(); clearInterval(external); if (timer) clearTimeout(timer); removeCloseListener?.(); });
  });

  return <main class={`shell ${isDesktop ? "desktop" : ""} ${fullscreen() ? "fullscreen" : ""} ${!sidebar() ? "sidebar-hidden" : ""}`}>
    <Show when={sidebar()}><aside class="sidebar"><div class="brand" data-tauri-drag-region="deep"><span class="brand-mark"><Mascot size={20}/></span><span class="brand-name">Memobot</span><button class="icon-button" title="Recolher (⌘\\)" aria-label="Recolher barra lateral" onClick={() => setSidebar(false)}><Icon name="collapse" size={16}/></button></div><label class="search"><span class="search-icon"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7" r="4.75"/><path d="m10.5 10.5 3.5 3.5" stroke-linecap="round"/></svg></span><input value={query()} onInput={(e) => setQuery(e.currentTarget.value)} placeholder="Buscar" aria-label="Buscar páginas"/><kbd>⌘K</kbd></label><button class="side-item" onClick={() => void create()}><span class="side-icon"><Icon name="plus" size={16}/></span>Nova página</button><button ref={templateButton} class="side-item" aria-haspopup="listbox" aria-expanded={templateMenu()} onClick={() => setTemplateMenu((value) => !value)} title="Criar página a partir de um modelo (⌘⇧N)"><span class="side-icon"><Icon name="template" size={16}/></span>Modelos <kbd>⌘⇧N</kbd></button><div class="nav-caption"><span>Páginas</span><button class="tiny" title="Nova página (⌘N)" aria-label="Nova página" onClick={() => void create()}><Icon name="plus" size={14}/></button></div><nav><FileTree pages={tree()} all={pages()} activeId={active()?.id} filtering={!!query().trim()} choose={choose} remove={setDeleteId} add={create} move={(id, parentId) => void move(id, parentId)} setFavorite={(id, favorite) => void setFavorite(id, favorite)}/></nav><div class="sidebar-footer"><OptionsBall dark={theme() === "dark"} hasPage={!!active()} toggleTheme={toggleTheme} openTrash={() => void openTrash()} importMarkdown={() => importInput.click()} exportPage={() => void exportCurrentPage()} exportSpace={() => void exportSpace()} openSettings={() => setPrefs(true)}/></div><input ref={importInput} type="file" accept=".md,text/markdown,text/plain" multiple hidden onChange={(event) => void chooseMarkdown(event.currentTarget.files)}/></aside></Show><Show when={templateMenu()}><div class="template-menu" role="listbox" aria-label="Modelos de página" style={templateMenuPlace()}><strong>Nova página de modelo</strong><For each={templates()}>{(template) => <button role="option" onClick={() => void createFromTemplate(template)}><Icon name={template.id === "daily" ? "calendar" : template.id === "meeting" ? "people" : template.id === "study" ? "book" : "page"} size={16}/>{template.title}</button>}</For></div></Show>
    <section class="workspace"><header class="topbar" data-tauri-drag-region><Show when={!sidebar()}><button class="icon-button" title="Expandir (⌘\\)" aria-label="Expandir barra lateral" onClick={() => setSidebar(true)}><Icon name="sidebar" size={16}/></button></Show><div class="crumb" data-tauri-drag-region>{active() ? <span class="crumb-title" data-tauri-drag-region>{title() || "Sem título"}</span> : null}</div><div class="top-actions"><button class="icon-button fullscreen-toggle" title={fullscreen() ? "Sair da tela cheia (⌃⌘F)" : "Tela cheia (⌃⌘F)"} aria-label={fullscreen() ? "Sair da tela cheia" : "Entrar em tela cheia"} aria-pressed={fullscreen()} onClick={() => void toggleFullscreen()}><FullscreenIcon/></button><Show when={status() === "Não foi possível salvar"}><button class="save-error" role="alert" onClick={retrySave}>⚠ Não salvo · Tentar de novo</button></Show><Show when={active() && mode() === "edit"}><button class="mode-toggle" title="Alternar modo de edição" aria-label={editorStyle() === "blocks" ? "Alternar para Markdown" : "Alternar para blocos"} onClick={toggleEditorStyle}>{editorStyle() === "blocks" ? "Markdown" : "Blocos"}</button></Show><Show when={active()}><button class="mode-toggle" title={mode() === "edit" ? "Ver formatado (⌘E)" : "Editar (⌘E)"} aria-pressed={mode() === "read"} onClick={toggleMode}>{mode() === "edit" ? "Ler" : "Editar"}</button></Show><Show when={active()}><button class="icon-button" title="Histórico de versões" aria-label="Histórico de versões" onClick={() => void openHistory()}><Icon name="history" size={16}/></button></Show><Show when={active()}><button class="icon-button" title="Excluir página" aria-label="Excluir página" onClick={() => setDeleteId(active()!.id)}><TrashIcon/></button></Show></div></header>
      <Show when={active()} fallback={<div class="empty"><div class="empty-inner"><Mascot size={88} lines class="empty-mascot"/><button class="ghost strong" onClick={() => void create()}><Icon name="plus" size={15}/>Nova página <kbd>⌘N</kbd></button></div></div>}>
        <PageCover pageId={active()!.id}/><article class="editor" onInput={(event) => syncWiki(event as InputEvent)} onKeyDown={wikiKeyDown}><textarea class="title-input" rows={1} ref={fitTitle} value={title()} onInput={(e) => { const v = e.currentTarget.value.replace(/\n/g, " "); if (v !== e.currentTarget.value) e.currentTarget.value = v; setTitle(v); scheduleSave(); fitTitle(e.currentTarget); }} onKeyDown={titleKeyDown} placeholder="Sem título" aria-label="Título da página"/><Show when={mode() === "edit" && editorStyle() === "markdown" && slash()}>{(st) => { void caretTick(); return <div class="slash-menu" role="listbox" aria-label="Blocos" style={{ top: `${st().top + 6}px` }}><Show when={slashQuery()}><strong>Blocos · {slashQuery()}</strong></Show><For each={slashItems()} fallback={<p class="slash-empty">Nenhum bloco</p>}>{([label, value], i) => { const meta = blockMeta(label, value); const prev = () => (i() > 0 ? blockMeta(...slashItems()[i() - 1]).group : ""); return <><Show when={!slashQuery() && prev() !== meta.group}><div class="slash-group">{meta.group}</div></Show><button role="option" aria-selected={i() === Math.min(st().index, slashItems().length - 1)} classList={{ selected: i() === Math.min(st().index, slashItems().length - 1) }} onMouseMove={() => { if (st().index !== i()) setSlash({ ...st(), index: i() }); }} onMouseDown={(e) => e.preventDefault()} onClick={() => applySlash(value)}><span class="slash-icon" aria-hidden="true">{meta.icon}</span><span class="slash-label">{label}</span><Show when={meta.hint}><kbd>{meta.hint}</kbd></Show></button></>; }}</For></div>; }}</Show><Show when={mode() === "edit"} fallback={<Reader content={content()} pages={pages()} onNavigate={(id) => { const page = pages().find((item) => item.id === id); if (page) void choose(page); }} onChange={(next) => { setContent(next); scheduleSave(); }} onEdit={toggleMode}/>}>{editorStyle() === "blocks" ? <BlockEditor value={content()} onChange={(next) => { setContent(next); scheduleSave(); }} onContextMenu={showEditorMenu} onError={notify}/> : <textarea ref={editorRef} class="content-input" onContextMenu={(e) => showEditorMenu(e, e.currentTarget)} onPaste={(e) => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { e.preventDefault(); void insertFiles(files); } }} onDragOver={(e) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); }} onDrop={(e) => { const files = [...(e.dataTransfer?.files ?? [])]; if (files.length) { e.preventDefault(); void insertFiles(files); } }} value={content()} onInput={(e) => { setContent(e.currentTarget.value); scheduleSave(); syncSlash(); }} onKeyDown={addMarkdown} onClick={() => setSlash(null)} onBlur={() => setSlash(null)} placeholder="Digite / para blocos" aria-label="Conteúdo da página" spellcheck={settings().spellcheck}/>}</Show><Show when={wiki()}>{(state) => <div class="wiki-menu" role="listbox" aria-label="Vincular página" style={{ top: `${state().top}px`, left: `${state().left}px` }}><strong>Vincular página</strong><For each={wikiItems()} fallback={<p class="wiki-empty">Nenhuma página encontrada</p>}>{(page, index) => <button role="option" aria-selected={state().index === index()} classList={{ selected: state().index === index() }} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setWiki({ ...state(), index: index() })} onClick={() => insertWikiLink(page)}><Icon name="page" size={15}/>{page.title || "Sem título"}</button>}</For></div>}</Show></article><Show when={backlinks().length > 0}><section class="backlinks" aria-label="Links para esta página"><h2>Backlinks</h2><For each={backlinks()}>{(page) => <button onClick={() => void choose(page)}>{page.title || "Sem título"}<Icon name="arrowOut" size={15}/></button>}</For></section></Show>
      </Show>
    </section>
    <Show when={deleteId()}><div class="modal-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setDeleteId(null); }}><section ref={(el) => dialog(el, () => setDeleteId(null))} class="dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h2 id="delete-title">Mover para a lixeira?</h2><p>A página e suas subpáginas poderão ser restauradas.</p><div class="dialog-actions"><button class="secondary" onClick={() => setDeleteId(null)}>Cancelar</button><button class="danger" onClick={() => void remove()}>Mover para a lixeira</button></div></section></div></Show>
    <Show when={trashOpen()}><div class="modal-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setTrashOpen(false); }}><section ref={(el) => dialog(el, () => setTrashOpen(false))} class="dialog trash-dialog" role="dialog" aria-modal="true" aria-labelledby="trash-title"><header><h2 id="trash-title">Lixeira</h2><button class="icon-button" aria-label="Fechar lixeira" title="Fechar (Esc)" onClick={() => setTrashOpen(false)}><Icon name="close" size={16}/></button></header><Show when={trashPages().length > 0} fallback={<p>A lixeira está vazia.</p>}><div class="trash-list"><For each={trashPages()}>{(page) => <div class="trash-row"><span>{page.title || "Sem título"}</span><button class="secondary" onClick={() => void restore(page)}>Restaurar</button></div>}</For></div></Show></section></div></Show>
    <Show when={importPages()}>{(incoming) => { const names = incoming().map((page) => page.title.trim().toLocaleLowerCase()); const conflicts = incoming().filter((page, index) => pages().some((existing) => existing.title.trim().toLocaleLowerCase() === names[index]) || names.indexOf(names[index]) !== index); return <div class="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setImportPages(null); }}><section ref={(el) => dialog(el, () => setImportPages(null))} class="dialog" role="dialog" aria-modal="true" aria-labelledby="import-title"><h2 id="import-title">Importar Markdown</h2><p>{incoming().length} página(s) encontrada(s). {conflicts.length ? `${conflicts.length} título(s) já existem e receberão “(importado)”.` : "Nenhum conflito de título."} Páginas existentes não serão substituídas. {importTemplates().length ? `${importTemplates().length} modelo(s) também serão importados.` : ""}</p><div class="dialog-actions"><button class="secondary" onClick={() => setImportPages(null)}>Cancelar</button><button class="danger" onClick={() => void confirmImport()}>Importar</button></div></section></div>; }}</Show>
    <Show when={historyOpen()}><div class="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setHistoryOpen(false); }}><section ref={(el) => dialog(el, () => setHistoryOpen(false))} class="dialog history-dialog" role="dialog" aria-modal="true" aria-labelledby="history-title"><header><h2 id="history-title">Histórico · {title() || "Sem título"}</h2><button class="icon-button" aria-label="Fechar histórico" title="Fechar (Esc)" onClick={() => setHistoryOpen(false)}><Icon name="close" size={16}/></button></header><Show when={historyVersions().length > 0} fallback={<p>Nenhuma versão salva ainda. O histórico cria um snapshot quando você altera a página, agrupando as alterações em intervalos de cinco minutos.</p>}><div class="history-layout"><nav class="history-list" aria-label="Versões salvas"><For each={historyVersions()}>{(version) => <button classList={{ selected: selectedHistoryId() === version.id }} aria-pressed={selectedHistoryId() === version.id} onClick={() => setSelectedHistoryId(version.id)}><strong>{version.title || "Sem título"}</strong><time>{formatVersionDate(version.saved_at)}</time></button>}</For></nav><section class="history-preview"><Show when={selectedHistory()}>{(version) => <><Show when={version().content.trimEnd() === content().trimEnd() && (version().title || "") === (title() || "")}><p class="history-same">Esta versão é igual à página atual.</p></Show><Show when={version().content.trimEnd() !== content().trimEnd() && lineDiff(version().content, content()).rough}><p class="history-same">Texto longo: o trecho entre a primeira e a última linha alterada aparece todo marcado.</p></Show><div class="history-compare"><article><h3>Versão salva</h3><strong>{version().title || "Sem título"}</strong><pre>{version().content ? <For each={lineDiff(version().content, content()).old}>{(line) => <span classList={{ gone: line.changed && !!line.text.trim() }}>{line.text}</span>}</For> : "(vazio)"}</pre></article><article><h3>Atual</h3><strong>{title() || "Sem título"}</strong><pre>{content() ? <For each={lineDiff(version().content, content()).now}>{(line) => <span classList={{ new: line.changed && !!line.text.trim() }}>{line.text}</span>}</For> : "(vazio)"}</pre></article></div><button class="secondary" onClick={() => void restoreHistory()}>Restaurar esta versão</button></>}</Show></section></div></Show></section></div></Show>
    <AIChat context={() => (active() ? { title: title(), content: content() } : null)} onInsert={(text) => { const base = content().trimEnd(); setContent(base ? `${base}\n\n${text}` : text); scheduleSave(); }}/>
    <Show when={ctxMenu()}>{(m) => <EditorContextMenu x={m().x} y={m().y} editor={m().editor} onChange={m().onChange} onClose={() => setCtxMenu(null)} onError={notify}/>}</Show>
    <Show when={toast()}><div class="toast" role="status">{toast()}</div></Show>
    <Show when={prefs()}><SettingsDialog onClose={() => setPrefs(false)} onBackup={backupNow} onRestore={restoreBackup}/></Show>
    {/* Sempre por último: abre por cima de Configurações e do Histórico. */}
    <Show when={question()}>{(ask) => <div class="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) answer(false); }}><section ref={(el) => dialog(el, () => answer(false))} class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text"><h2 id="confirm-title">{ask().title}</h2><p id="confirm-text">{ask().text}</p><div class="dialog-actions"><button class="secondary" onClick={() => answer(false)}>Cancelar</button><button class="danger" onClick={() => answer(true)}>{ask().action}</button></div></section></div>}</Show>
  </main>;
}
