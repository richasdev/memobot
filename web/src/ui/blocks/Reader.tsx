import { createEffect, createMemo, on } from "solid-js";
import { hydrateMath, renderMarkdown } from "./markdown";
import { hydrateAssets } from "../editor/assets";
import type { Page } from "../types";

/** Visualização da página: Markdown formatado com tabelas, gráficos, contas e fórmulas.
 *  Clicar numa caixa de tarefa marca/desmarca no texto; clique duplo volta para edição. */
export function Reader(props: { content: string; pages: Page[]; onChange: (next: string) => void; onEdit: () => void; onNavigate: (id: string) => void }) {
  let root!: HTMLDivElement;
  const html = createMemo(() => renderMarkdown(props.content));
  createEffect(on([html, () => props.pages], () => {
    void hydrateMath(root); hydrateAssets(root);
    const pages = new Map(props.pages.map((page) => [page.id, page]));
    root.querySelectorAll<HTMLAnchorElement>("a[data-wiki-page]").forEach((link) => {
      const page = pages.get(link.dataset.wikiPage!);
      link.textContent = page?.title || link.textContent || "Página removida";
      link.classList.toggle("broken", !page);
      link.setAttribute("aria-label", page ? `Abrir ${page.title}` : `${link.textContent} (na lixeira ou removida)`);
    });
  }));

  const onClick = (event: MouseEvent) => {
    const wiki = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[data-wiki-page]");
    if (wiki) { event.preventDefault(); if (!wiki.classList.contains("broken")) props.onNavigate(wiki.dataset.wikiPage!); return; }
    const box = (event.target as HTMLElement).closest<HTMLInputElement>("input[type=checkbox][data-line]"); if (!box) return;
    const lines = props.content.split("\n"); const n = Number(box.dataset.line); const line = lines[n]; if (line === undefined) return;
    lines[n] = line.replace(/^(\s*- \[)([ xX])(\])/, (_, a, mark, b) => `${a}${mark === " " ? "x" : " "}${b}`);
    props.onChange(lines.join("\n"));
  };

  return <div ref={root} class="reader" innerHTML={html() || '<p class="reader-empty">Página vazia</p>'} onClick={onClick} onDblClick={(e) => { if (!(e.target as HTMLElement).closest("input,a")) props.onEdit(); }}/>;
}
