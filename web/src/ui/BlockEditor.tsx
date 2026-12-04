import { For, Show, createEffect, createSignal, on } from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import "./BlockEditor.css";
import { fileToMarkdown } from "./editor/assets";

type Kind = "paragraph" | "heading1" | "heading2" | "heading3" | "task" | "bullet" | "number" | "quote" | "toggle" | "callout" | "code" | "image" | "divider";
type Block = { id: string; kind: Kind; text: string; title?: string; language?: string; checked?: boolean };
type Props = { value: string; onChange: (markdown: string) => void; onContextMenu?: (event: MouseEvent, editor: HTMLTextAreaElement, onChange: (value: string) => void) => void; onError?: (message: string) => void };
const kinds: [Kind, string][] = [["paragraph", "Texto"], ["heading1", "Título grande"], ["heading2", "Subtítulo"], ["heading3", "Seção"], ["bullet", "Lista"], ["number", "Lista numerada"], ["task", "Tarefa"], ["toggle", "Toggle"], ["quote", "Citação"], ["callout", "Callout"], ["divider", "Divisor"], ["code", "Código"], ["image", "Imagem"]];
/* A página tem um único título (o campo acima do corpo). No corpo, subtítulos são opção de quem escreve: os menus não oferecem h1. */
const menuKinds = kinds.filter(([kind]) => kind !== "heading1");
const textKinds = new Set<Kind>(["paragraph", "heading1", "heading2", "heading3", "bullet", "number", "task", "quote"]);
const listKinds = new Set<Kind>(["bullet", "number", "task"]);
const placeholderOf = (kind: Kind) => kind === "heading1" ? "Título grande" : kind === "heading2" ? "Subtítulo" : kind === "heading3" ? "Seção" : kind === "task" ? "Tarefa" : listKinds.has(kind) ? "Item" : "Escreva, ou digite / para comandos";
const id = () => crypto.randomUUID();
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

function parse(markdown: string): Block[] {
  const lines = markdown.split("\n"); const result: Block[] = []; let i = 0;
  while (i < lines.length) {
    const line = lines[i]; if (!line.trim()) { i++; continue; }
    if (line.startsWith("```") ) { const language = line.slice(3).trim(); const code: string[] = []; i++; while (i < lines.length && lines[i].trim() !== "```") code.push(lines[i++]); i++; result.push({ id: id(), kind: "code", text: code.join("\n"), language }); continue; }
    if (line.startsWith(":::toggle")) { const title = line.slice(":::toggle".length).trim(); const text: string[] = []; i++; while (i < lines.length && lines[i].trim() !== ":::") text.push(lines[i++]); i++; result.push({ id: id(), kind: "toggle", title, text: text.join("\n") }); continue; }
    if (line.trim() === ":::callout") { const text: string[] = []; i++; while (i < lines.length && lines[i].trim() !== ":::") text.push(lines[i++]); i++; result.push({ id: id(), kind: "callout", text: text.join("\n") }); continue; }
    if (/^\s*(---|\*\*\*|___)\s*$/.test(line)) { result.push({ id: id(), kind: "divider", text: "" }); i++; continue; }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line); if (heading) { result.push({ id: id(), kind: `heading${heading[1].length}` as Kind, text: heading[2] }); i++; continue; }
    const task = /^- \[([ xX])\] (.*)$/.exec(line); if (task) { result.push({ id: id(), kind: "task", text: task[2], checked: task[1].toLowerCase() === "x" }); i++; continue; }
    const bullet = /^[-*+] (.*)$/.exec(line); if (bullet) { result.push({ id: id(), kind: "bullet", text: bullet[1] }); i++; continue; }
    const number = /^\d+\. (.*)$/.exec(line); if (number) { result.push({ id: id(), kind: "number", text: number[1] }); i++; continue; }
    const quote = /^> ?(.*)$/.exec(line); if (quote) { result.push({ id: id(), kind: "quote", text: quote[1] }); i++; continue; }
    const image = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(line); if (image) { result.push({ id: id(), kind: "image", title: image[1], text: image[2] }); i++; continue; }
    const paragraph = [line]; i++; while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|```|:::|\s*(---|\*\*\*|___)\s*$|- \[[ xX]\] |[-*+] |\d+\. |>)/.test(lines[i])) paragraph.push(lines[i++]);
    result.push({ id: id(), kind: "paragraph", text: paragraph.join("\n") });
  }
  return result.length ? result : [{ id: id(), kind: "paragraph", text: "" }];
}

function serialize(blocks: Block[]): string {
  const content = blocks.map((block) => {
    switch (block.kind) {
      case "heading1": return `# ${block.text}`;
      case "heading2": return `## ${block.text}`;
      case "heading3": return `### ${block.text}`;
      case "task": return `- [${block.checked ? "x" : " "}] ${block.text}`;
      case "bullet": return `- ${block.text}`;
      case "number": return `1. ${block.text}`;
      case "quote": return `> ${block.text}`;
      case "toggle": return `:::toggle ${block.title ?? ""}\n${block.text}\n:::`;
      case "callout": return `:::callout\n${block.text}\n:::`;
      case "code": return `\`\`\`${block.language ?? ""}\n${block.text}\n\`\`\``;
      case "image": return `![${block.title ?? "Imagem"}](${block.text})`;
      case "divider": return "---";
      default: return block.text;
    }
  });
  let output = "";
  content.forEach((value, index) => {
    if (index) {
      const list = (kind: Kind) => ["task", "bullet", "number"].includes(kind);
      output += list(blocks[index - 1].kind) && list(blocks[index].kind) ? "\n" : "\n\n";
    }
    output += value;
  });
  return output;
}

const keywords: Record<string, string> = {
  js: "const let var function return if else for while new class import from export async await throw try catch true false null undefined",
  ts: "const let var function return if else for while new class import from export async await throw try catch true false null undefined type interface",
  py: "def return if else elif for while in import from as class async await try except True False None with lambda",
  rs: "fn let mut pub use mod struct enum impl trait return if else for while match Some None Ok Err async await",
  json: "true false null",
};
function highlight(text: string, language: string): string {
  const words = keywords[language.toLowerCase()] ?? keywords[language.toLowerCase().replace(/[^a-z]/g, "")] ?? "";
  const pattern = new RegExp(`(//[^\\n]*|#[^\\n]*|"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|\\b(?:${words.split(" ").filter(Boolean).join("|") || "(?!)"})\\b|\\b\\d+(?:\\.\\d+)?\\b)`, "g");
  let html = ""; let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0; html += escapeHtml(text.slice(last, index));
    const token = match[0]; const cls = /^(\/\/|#)/.test(token) ? "comment" : /^["']/.test(token) ? "string" : /^\d/.test(token) ? "number" : "keyword";
    html += `<span class="syntax-${cls}">${escapeHtml(token)}</span>`; last = index + token.length;
  }
  return html + escapeHtml(text.slice(last)) + "\n";
}

/** Ajusta a altura ao conteúdo já ao montar (antes só acontecia ao digitar, e textos longos abriam cortados). */
const fitHeight = (el: HTMLTextAreaElement) => requestAnimationFrame(() => { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; });
/** Retorna a linha visual do cursor, levando em conta as quebras automáticas do textarea. */
const caretTop = (area: HTMLTextAreaElement, position: number) => {
  const mirror = document.createElement("div"); const style = getComputedStyle(area);
  for (const key of ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "padding", "border", "boxSizing", "whiteSpace", "wordWrap"] as const) (mirror.style as unknown as Record<string, string>)[key] = style[key] as string;
  Object.assign(mirror.style, { position: "absolute", visibility: "hidden", width: `${area.clientWidth}px`, whiteSpace: "pre-wrap", overflowWrap: "break-word" });
  mirror.textContent = area.value.slice(0, position); const marker = document.createElement("span"); marker.textContent = "\u200b"; mirror.appendChild(marker);
  document.body.appendChild(mirror); const top = marker.getBoundingClientRect().top; mirror.remove(); return top;
};

export function BlockEditor(props: Props) {
  /* Store com reconcile por id: editar um bloco atualiza só aquele campo, sem recriar a lista (antes cada tecla
     recriava o textarea e o foco pulava). */
  const [rows, setRows] = createStore(parse(props.value));
  const blocks = () => rows;
  const [command, setCommand] = createSignal<{ id: string; index: number; query: string } | null>(null);
  const commandItems = () => {
    const q = command()?.query.trim().toLocaleLowerCase();
    return q ? menuKinds.filter(([, label]) => label.toLocaleLowerCase().includes(q)) : menuKinds;
  };
  /* Só reparseia quando o valor vem de fora (troca de página, histórico). Comparar com o que o próprio editor emitiu
     evita desfazer o bloco vazio recém-criado no fim (que o Markdown não guarda). */
  let emitted = props.value;
  const publish = (markdown: string) => { emitted = markdown; props.onChange(markdown); };
  const emit = (next: Block[]) => { setRows(reconcile(next, { key: "id" })); publish(serialize(next)); };
  createEffect(on(() => props.value, (incoming) => { if (incoming !== emitted) { emitted = incoming; setRows(reconcile(parse(incoming), { key: "id" })); } }, { defer: true }));
  const change = (blockId: string, patch: Partial<Block>) => {
    const index = rows.findIndex((block) => block.id === blockId);
    if (index < 0) return;
    setRows(index, patch);
    publish(serialize(rows));
  };
  const fieldOf = (blockId: string) => document.querySelector<HTMLTextAreaElement>(`.block-row[data-block-id="${blockId}"] textarea`);
  // Foco síncrono: o Solid já renderizou o bloco novo; esperar um frame deixava teclas rápidas caírem no bloco anterior.
  const focusAt = (blockId: string, pos: number) => { const put = () => { const field = fieldOf(blockId); if (!field) return false; field.focus(); field.setSelectionRange(pos, pos); return true; }; if (!put()) requestAnimationFrame(put); };
  const add = (kind: Kind, afterId?: string) => {
    const next = [...blocks()]; const index = afterId ? next.findIndex((block) => block.id === afterId) + 1 : next.length;
    next.splice(index, 0, { id: id(), kind, text: "", ...(kind === "code" ? { language: "" } : {}), ...(kind === "toggle" ? { title: "Detalhes" } : {}) });
    emit(next); setCommand(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`.block-row[data-block-id="${next[index].id}"] textarea`)?.focus());
  };
  const remove = (blockId: string) => { const next = blocks().filter((block) => block.id !== blockId); emit(next.length ? next : [{ id: id(), kind: "paragraph", text: "" }]); };
  const applyContextValue = (blockId: string, value: string) => {
    if (!value.trim()) { remove(blockId); return; }
    const parsed = parse(value); const oldIndex = blocks().findIndex((block) => block.id === blockId);
    if (oldIndex < 0) return;
    parsed[0].id = blockId;
    const next = [...blocks()]; next.splice(oldIndex, 1, ...parsed); emit(next);
  };
  const move = (from: string, to: string) => {
    const next = [...blocks()]; const oldIndex = next.findIndex((block) => block.id === from); const newIndex = next.findIndex((block) => block.id === to);
    if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;
    const [item] = next.splice(oldIndex, 1); next.splice(newIndex, 0, item); emit(next);
  };
  const insertFiles = async (blockId: string, files: File[]) => {
    const added: Block[] = [];
    for (const file of files) {
      try {
        const markdown = await fileToMarkdown(file);
        const image = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(markdown);
        added.push(image ? { id: id(), kind: "image", title: image[1], text: image[2] } : { id: id(), kind: "paragraph", text: markdown });
      } catch (error) { props.onError?.(error instanceof Error ? error.message : "Não foi possível anexar o arquivo."); }
    }
    if (!added.length) return;
    const next = [...blocks()]; const index = next.findIndex((block) => block.id === blockId);
    next.splice(index + 1, 0, ...added); emit(next);
  };
  const shortcut = (event: KeyboardEvent, block: Block) => {
    if (event.ctrlKey && event.shiftKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      const currentIndex = blocks().findIndex((item) => item.id === block.id);
      const destination = currentIndex + (event.key === "ArrowUp" ? -1 : 1);
      if (destination >= 0 && destination < blocks().length) { event.preventDefault(); move(block.id, blocks()[destination].id); }
      return;
    }
    if (event.isComposing || event.key === "Process") return;
    if (command()?.id === block.id) {
      if (event.key === "Escape") { event.preventDefault(); setCommand(null); }
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); const count = commandItems().length; if (count) { const delta = event.key === "ArrowDown" ? 1 : -1; setCommand((old) => old ? { ...old, index: (old.index + delta + count) % count } : old); } }
      else if (event.key === "Backspace") { event.preventDefault(); setCommand((old) => old ? { ...old, query: old.query.slice(0, -1), index: 0 } : old); }
      else if (event.key === "Enter" || event.key === "Tab") { const selected = commandItems()[command()!.index]; if (selected) { event.preventDefault(); change(block.id, { kind: selected[0], text: "" }); setCommand(null); } }
      else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) { event.preventDefault(); setCommand((old) => old ? { ...old, query: old.query + event.key, index: 0 } : old); }
      return;
    }
    const target = event.currentTarget as HTMLTextAreaElement;
    if (textKinds.has(block.kind) && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const caret = target.selectionStart, plain = target.selectionStart === target.selectionEnd;
      if (event.key === "Enter" && plain) {
        event.preventDefault();
        // Lista vazia + Enter sai da lista; senão quebra o bloco no cursor e continua o mesmo tipo de lista.
        if (listKinds.has(block.kind) && !block.text) { change(block.id, { kind: "paragraph" }); return; }
        const nextKind: Kind = listKinds.has(block.kind) ? block.kind : "paragraph";
        const list = [...blocks()]; const at = list.findIndex((item) => item.id === block.id);
        const fresh: Block = { id: id(), kind: nextKind, text: block.text.slice(caret) };
        list.splice(at, 1, { ...block, text: block.text.slice(0, caret) }, fresh);
        emit(list);
        focusAt(fresh.id, 0);
        return;
      }
      if (event.key === "Backspace" && plain && caret === 0) {
        // Backspace no início: primeiro desfaz o tipo (subtítulo, lista…), depois junta com o bloco anterior.
        if (block.kind !== "paragraph") { event.preventDefault(); change(block.id, { kind: "paragraph" }); return; }
        const list = [...blocks()]; const at = list.findIndex((item) => item.id === block.id); const prev = list[at - 1];
        if (!prev || !textKinds.has(prev.kind)) return;
        event.preventDefault();
        const join = prev.text.length;
        list.splice(at - 1, 2, { ...prev, text: prev.text + block.text });
        emit(list);
        const survivingField = fieldOf(prev.id);
        if (survivingField) fitHeight(survivingField);
        focusAt(prev.id, join);
        return;
      }
      if ((event.key === "ArrowUp" && !target.value.slice(0, caret).includes("\n")) || (event.key === "ArrowDown" && !target.value.slice(caret).includes("\n"))) {
        const currentTop = caretTop(target, caret);
        const firstLineTop = caretTop(target, 0);
        const lastLineTop = caretTop(target, target.value.length);
        const styles = getComputedStyle(target);
        const parsedLineHeight = Number.parseFloat(styles.lineHeight);
        const lineHeight = Number.isFinite(parsedLineHeight) ? parsedLineHeight : Number.parseFloat(styles.fontSize) * 1.4;
        const atVisualEdge = event.key === "ArrowUp"
          ? currentTop <= firstLineTop + lineHeight / 2
          : currentTop >= lastLineTop - lineHeight / 2;
        if (!atVisualEdge) return;
        const list = blocks(); const at = list.findIndex((item) => item.id === block.id);
        const other = list[at + (event.key === "ArrowUp" ? -1 : 1)];
        const field = other ? fieldOf(other.id) : event.key === "ArrowUp" ? document.querySelector<HTMLTextAreaElement>(".title-input") : null;
        if (field) { event.preventDefault(); field.focus(); const pos = event.key === "ArrowUp" ? field.value.length : 0; field.setSelectionRange(pos, pos); return; }
      }
    }
    if (event.key === "/" && !block.text && target.selectionStart === 0) { event.preventDefault(); setCommand({ id: block.id, index: 0, query: "" }); return; }
    if (event.key === " " && target.selectionStart === target.value.length) {
      const shortcutKinds: Record<string, Kind> = { "#": "heading2", "##": "heading2", "###": "heading3", "-": "bullet", "[]": "task", ">": "quote", "```": "code" };
      const kind = shortcutKinds[block.text];
      if (kind) { event.preventDefault(); change(block.id, { kind, text: "", ...(kind === "code" ? { language: "" } : {}) }); }
    }
  };
  return <div class="block-editor" aria-label="Editor em blocos">
    <For each={blocks()}>{(block, index) => <div class="block-row" data-block-id={block.id} onDragOver={(event) => { if (event.dataTransfer?.types.includes("Files") || event.dataTransfer?.types.includes("text/memobot-block")) { event.preventDefault(); event.currentTarget.classList.add("is-drop-target"); } }} onDragLeave={(event) => event.currentTarget.classList.remove("is-drop-target")} onDrop={(event) => { event.currentTarget.classList.remove("is-drop-target"); const files = [...(event.dataTransfer?.files ?? [])]; if (files.length) { event.preventDefault(); void insertFiles(block.id, files); return; } event.preventDefault(); const from = event.dataTransfer?.getData("text/memobot-block"); if (from) move(from, block.id); }}>
      <div class="block-controls">
        <button class="block-grip" draggable="true" aria-label="Mover bloco" title="Arraste para mover" onDragStart={(event) => { event.dataTransfer?.setData("text/memobot-block", block.id); if (event.dataTransfer) event.dataTransfer.effectAllowed = "move"; }}>⠿</button>
        <select aria-label="Tipo de bloco" value={block.kind} onChange={(event) => change(block.id, { kind: event.currentTarget.value as Kind })}>{kinds.filter(([kind]) => kind !== "heading1" || block.kind === "heading1").map(([kind, label]) => <option value={kind}>{label}</option>)}</select>
        <button class="block-add" aria-label="Inserir bloco depois" title="Inserir bloco depois" onClick={() => add("paragraph", block.id)}>＋</button>
        <button class="block-remove" aria-label="Excluir bloco" title="Excluir bloco" onClick={() => remove(block.id)}>×</button>
      </div>
      <Show when={block.kind === "divider"} fallback={
        <Show when={block.kind === "image"} fallback={
          <Show when={block.kind === "toggle" || block.kind === "callout"} fallback={
            <Show when={block.kind === "code"} fallback={
              <div class="block-text-wrap" classList={{ [`is-${block.kind}`]: true }}>
                <Show when={block.kind === "task"}><input type="checkbox" aria-label="Concluir tarefa" checked={block.checked} onChange={(event) => change(block.id, { checked: event.currentTarget.checked })}/></Show>
                <textarea rows={1} value={block.text} ref={fitHeight} placeholder={placeholderOf(block.kind)} aria-label={`${kinds.find(([kind]) => kind === block.kind)?.[1] ?? "Texto"}`} onInput={(event) => { const input = event.currentTarget; input.style.height = "auto"; input.style.height = `${input.scrollHeight}px`; change(block.id, { text: input.value }); }} onKeyDown={(event) => shortcut(event, block)} onPaste={(event) => { const files = [...(event.clipboardData?.files ?? [])]; if (files.length) { event.preventDefault(); void insertFiles(block.id, files); } }} onContextMenu={(event) => { if (props.onContextMenu) { event.preventDefault(); props.onContextMenu(event, event.currentTarget, (value) => applyContextValue(block.id, value)); } }}/>
              </div>
            }>
              <div class="block-code">
                <div class="block-code-header"><span>CODE</span><input value={block.language ?? ""} aria-label="Linguagem do código" placeholder="linguagem" onInput={(event) => change(block.id, { language: event.currentTarget.value })}/></div>
                <div class="block-code-area"><pre aria-hidden="true" innerHTML={highlight(block.text, block.language ?? "")}/><textarea rows={2} value={block.text} aria-label="Código" spellcheck="false" onInput={(event) => { const input = event.currentTarget; input.style.height = "auto"; input.style.height = `${input.scrollHeight}px`; const pre = input.previousElementSibling as HTMLElement | null; if (pre) { pre.scrollTop = input.scrollTop; pre.scrollLeft = input.scrollLeft; } change(block.id, { text: input.value }); }} onScroll={(event) => { const pre = event.currentTarget.previousElementSibling as HTMLElement | null; if (pre) { pre.scrollTop = event.currentTarget.scrollTop; pre.scrollLeft = event.currentTarget.scrollLeft; } }} onKeyDown={(event) => shortcut(event, block)} onPaste={(event) => { const files = [...(event.clipboardData?.files ?? [])]; if (files.length) { event.preventDefault(); void insertFiles(block.id, files); } }} onContextMenu={(event) => { if (props.onContextMenu) { event.preventDefault(); props.onContextMenu(event, event.currentTarget, (value) => applyContextValue(block.id, value)); } }}/></div>
              </div>
            </Show>
          }>
            <section class={`block-callout ${block.kind}`}>
              <Show when={block.kind === "toggle"}><input class="block-toggle-title" value={block.title ?? ""} placeholder="Título do toggle" aria-label="Título do toggle" onInput={(event) => change(block.id, { title: event.currentTarget.value })}/></Show>
              <textarea rows={1} value={block.text} placeholder={block.kind === "callout" ? "Escreva uma chamada" : "Conteúdo do toggle"} aria-label={block.kind === "callout" ? "Conteúdo do callout" : "Conteúdo do toggle"} onInput={(event) => { const input = event.currentTarget; input.style.height = "auto"; input.style.height = `${input.scrollHeight}px`; change(block.id, { text: input.value }); }}/>
            </section>
          </Show>
        }>
          <div class="block-image"><input value={block.title ?? ""} aria-label="Texto alternativo da imagem" placeholder="Descrição da imagem" onInput={(event) => change(block.id, { title: event.currentTarget.value })}/><input value={block.text} aria-label="Endereço da imagem" placeholder="URL ou anexo" onInput={(event) => change(block.id, { text: event.currentTarget.value })}/></div>
        </Show>
      }><hr/></Show>
      <Show when={command()?.id === block.id}><div class="block-command" role="listbox" aria-label="Inserir bloco"><Show when={command()?.query}><div class="block-command-query">/ {command()?.query}</div></Show><For each={commandItems()}>{([kind, label], commandIndex) => <button role="option" aria-selected={command()?.index === commandIndex()} onMouseEnter={() => setCommand((old) => old ? { ...old, index: commandIndex() } : old)} onMouseDown={(event) => event.preventDefault()} onClick={() => { change(block.id, { kind, text: "" }); setCommand(null); }}>{label}</button>}</For><Show when={commandItems().length === 0}><div class="block-command-empty">Nenhum bloco</div></Show></div></Show>
    </div>}</For>
    {/* Como no Notion: clicar no espaço abaixo do último bloco continua escrevendo (sem botão de "adicionar bloco"). */}
    <div class="block-tail" aria-hidden="true" onMouseDown={(event) => { event.preventDefault(); const last = blocks()[blocks().length - 1]; if (last && last.kind === "paragraph" && !last.text) fieldOf(last.id)?.focus(); else add("paragraph"); }}/>
  </div>;
}
