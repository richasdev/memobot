import { createEffect, createMemo, on } from "solid-js";
import { hydrateMath, renderMarkdown } from "./markdown";
import { hydrateAssets } from "../editor/assets";

/** Visualização da página: Markdown formatado com tabelas, gráficos, contas e fórmulas.
 *  Clicar numa caixa de tarefa marca/desmarca no texto; clique duplo volta para edição. */
export function Reader(props: { content: string; onChange: (next: string) => void; onEdit: () => void }) {
  let root!: HTMLDivElement;
  const html = createMemo(() => renderMarkdown(props.content));
  createEffect(on(html, () => { void hydrateMath(root); hydrateAssets(root); }));

  const onClick = (event: MouseEvent) => {
    const box = (event.target as HTMLElement).closest<HTMLInputElement>("input[type=checkbox][data-line]"); if (!box) return;
    const lines = props.content.split("\n"); const n = Number(box.dataset.line); const line = lines[n]; if (line === undefined) return;
    lines[n] = line.replace(/^(\s*- \[)([ xX])(\])/, (_, a, mark, b) => `${a}${mark === " " ? "x" : " "}${b}`);
    props.onChange(lines.join("\n"));
  };

  return <div ref={root} class="reader" innerHTML={html() || '<p class="reader-empty">Página vazia</p>'} onClick={onClick} onDblClick={(e) => { if (!(e.target as HTMLElement).closest("input,a")) props.onEdit(); }}/>;
}
