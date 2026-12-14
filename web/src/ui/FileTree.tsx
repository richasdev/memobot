import { For, Show, createEffect, createMemo, createSignal } from "solid-js";
import type { Page } from "./types";
import { Icon } from "./icons";

/** Árvore de páginas no estilo Notion: ícone vira seta ao passar o mouse,
 *  guias de recuo, estado aberto/fechado persistente, arrastar para mover e navegação por teclado. */
const collapsedKey = "memobot.collapsed";
const readCollapsed = () => new Set<string>(JSON.parse(localStorage.getItem(collapsedKey) || "[]"));

const PageIcon = () => <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M4 1.75h5.25L12.5 5v9.25H4z"/><path d="M9 1.75V5.25h3.5M6 8.25h4.5M6 10.75h4.5"/></svg>;
const Caret = (p: { open: boolean }) => <svg class={`tree-caret ${p.open ? "open" : ""}`} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 2.75 3.25 3.25-3.25 3.25"/></svg>;
const TrashIcon = () => <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.75 4.25h10.5M6.25 4.25V2.75h3.5v1.5M4.25 4.25l.6 8.4a1 1 0 0 0 1 .93h4.3a1 1 0 0 0 1-.93l.6-8.4"/></svg>;

type TreeProps = {
  pages: Map<string | null, Page[]>;
  all: Page[];
  activeId?: string;
  filtering: boolean;
  choose: (page: Page) => void;
  remove: (id: string) => void;
  add: (parentId: string | null) => void;
  move: (id: string, parentId: string | null) => void;
  setFavorite: (id: string, favorite: boolean) => void;
};

export function FileTree(props: TreeProps) {
  const [collapsed, setCollapsed] = createSignal(readCollapsed());
  const [dragId, setDragId] = createSignal<string | null>(null);
  const [dropTarget, setDropTarget] = createSignal<string | "root" | null>(null);
  let rootRef!: HTMLDivElement;

  const persist = (next: Set<string>) => { setCollapsed(next); localStorage.setItem(collapsedKey, JSON.stringify([...next])); };
  const isOpen = (id: string) => props.filtering || !collapsed().has(id);
  const visiblePages = () => [...props.pages.values()].flat();
  /* As linhas são indexadas pelo id, não pelo objeto: salvar cria um objeto novo para a página editada e,
     indexando por objeto, a linha dela era destruída e recriada a cada salvamento (piscava na barra lateral). */
  const byId = createMemo(() => new Map(visiblePages().map((page) => [page.id, page])));
  const idsOf = (list: Page[] | undefined) => (list ?? []).map((page) => page.id);
  const favorites = () => visiblePages().filter((page) => page.favorite);
  const favoriteIds = createMemo(() => idsOf(favorites()), undefined, { equals: (a, b) => a.length === b.length && a.every((id, i) => id === b[i]) });
  const rootIds = createMemo(() => idsOf(props.pages.get(null)), undefined, { equals: (a, b) => a.length === b.length && a.every((id, i) => id === b[i]) });
  const toggle = (id: string, open?: boolean) => { const next = new Set(collapsed()); if (open ?? !isOpen(id)) next.delete(id); else next.add(id); persist(next); };

  // Abre os ancestrais da página ativa, para ela sempre aparecer na árvore.
  createEffect(() => {
    const id = props.activeId; if (!id) return;
    const byId = new Map(props.all.map((p) => [p.id, p]));
    const next = new Set(collapsed()); let changed = false; let parent = byId.get(id)?.parent_id;
    while (parent) { if (next.delete(parent)) changed = true; parent = byId.get(parent)?.parent_id; }
    if (changed) persist(next);
  });

  const isDescendant = (candidate: string, ancestor: string) => {
    const byId = new Map(props.all.map((p) => [p.id, p])); let cur = byId.get(candidate)?.parent_id;
    while (cur) { if (cur === ancestor) return true; cur = byId.get(cur)?.parent_id; } return false;
  };
  const canDrop = (target: string | "root") => {
    const id = dragId(); if (!id) return false;
    const page = props.all.find((p) => p.id === id);
    if (target === "root") return !!page?.parent_id;
    return target !== id && page?.parent_id !== target && !isDescendant(target, id);
  };
  const drop = (target: string | "root") => {
    const id = dragId(); const ok = canDrop(target); setDragId(null); setDropTarget(null);
    if (!id || !ok) return;
    if (target !== "root") toggle(target, true);
    props.move(id, target === "root" ? null : target);
  };

  // Teclado: ↑/↓ entre linhas visíveis, →/← abre/fecha ou vai para pai/filho.
  const onKeyDown = (event: KeyboardEvent) => {
    const rows = [...rootRef.querySelectorAll<HTMLButtonElement>(".page-link")];
    const index = rows.indexOf(document.activeElement as HTMLButtonElement); if (index < 0) return;
    const id = rows[index].dataset.id!; const hasKids = (props.pages.get(id) ?? []).length > 0;
    const focus = (i: number) => rows[Math.max(0, Math.min(rows.length - 1, i))]?.focus();
    if (event.key === "ArrowDown") { event.preventDefault(); focus(index + 1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); focus(index - 1); }
    else if (event.key === "ArrowRight") { event.preventDefault(); if (hasKids && !isOpen(id)) toggle(id, true); else if (hasKids) focus(index + 1); }
    else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (hasKids && isOpen(id)) toggle(id, false);
      else { const parent = props.all.find((p) => p.id === id)?.parent_id; if (parent) rootRef.querySelector<HTMLButtonElement>(`.page-link[data-id="${parent}"]`)?.focus(); }
    }
  };

  const Row = (rowProps: { id: string; depth: number }) => {
    let last: Page | undefined;
    const page = () => (last = byId().get(rowProps.id) ?? last)!;
    const childIds = createMemo(() => idsOf(props.pages.get(rowProps.id)), undefined, { equals: (a, b) => a.length === b.length && a.every((id, i) => id === b[i]) });
    const children = () => childIds();
    const hasKids = () => children().length > 0;
    const open = () => isOpen(rowProps.id);
    return <div class="tree-node" role="none">
      <div
        class="page-row"
        classList={{ active: props.activeId === rowProps.id, dragging: dragId() === rowProps.id, "drop-into": dropTarget() === rowProps.id }}
        style={{ "padding-left": `${rowProps.depth * 14}px` }}
        draggable={!props.filtering}
        onDragStart={(e) => { setDragId(rowProps.id); e.dataTransfer?.setData("text/plain", rowProps.id); if (e.dataTransfer) e.dataTransfer.effectAllowed = "move"; }}
        onDragEnd={() => { setDragId(null); setDropTarget(null); }}
        onDragOver={(e) => { if (!canDrop(rowProps.id)) return; e.preventDefault(); e.stopPropagation(); setDropTarget(rowProps.id); }}
        onDragLeave={(e) => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDropTarget((t) => (t === rowProps.id ? null : t)); }}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); drop(rowProps.id); }}
      >
        <button class="tree-toggle" classList={{ "has-kids": hasKids() }} tabIndex={-1} aria-hidden="true" onClick={() => (hasKids() ? toggle(rowProps.id) : props.choose(page()))}>
          <span class="tree-icon"><PageIcon/></span>
          <Show when={hasKids()}><span class="tree-arrow"><Caret open={open()}/></span></Show>
        </button>
        <button class="page-link" data-id={rowProps.id} role="treeitem" aria-level={rowProps.depth + 1} aria-expanded={hasKids() ? open() : undefined} aria-selected={props.activeId === rowProps.id} onClick={() => props.choose(page())}>
          <span class="page-title" classList={{ untitled: !page().title }}>{page().title || "Sem título"}</span>
        </button>
        <div class="row-actions">
          <button title={page().favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"} aria-label={page().favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"} aria-pressed={!!page().favorite} onClick={() => props.setFavorite(rowProps.id, !page().favorite)}><Icon name={page().favorite ? "starFill" : "star"} size={14}/></button>
          <button title="Excluir" aria-label="Excluir página" onClick={() => props.remove(rowProps.id)}><TrashIcon/></button>
          <button title="Subpágina" aria-label="Adicionar subpágina" onClick={() => { toggle(rowProps.id, true); props.add(rowProps.id); }}><Icon name="plus" size={14}/></button>
        </div>
      </div>
      <Show when={hasKids() && open()}>
        <div class="tree-children" role="group" style={{ "--guide": `${rowProps.depth * 14 + 13}px` }}>
          <For each={childIds()}>{(child) => <Row id={child} depth={rowProps.depth + 1}/>}</For>
        </div>
      </Show>
    </div>;
  };

  return <div
    ref={rootRef}
    class="file-tree"
    classList={{ "drop-root": dropTarget() === "root" }}
    role="tree"
    aria-label="Páginas"
    onKeyDown={onKeyDown}
    onDragOver={(e) => { if (!canDrop("root")) return; e.preventDefault(); setDropTarget("root"); }}
    onDragLeave={(e) => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDropTarget(null); }}
    onDrop={(e) => { e.preventDefault(); drop("root"); }}
  >
    <Show when={favorites().length > 0}>
      <section class="favorite-section" aria-label="Favoritos">
        <div class="favorite-caption">Favoritos</div>
        <For each={favoriteIds()}>{(id) => { const page = () => byId().get(id); return <button class="favorite-link" classList={{ active: props.activeId === id }} aria-current={props.activeId === id ? "page" : undefined} onClick={() => { const p = page(); if (p) props.choose(p); }}><span aria-hidden="true">★</span><span class="favorite-title">{page()?.title || "Sem título"}</span></button>; }}</For>
      </section>
    </Show>
    <For each={rootIds()} fallback={<p class="nav-empty">{props.filtering ? "Nada encontrado" : "Sem páginas"}</p>}>{(id) => <Row id={id} depth={0}/>}</For>
    <Show when={dragId() && canDrop("root")}><div class="drop-root-hint">Solte aqui para mover para a raiz</div></Show>
  </div>;
}
