import { For, Show, createEffect, createSignal } from "solid-js";
import "./BlockEditor.css";
import { fileToMarkdown } from "./editor/assets";

type Kind = "paragraph" | "heading1" | "heading2" | "heading3" | "task" | "bullet" | "number" | "quote" | "toggle" | "callout" | "code" | "image" | "divider";
type Block = { id: string; kind: Kind; text: string; title?: string; language?: string; checked?: boolean };
type Props = { value: string; onChange: (markdown: string) => void; onContextMenu?: (event: MouseEvent, editor: HTMLTextAreaElement, onChange: (value: string) => void) => void; onError?: (message: string) => void };
const kinds: [Kind, string][] = [["paragraph", "Texto"], ["heading1", "Título 1"], ["heading2", "Título 2"], ["heading3", "Título 3"], ["bullet", "Lista"], ["number", "Lista numerada"], ["task", "Tarefa"], ["toggle", "Toggle"], ["quote", "Citação"], ["callout", "Callout"], ["divider", "Divisor"], ["code", "Código"], ["image", "Imagem"]];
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

export function BlockEditor(props: Props) {
  const [blocks, setBlocks] = createSignal(parse(props.value));
  const [command, setCommand] = createSignal<{ id: string; index: number; query: string } | null>(null);
  const commandItems = () => {
    const q = command()?.query.trim().toLocaleLowerCase();
    return q ? kinds.filter(([, label]) => label.toLocaleLowerCase().includes(q)) : kinds;
  };
  const emit = (next: Block[]) => { setBlocks(next); props.onChange(serialize(next)); };
  createEffect(() => { const incoming = props.value; if (serialize(blocks()) !== incoming) setBlocks(parse(incoming)); });
  const change = (blockId: string, patch: Partial<Block>) => emit(blocks().map((block) => block.id === blockId ? { ...block, ...patch } : block));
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
    if (event.key === "/" && !block.text && target.selectionStart === 0) { event.preventDefault(); setCommand({ id: block.id, index: 0, query: "" }); return; }
    if (event.key === " " && target.selectionStart === target.value.length) {
      const shortcutKinds: Record<string, Kind> = { "#": "heading1", "##": "heading2", "###": "heading3", "-": "bullet", "[]": "task", ">": "quote", "```": "code" };
      const kind = shortcutKinds[block.text];
      if (kind) { event.preventDefault(); change(block.id, { kind, text: "", ...(kind === "code" ? { language: "" } : {}) }); }
    }
  };
  return <div class="block-editor" aria-label="Editor em blocos">
    <For each={blocks()}>{(block, index) => <div class="block-row" data-block-id={block.id} onDragOver={(event) => { if (event.dataTransfer?.types.includes("Files") || event.dataTransfer?.types.includes("text/memobot-block")) { event.preventDefault(); event.currentTarget.classList.add("is-drop-target"); } }} onDragLeave={(event) => event.currentTarget.classList.remove("is-drop-target")} onDrop={(event) => { event.currentTarget.classList.remove("is-drop-target"); const files = [...(event.dataTransfer?.files ?? [])]; if (files.length) { event.preventDefault(); void insertFiles(block.id, files); return; } event.preventDefault(); const from = event.dataTransfer?.getData("text/memobot-block"); if (from) move(from, block.id); }}>
      <div class="block-controls">
        <button class="block-grip" draggable="true" aria-label="Mover bloco" title="Arraste para mover" onDragStart={(event) => { event.dataTransfer?.setData("text/memobot-block", block.id); if (event.dataTransfer) event.dataTransfer.effectAllowed = "move"; }}>⠿</button>
        <select aria-label="Tipo de bloco" value={block.kind} onChange={(event) => change(block.id, { kind: event.currentTarget.value as Kind })}>{kinds.map(([kind, label]) => <option value={kind}>{label}</option>)}</select>
        <button class="block-add" aria-label="Inserir bloco depois" title="Inserir bloco depois" onClick={() => add("paragraph", block.id)}>＋</button>
        <button class="block-remove" aria-label="Excluir bloco" title="Excluir bloco" onClick={() => remove(block.id)}>×</button>
      </div>
      <Show when={block.kind === "divider"} fallback={
        <Show when={block.kind === "image"} fallback={
          <Show when={block.kind === "toggle" || block.kind === "callout"} fallback={
            <Show when={block.kind === "code"} fallback={
              <div class="block-text-wrap" classList={{ [`is-${block.kind}`]: true }}>
                <Show when={block.kind === "task"}><input type="checkbox" aria-label="Concluir tarefa" checked={block.checked} onChange={(event) => change(block.id, { checked: event.currentTarget.checked })}/></Show>
                <textarea rows={1} value={block.text} placeholder={block.kind.startsWith("heading") ? "Título" : "Digite ou use / para inserir um bloco"} aria-label={`${kinds.find(([kind]) => kind === block.kind)?.[1] ?? "Texto"}`} onInput={(event) => { const input = event.currentTarget; input.style.height = "auto"; input.style.height = `${input.scrollHeight}px`; change(block.id, { text: input.value }); }} onKeyDown={(event) => shortcut(event, block)} onPaste={(event) => { const files = [...(event.clipboardData?.files ?? [])]; if (files.length) { event.preventDefault(); void insertFiles(block.id, files); } }} onContextMenu={(event) => { if (props.onContextMenu) { event.preventDefault(); props.onContextMenu(event, event.currentTarget, (value) => applyContextValue(block.id, value)); } }}/>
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
    <button class="block-new" onClick={() => add("paragraph")}>＋ Adicionar bloco</button>
  </div>;
}
