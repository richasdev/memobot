import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Page } from "./types";

const browserKey = "memobot.pages";
const isDesktop = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
const localRead = (): Page[] => JSON.parse(localStorage.getItem(browserKey) || "[]");
const call = async <T,>(command: string, args?: Record<string, unknown>): Promise<T> => {
  if (isDesktop) return invoke<T>(command, args);
  const pages = localRead();
  if (command === "list_pages" || command === "search_pages") return (command === "list_pages" ? pages : pages.filter((p) => `${p.title} ${p.content}`.toLowerCase().includes(String(args?.query).toLowerCase()))) as T;
  if (command === "get_page") return pages.find((p) => p.id === args?.id) as T;
  if (command === "create_page") { const now = new Date().toISOString(); const page = { id: crypto.randomUUID(), title: args?.title as string, content: "", parent_id: args?.parent_id as string | null, updated_at: now }; pages.push(page); localStorage.setItem(browserKey, JSON.stringify(pages)); return page as T; }
  if (command === "update_page") { const i = pages.findIndex((p) => p.id === args?.id); if (i < 0) throw new Error("Page not found"); pages[i] = { ...pages[i], title: args?.title as string, content: args?.content as string, parent_id: (args?.parent_id as string | null) ?? null, updated_at: new Date().toISOString() }; localStorage.setItem(browserKey, JSON.stringify(pages)); return pages[i] as T; }
  if (command === "delete_page") { const remove = new Set([String(args?.id)]); let count = 0; while (count !== remove.size) { count = remove.size; pages.forEach((p) => { if (p.parent_id && remove.has(p.parent_id)) remove.add(p.id); }); } localStorage.setItem(browserKey, JSON.stringify(pages.filter((p) => !remove.has(p.id)))); return undefined as T; }
  throw new Error(`Unsupported command ${command}`);
};

export default function App() {
  const [pages, setPages] = createSignal<Page[]>([]);
  const [active, setActive] = createSignal<Page | null>(null);
  const [title, setTitle] = createSignal("");
  const [content, setContent] = createSignal("");
  const [query, setQuery] = createSignal("");
  const [status, setStatus] = createSignal("Salvo");
  const [sidebar, setSidebar] = createSignal(true);
  const [slashMenu, setSlashMenu] = createSignal(false);
  const [deleteId, setDeleteId] = createSignal<string | null>(null);
  let editorRef!: HTMLTextAreaElement;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingSave: Promise<void> | undefined;
  let lastExternalCheck = 0;

  const refresh = async () => { const all = await call<Page[]>("list_pages"); setPages(all); return all; };
  const save = (): Promise<void> => {
    if (pendingSave) return pendingSave;
    const page = active(); if (!page) return Promise.resolve();
    setStatus("Salvando…");
    pendingSave = (async () => {
      try {
        const next = await call<Page>("update_page", { id: page.id, title: title(), content: content(), parentId: page.parent_id });
        setActive(next); await refresh(); if (!timer) setStatus("Salvo");
      } catch { setStatus("Não foi possível salvar"); }
      finally { pendingSave = undefined; }
    })();
    return pendingSave;
  };
  const flush = async () => {
    for (;;) {
      if (timer) { clearTimeout(timer); timer = undefined; }
      if (pendingSave) { await pendingSave; if (status() !== "Salvo" && status() !== "Não foi possível salvar") continue; }
      if (status() === "Salvando…") { await save(); continue; }
      return status() === "Salvo";
    }
  };
  const choose = async (page: Page) => { if (!(await flush())) return; setActive(page); setTitle(page.title); setContent(page.content); localStorage.setItem("memobot.lastPage", page.id); };
  const scheduleSave = () => { setStatus("Salvando…"); clearTimeout(timer); timer = setTimeout(() => { timer = undefined; void save(); }, 550); };
  const create = async (parentId: string | null = null) => { if (!(await flush())) return; const page = await call<Page>("create_page", { title: "Sem título", parentId }); await refresh(); setActive(page); setTitle(page.title); setContent(""); localStorage.setItem("memobot.lastPage", page.id); };
  const remove = async () => { const id = deleteId(); if (!id) return; await call("delete_page", { id }); setDeleteId(null); await refresh(); const selected = active(); if (selected && !pages().some((p) => p.id === selected.id)) { setActive(null); setTitle(""); setContent(""); localStorage.removeItem("memobot.lastPage"); } };
  const filtered = createMemo(() => { const q = query().trim().toLowerCase(); return q ? pages().filter((p) => `${p.title} ${p.content}`.toLowerCase().includes(q)) : pages(); });
  const tree = createMemo(() => { const all = filtered(); const children = new Map<string | null, Page[]>(); all.forEach((p) => { const parent = p.parent_id && all.some((x) => x.id === p.parent_id) ? p.parent_id : null; children.set(parent, [...(children.get(parent) ?? []), p]); }); return children; });
  const addMarkdown = (event: KeyboardEvent) => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape" && slashMenu()) { event.preventDefault(); setSlashMenu(false); return; }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") { event.preventDefault(); if (timer) clearTimeout(timer); void save(); }
    const editor = event.currentTarget as HTMLTextAreaElement;
    const value = content();
    const cursor = editor.selectionStart;
    const lineStart = value.lastIndexOf("\n", cursor - 1) + 1;
    const lineEnd = value.indexOf("\n", cursor) < 0 ? value.length : value.indexOf("\n", cursor);
    const lineBefore = value.slice(lineStart, cursor);
    const line = value.slice(lineStart, lineEnd);
    const replaceLine = (text: string, offset = text.length) => { const next = value.slice(0, lineStart) + text + value.slice(lineEnd); setContent(next); scheduleSave(); requestAnimationFrame(() => { editor.focus(); editor.setSelectionRange(lineStart + offset, lineStart + offset); }); };
    if (event.key === "/" && value.trim() === "" && cursor === 0) { event.preventDefault(); setSlashMenu(true); return; }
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
    setSlashMenu(false); setContent(markdown); scheduleSave(); requestAnimationFrame(() => { editorRef?.focus(); editorRef?.setSelectionRange(markdown.length, markdown.length); });
  };

  onMount(() => {
    void refresh().then((all) => { const last = localStorage.getItem("memobot.lastPage"); const page = all.find((p) => p.id === last); if (page) { setActive(page); setTitle(page.title); setContent(page.content); } });
    const keyboard = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n") { event.preventDefault(); void create(); } if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); document.querySelector<HTMLInputElement>(".search input")?.focus(); } if ((event.metaKey || event.ctrlKey) && event.key === "\\") { event.preventDefault(); setSidebar((v) => !v); } };
    window.addEventListener("keydown", keyboard);
    let removeCloseListener: (() => void) | undefined;
    if (isDesktop) void getCurrentWindow().onCloseRequested(async (event) => { if (status() !== "Salvo") { event.preventDefault(); if (await flush()) await getCurrentWindow().close(); } }).then((unlisten) => { removeCloseListener = unlisten; });
    const external = setInterval(async () => { if (isDesktop && Date.now() - lastExternalCheck > 1200) { lastExternalCheck = Date.now(); const selected = active(); if (!selected || status() !== "Salvo") return; try { const latest = await call<Page>("get_page", { id: selected.id }); if (latest.updated_at !== selected.updated_at) { setActive(latest); setTitle(latest.title); setContent(latest.content); await refresh(); } } catch { /* A deleted page is reflected in the page list on the next refresh. */ } } }, 1500);
    onCleanup(() => { window.removeEventListener("keydown", keyboard); clearInterval(external); if (timer) clearTimeout(timer); removeCloseListener?.(); });
  });

  return <main class="shell">
    <Show when={sidebar()}><aside class="sidebar"><div class="brand"><span class="brand-mark">m</span><span>Memobot</span><button class="icon-button" title="Nova página (⌘N)" onClick={() => void create()}>＋</button></div><label class="search"><span>⌕</span><input value={query()} onInput={(e) => setQuery(e.currentTarget.value)} placeholder="Buscar páginas…"/><kbd>⌘ K</kbd></label><div class="nav-caption">ESPAÇO PESSOAL <button class="tiny" title="Nova página" onClick={() => void create()}>＋</button></div><nav><For each={tree().get(null) ?? []}>{(p) => <PageRow page={p} pages={tree()} active={active()?.id === p.id} choose={choose} remove={setDeleteId} add={create}/>}</For></nav><div class="sidebar-footer"><div class="avatar">R</div><div><strong>Minhas notas</strong><small>Armazenado neste Mac</small></div><button class="icon-button" title="Preferências">⚙</button></div></aside></Show>
    <section class="workspace"><header class="topbar"><button class="icon-button" title="Mostrar/ocultar sidebar (⌘\\)" onClick={() => setSidebar((v) => !v)}>☰</button><div class="crumb">{active() ? <><span>Minhas notas</span><span class="slash">/</span><strong>{title() || "Sem título"}</strong></> : <span>Minhas notas</span>}</div><div class="top-actions"><span class="save-status"><i class={status() === "Salvo" ? "dot saved" : "dot"}></i>{status()}</span><Show when={active()}><button class="icon-button" title="Excluir página" onClick={() => setDeleteId(active()!.id)}>•••</button></Show></div></header>
      <Show when={active()} fallback={<div class="empty"><div class="empty-icon">✎</div><h1>Um espaço para pensar.</h1><p>Guarde ideias, planos e tudo o que vale lembrar.</p><button class="primary" onClick={() => void create()}>＋ Nova página</button></div>}>
        <article class="editor"><div class="page-icon">✎</div><input class="title-input" value={title()} onInput={(e) => { setTitle(e.currentTarget.value); scheduleSave(); }} placeholder="Sem título" aria-label="Título da página"/><Show when={slashMenu()}><div class="slash-menu" role="menu"><strong>Inserir bloco</strong><For each={[["Texto", ""], ["Título 1", "# "], ["Título 2", "## "], ["Título 3", "### "], ["Tarefa", "- [ ] "], ["Lista", "- "], ["Lista numerada", "1. "], ["Citação", "> "], ["Código", "```\n\n```"], ["Divisor", "---\n\n"]]}>{([label, value]) => <button role="menuitem" onMouseDown={(e) => e.preventDefault()} onClick={() => applySlash(value)}><span>{label}</span><kbd>{value || "Enter"}</kbd></button>}</For></div></Show><textarea ref={editorRef} class="content-input" value={content()} onInput={(e) => { setContent(e.currentTarget.value); scheduleSave(); }} onKeyDown={addMarkdown} placeholder="Comece a escrever…\n\nDica: use Markdown para formatar. Digite / para ver os blocos." aria-label="Conteúdo da página" spellcheck={false}/><div class="editor-hint">Markdown · salvos automaticamente · ⌥↑↓ mover bloco</div></article>
      </Show>
    </section>
    <Show when={deleteId()}><div class="modal-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setDeleteId(null); }}><section class="dialog" role="dialog" aria-modal="true"><div class="dialog-icon">⌫</div><h2>Excluir esta página?</h2><p>A página e todas as suas subpáginas serão removidas permanentemente.</p><div class="dialog-actions"><button class="secondary" onClick={() => setDeleteId(null)}>Cancelar</button><button class="danger" onClick={() => void remove()}>Excluir página</button></div></section></div></Show>
  </main>;
}

function PageRow(props: { page: Page; pages: Map<string | null, Page[]>; active: boolean; choose: (page: Page) => void; remove: (id: string) => void; add: (parentId: string | null) => void }) {
  const [open, setOpen] = createSignal(true);
  const children = () => props.pages.get(props.page.id) ?? [];
  return <div class="tree-node"><div class={`page-row ${props.active ? "active" : ""}`}><button class="chevron" onClick={() => setOpen((v) => !v)}>{children().length ? (open() ? "⌄" : "›") : ""}</button><button class="page-link" onClick={() => props.choose(props.page)}><span>▤</span><span>{props.page.title || "Sem título"}</span></button><div class="row-actions"><button title="Adicionar subpágina" onClick={() => props.add(props.page.id)}>＋</button><button title="Excluir página" onClick={() => props.remove(props.page.id)}>⋯</button></div></div><Show when={open()}><div class="children"><For each={children()}>{(child) => <PageRow page={child} pages={props.pages} active={false} choose={props.choose} remove={props.remove} add={props.add}/>}</For></div></Show></div>;
}
