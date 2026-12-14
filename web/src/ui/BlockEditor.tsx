import { For, Show, createEffect, createSignal, on, onCleanup } from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import "./BlockEditor.css";
import { assetUrl, fileToMarkdown } from "./editor/assets";
import { enter, fitText } from "./motion";
import { Icon } from "./icons";
import { settings } from "./settings/store";

type Kind = "paragraph" | "heading1" | "heading2" | "heading3" | "task" | "bullet" | "number" | "quote" | "toggle" | "callout" | "code" | "image" | "divider";
type Block = { id: string; kind: Kind; text: string; title?: string; language?: string; checked?: boolean };
type Props = { value: string; onChange: (markdown: string) => void; onContextMenu?: (event: MouseEvent, editor: HTMLTextAreaElement, onChange: (value: string) => void) => void; onError?: (message: string) => void };
const kinds: [Kind, string][] = [["paragraph", "Texto"], ["heading1", "Título grande"], ["heading2", "Subtítulo"], ["heading3", "Seção"], ["bullet", "Lista"], ["number", "Lista numerada"], ["task", "Tarefa"], ["toggle", "Toggle"], ["quote", "Citação"], ["callout", "Callout"], ["divider", "Divisor"], ["code", "Código"], ["image", "Imagem"]];
/* A página tem um único título (o campo acima do corpo). No corpo, subtítulos são opção de quem escreve: os menus não oferecem h1. */
const menuKinds = kinds.filter(([kind]) => kind !== "heading1");
/* Menu "/" e menu do bloco: cada tipo tem ícone, uma frase do que é, o atalho em Markdown e um grupo. */
const kindInfo: Record<Kind, { icon: string; about: string; hint: string; group: string; words?: string }> = {
  paragraph: { icon: "text", about: "Escreva normalmente", hint: "", group: "Texto", words: "paragrafo texto" },
  heading1: { icon: "heading2", about: "Título grande", hint: "#", group: "Texto" },
  heading2: { icon: "heading2", about: "Título de uma parte", hint: "##", group: "Texto", words: "titulo h2" },
  heading3: { icon: "heading3", about: "Título menor", hint: "###", group: "Texto", words: "titulo h3" },
  quote: { icon: "quote", about: "Destaque uma frase", hint: ">", group: "Texto", words: "citacao" },
  callout: { icon: "callout", about: "Caixa para um aviso", hint: "", group: "Texto", words: "aviso nota destaque" },
  bullet: { icon: "bullet", about: "Itens com marcador", hint: "-", group: "Listas", words: "lista marcador" },
  number: { icon: "number", about: "Itens em ordem", hint: "1.", group: "Listas", words: "lista numerada ordem" },
  task: { icon: "task", about: "Itens para marcar", hint: "[]", group: "Listas", words: "tarefa todo checkbox" },
  toggle: { icon: "toggle", about: "Conteúdo que abre e fecha", hint: "", group: "Listas", words: "toggle recolher" },
  image: { icon: "image", about: "Foto ou captura", hint: "", group: "Mídia", words: "imagem foto" },
  code: { icon: "code", about: "Trecho de código", hint: "```", group: "Mídia", words: "codigo" },
  divider: { icon: "divider", about: "Linha que separa partes", hint: "---", group: "Mídia", words: "divisor linha" },
};
const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
const groupOrder = ["Texto", "Listas", "Mídia"];
const menuOrder = [...menuKinds].sort((x, y) => groupOrder.indexOf(kindInfo[x[0]].group) - groupOrder.indexOf(kindInfo[y[0]].group));
type MenuItem = { type: "kind"; kind: Kind; label: string } | { type: "action"; action: "duplicate" | "delete"; label: string };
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
    const image = /^!\[([^\]]*)\]\(([^)]*)\)$/.exec(line); if (image) { result.push({ id: id(), kind: "image", title: image[1], text: image[2] }); i++; continue; }
    const paragraph = [line]; i++; while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|```|:::|\s*(---|\*\*\*|___)\s*$|- \[[ xX]\] |[-*+] |\d+\. |>)/.test(lines[i])) paragraph.push(lines[i++]);
    result.push({ id: id(), kind: "paragraph", text: paragraph.join("\n") });
  }
  return result.length ? result : [{ id: id(), kind: "paragraph", text: "" }];
}

/** O bloco volta igual depois de virar Markdown e ser lido de novo? */
function survives(block: Block): boolean {
  const back = parse(serialize([block]));
  return back.length === 1 && back[0].kind === block.kind && back[0].text === block.text && (block.kind !== "toggle" || (back[0].title ?? "") === (block.title ?? ""));
}

function serialize(all: Block[]): string {
  // Imagem sem endereço e sem descrição não vai para o Markdown (como um parágrafo vazio).
  const blocks = all.filter((block) => block.kind !== "image" || block.text.trim() || block.title?.trim());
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
const fitHeight = (el: HTMLTextAreaElement) => requestAnimationFrame(() => fitText(el));

/** Bloco de imagem: mostra a imagem com a legenda embaixo; vazio, pede um arquivo do computador ou um endereço. */
function ImageBlock(props: { title: string; src: string; onChange: (patch: { title?: string; text?: string }) => void; onError?: (message: string) => void }) {
  const [shown, setShown] = createSignal("");
  const [broken, setBroken] = createSignal(false);
  let picker!: HTMLInputElement;
  createEffect(on(() => props.src.trim(), (src) => {
    setBroken(false); setShown("");
    if (/^(https?:\/\/|data:image\/)/.test(src)) { setShown(src); return; }
    if (!src.startsWith("memo:")) { if (src) setBroken(true); return; }
    void assetUrl(src.slice(5)).then((url) => { if (props.src.trim() !== src) return; if (url) setShown(url); else setBroken(true); });
  }));
  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      const image = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(await fileToMarkdown(file));
      if (!image) throw new Error("Escolha uma imagem PNG, JPEG, GIF ou WebP.");
      props.onChange({ title: props.title || image[1], text: image[2] });
    } catch (error) { props.onError?.(error instanceof Error ? error.message : "Não foi possível abrir a imagem."); }
  };
  return <div class="block-image" classList={{ filled: !!shown() && !broken() }}>
    <input ref={picker} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void pick(file); }}/>
    <Show when={shown() && !broken()} fallback={<>
      <Show when={broken()}><p class="block-image-missing" role="status">Não foi possível mostrar esta imagem. Confira o endereço ou escolha outra.</p></Show>
      <div class="block-image-source"><button type="button" onClick={() => picker.click()}><Icon name="image" size={16}/>Escolher imagem</button><input value={props.src} aria-label="Endereço da imagem" placeholder="ou cole um endereço https://" onChange={(event) => props.onChange({ text: event.currentTarget.value.trim() })}/></div>
    </>}>
      <img src={shown()} alt={props.title} onError={() => setBroken(true)}/>
      <div class="block-image-caption"><input value={props.title} aria-label="Descrição da imagem" placeholder="Descrição da imagem" onInput={(event) => props.onChange({ title: event.currentTarget.value })}/><button type="button" onClick={() => picker.click()}>Trocar</button></div>
    </Show>
  </div>;
}

export function BlockEditor(props: Props) {
  /* Store com reconcile por id: editar um bloco atualiza só aquele campo, sem recriar a lista (antes cada tecla
     recriava o textarea e o foco pulava). */
  const [rows, setRows] = createStore(parse(props.value));
  const blocks = () => rows;
  /* mode "insert": aberto pelo "/" ou pelo +, troca o bloco vazio. mode "turn": aberto pela alça ⠿, transforma o bloco sem perder o texto. */
  const [command, setCommand] = createSignal<{ id: string; index: number; query: string; mode?: "insert" | "turn" } | null>(null);
  const commandItems = (): MenuItem[] => {
    const q = plain(command()?.query.trim() ?? "");
    const kindsList: MenuItem[] = menuOrder.filter(([kind, label]) => !q || plain(label).includes(q) || (kindInfo[kind].words ?? "").includes(q)).map(([kind, label]) => ({ type: "kind", kind, label }));
    if (command()?.mode !== "turn") return kindsList;
    const actions: MenuItem[] = [{ type: "action", action: "duplicate", label: "Duplicar" }, { type: "action", action: "delete", label: "Excluir" }];
    return [...kindsList, ...actions.filter((item) => !q || plain(item.label).includes(q))];
  };
  /* Leitores de tela: o campo em foco aponta para a opção destacada (aria-activedescendant). */
  const optionId = (blockId: string, index: number) => `cmd-${blockId}-${index}`;
  const menuAria = (blockId: string) => command()?.id === blockId ? { "aria-controls": `cmd-${blockId}`, "aria-activedescendant": commandItems().length ? optionId(blockId, command()!.index) : undefined } : {};
  const groupOf = (item: MenuItem) => item.type === "kind" ? kindInfo[item.kind].group : "Ações";
  const choose = (blockId: string, item: MenuItem) => {
    const turn = command()?.mode === "turn"; setCommand(null);
    if (item.type === "action") {
      if (item.action === "delete") { remove(blockId); return; }
      const list = [...blocks()]; const at = list.findIndex((b) => b.id === blockId); if (at < 0) return;
      const copy = { ...list[at], id: id() }; list.splice(at + 1, 0, copy); emit(list); focusAt(copy.id, copy.text.length); return;
    }
    const current = blocks().find((b) => b.id === blockId);
    if (!turn || !current) { change(blockId, { kind: item.kind, text: "", ...(item.kind === "code" ? { language: "" } : {}), ...(item.kind === "toggle" ? { title: "Detalhes" } : {}) }); focusAt(blockId, 0); return; }
    // Imagem e divisor não convertem de/para conteúdo: com algo escrito, o bloco fica e o novo entra logo abaixo.
    const media = (kind: Kind) => kind === "image" || kind === "divider";
    if ((media(item.kind) || media(current.kind)) && item.kind !== current.kind && (current.text.trim() || current.title?.trim())) { add(item.kind, blockId); return; }
    // O título do toggle não se perde: vai para a primeira linha do texto.
    const text = current.kind === "toggle" && item.kind !== "toggle" ? [current.title?.trim(), current.text].filter(Boolean).join("\n") : current.text;
    const next: Block = { id: blockId, kind: item.kind, text, ...(item.kind === "code" ? { language: current.language ?? "" } : {}), ...(item.kind === "toggle" ? { title: current.title || "Detalhes" } : {}) };
    // Só transforma se o resultado sobrevive a salvar e reabrir (ex.: uma linha "---" num subtítulo viraria divisor).
    // Senão, o bloco original fica como está e o novo entra logo abaixo, vazio: nada se perde.
    if ((text.trim() || current.title?.trim()) && !survives(next)) { add(item.kind, blockId); return; }
    change(blockId, next);
    focusAt(blockId, text.length);
  };
  // Fecha o menu ao clicar fora dele (ou fora da alça/+ que o abriu).
  const closeOutside = (event: MouseEvent) => { if (command() && !(event.target as Element).closest?.(".block-command,.block-grip,.block-add")) setCommand(null); };
  document.addEventListener("mousedown", closeOutside); onCleanup(() => document.removeEventListener("mousedown", closeOutside));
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
  const add = (kind: Kind, afterId?: string, openMenu = false) => {
    const next = [...blocks()]; const index = afterId ? next.findIndex((block) => block.id === afterId) + 1 : next.length;
    next.splice(index, 0, { id: id(), kind, text: "", ...(kind === "code" ? { language: "" } : {}), ...(kind === "toggle" ? { title: "Detalhes" } : {}) });
    emit(next); setCommand(openMenu ? { id: next[index].id, index: 0, query: "", mode: "insert" } : null);
    const row = () => document.querySelector<HTMLElement>(`.block-row[data-block-id="${next[index].id}"]`);
    enter(row(), -4, 160);
    requestAnimationFrame(() => row()?.querySelector("textarea")?.focus());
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
  /* Teclado do menu aberto. Tab só fecha (nunca escolhe: não pode acionar Excluir sem querer). */
  const menuKeys = (event: KeyboardEvent) => {
    const open = command(); if (!open) return;
    // Fechar com o foco no próprio menu (imagem, divisor): o foco volta para a alça ⠿ do bloco.
    const fromList = (document.activeElement as Element | null)?.getAttribute?.("role") === "listbox";
    const back = () => { if (fromList) document.querySelector<HTMLElement>(`.block-row[data-block-id="${open.id}"] .block-grip`)?.focus(); };
    if (event.key === "Escape") { event.preventDefault(); setCommand(null); back(); }
    else if (event.key === "Tab") { setCommand(null); back(); if (fromList) event.preventDefault(); }
    else if (event.key === "Backspace" && !open.query && open.mode !== "turn") { event.preventDefault(); setCommand(null); }
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); const count = commandItems().length; if (count) { const delta = event.key === "ArrowDown" ? 1 : -1; setCommand((old) => old ? { ...old, index: (old.index + delta + count) % count } : old); } }
    else if (event.key === "Backspace") { event.preventDefault(); setCommand((old) => old ? { ...old, query: old.query.slice(0, -1), index: 0 } : old); }
    else if (event.key === "Enter") { event.preventDefault(); const selected = commandItems()[open.index]; if (selected) choose(open.id, selected); else setCommand(null); }
    else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) { event.preventDefault(); setCommand((old) => old ? { ...old, query: old.query + event.key, index: 0 } : old); }
  };
  /* Blocos sem o atalho no próprio campo (callout, toggle, divisor, imagem): o teclado do menu vem por aqui. */
  const menuKeysElsewhere = (event: KeyboardEvent) => { if (command() && !(document.activeElement as Element | null)?.closest?.("[data-menu-keys]")) menuKeys(event); };
  document.addEventListener("keydown", menuKeysElsewhere, true); onCleanup(() => document.removeEventListener("keydown", menuKeysElsewhere, true));
  // A opção escolhida pelas setas fica sempre visível na lista.
  createEffect(on(() => command()?.index, () => requestAnimationFrame(() => document.querySelector(".block-command [aria-selected=true]")?.scrollIntoView({ block: "nearest" }))));
  const shortcut = (event: KeyboardEvent, block: Block) => {
    if (event.ctrlKey && event.shiftKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      const currentIndex = blocks().findIndex((item) => item.id === block.id);
      const destination = currentIndex + (event.key === "ArrowUp" ? -1 : 1);
      if (destination >= 0 && destination < blocks().length) { event.preventDefault(); move(block.id, blocks()[destination].id); }
      return;
    }
    if (event.isComposing || event.key === "Process") return;
    if (command()?.id === block.id) { menuKeys(event); return; }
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
        const previousField = fieldOf(block.id);
        const freshField = fieldOf(fresh.id);
        if (previousField) fitHeight(previousField);
        if (freshField) fitHeight(freshField);
        enter(freshField?.closest(".block-row"), -4, 160);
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
      if ((event.key === "ArrowUp" && caret === 0) || (event.key === "ArrowDown" && caret === target.value.length)) {
        const list = blocks(); const at = list.findIndex((item) => item.id === block.id);
        const other = list[at + (event.key === "ArrowUp" ? -1 : 1)];
        const field = other ? fieldOf(other.id) : event.key === "ArrowUp" ? document.querySelector<HTMLTextAreaElement>(".title-input") : null;
        if (field) { event.preventDefault(); field.focus(); const pos = event.key === "ArrowUp" ? field.value.length : 0; field.setSelectionRange(pos, pos); return; }
      }
    }
    if (event.key === "/" && !block.text && target.selectionStart === 0) { event.preventDefault(); setCommand({ id: block.id, index: 0, query: "", mode: "insert" }); return; }
    if (event.key === " " && target.selectionStart === target.value.length) {
      const shortcutKinds: Record<string, Kind> = { "#": "heading2", "##": "heading2", "###": "heading3", "-": "bullet", "1.": "number", "[]": "task", ">": "quote", "```": "code" };
      const kind = shortcutKinds[block.text];
      if (kind) { event.preventDefault(); change(block.id, { kind, text: "", ...(kind === "code" ? { language: "" } : {}) }); }
    }
  };
  /* Mudar a largura (janela, barra lateral) muda a quebra das linhas: sem reajustar, o texto ficava cortado embaixo. */
  let width = 0, root!: HTMLDivElement;
  const refitAll = () => root.querySelectorAll("textarea").forEach((field) => { field.style.height = ""; fitText(field); });
  const refit = new ResizeObserver(([entry]) => { const next = Math.round(entry.contentRect.width); if (next !== width) { width = next; refitAll(); } });
  // Trocar fonte, tamanho ou espaçamento nas Configurações também muda a altura do texto.
  createEffect(on(() => [settings().font, settings().size, settings().density], () => requestAnimationFrame(refitAll), { defer: true }));
  onCleanup(() => refit.disconnect());
  return <div class="block-editor" aria-label="Editor em blocos" ref={(el) => { root = el; refit.observe(el); }}>
    <For each={blocks()}>{(block, index) => <div class="block-row" data-block-id={block.id} data-kind={block.kind} onDragOver={(event) => { if (event.dataTransfer?.types.includes("Files") || event.dataTransfer?.types.includes("text/memobot-block")) { event.preventDefault(); event.currentTarget.classList.add("is-drop-target"); } }} onDragLeave={(event) => event.currentTarget.classList.remove("is-drop-target")} onDrop={(event) => { event.currentTarget.classList.remove("is-drop-target"); const files = [...(event.dataTransfer?.files ?? [])]; if (files.length) { event.preventDefault(); void insertFiles(block.id, files); return; } event.preventDefault(); const from = event.dataTransfer?.getData("text/memobot-block"); if (from) move(from, block.id); }}>
      <div class="block-controls">
        <button class="block-add" aria-label="Adicionar bloco abaixo" title="Adicionar bloco abaixo" onClick={() => add("paragraph", block.id, true)}><Icon name="plus" size={16}/></button>
        <button class="block-grip" draggable="true" aria-label="Opções do bloco" aria-haspopup="listbox" aria-expanded={command()?.id === block.id && command()?.mode === "turn"} title="Clique para opções · arraste para mover" onClick={() => { if (command()?.id === block.id && command()?.mode === "turn") { setCommand(null); return; } setCommand({ id: block.id, index: 0, query: "", mode: "turn" }); const field = fieldOf(block.id); if (field) field.focus(); else requestAnimationFrame(() => document.getElementById(`cmd-${block.id}`)?.focus()); }} onDragStart={(event) => { setCommand(null); event.dataTransfer?.setData("text/memobot-block", block.id); if (event.dataTransfer) event.dataTransfer.effectAllowed = "move"; }}>⠿</button>
      </div>
      <Show when={block.kind === "divider"} fallback={
        <Show when={block.kind === "image"} fallback={
          <Show when={block.kind === "toggle" || block.kind === "callout"} fallback={
            <Show when={block.kind === "code"} fallback={
              <div class="block-text-wrap" classList={{ [`is-${block.kind}`]: true }}>
                <Show when={block.kind === "task"}><input type="checkbox" aria-label="Concluir tarefa" checked={block.checked} onChange={(event) => change(block.id, { checked: event.currentTarget.checked })}/></Show>
                <textarea {...menuAria(block.id)} rows={1} value={block.text} ref={fitHeight} placeholder={placeholderOf(block.kind)} aria-label={`${kinds.find(([kind]) => kind === block.kind)?.[1] ?? "Texto"}`} onInput={(event) => { const input = event.currentTarget; fitText(input); change(block.id, { text: input.value }); }} data-menu-keys onKeyDown={(event) => shortcut(event, block)} onPaste={(event) => { const files = [...(event.clipboardData?.files ?? [])]; if (files.length) { event.preventDefault(); void insertFiles(block.id, files); } }} onContextMenu={(event) => { if (props.onContextMenu) { event.preventDefault(); props.onContextMenu(event, event.currentTarget, (value) => applyContextValue(block.id, value)); } }}/>
              </div>
            }>
              <div class="block-code">
                <div class="block-code-header"><span>Código</span><input value={block.language ?? ""} aria-label="Linguagem do código" placeholder="linguagem" onInput={(event) => change(block.id, { language: event.currentTarget.value })}/></div>
                <div class="block-code-area"><pre aria-hidden="true" innerHTML={highlight(block.text, block.language ?? "")}/><textarea {...menuAria(block.id)} rows={2} value={block.text} ref={fitHeight} aria-label="Código" spellcheck="false" onInput={(event) => { const input = event.currentTarget; input.style.height = "auto"; input.style.height = `${input.scrollHeight}px`; const pre = input.previousElementSibling as HTMLElement | null; if (pre) { pre.scrollTop = input.scrollTop; pre.scrollLeft = input.scrollLeft; } change(block.id, { text: input.value }); }} onScroll={(event) => { const pre = event.currentTarget.previousElementSibling as HTMLElement | null; if (pre) { pre.scrollTop = event.currentTarget.scrollTop; pre.scrollLeft = event.currentTarget.scrollLeft; } }} data-menu-keys onKeyDown={(event) => shortcut(event, block)} onPaste={(event) => { const files = [...(event.clipboardData?.files ?? [])]; if (files.length) { event.preventDefault(); void insertFiles(block.id, files); } }} onContextMenu={(event) => { if (props.onContextMenu) { event.preventDefault(); props.onContextMenu(event, event.currentTarget, (value) => applyContextValue(block.id, value)); } }}/></div>
              </div>
            </Show>
          }>
            <section class={`block-callout ${block.kind}`}>
              <Show when={block.kind === "toggle"}><input class="block-toggle-title" value={block.title ?? ""} placeholder="Título do toggle" aria-label="Título do toggle" onInput={(event) => change(block.id, { title: event.currentTarget.value })}/></Show>
              <textarea {...menuAria(block.id)} rows={1} value={block.text} ref={fitHeight} placeholder={block.kind === "callout" ? "Escreva uma chamada" : "Conteúdo do toggle"} aria-label={block.kind === "callout" ? "Conteúdo do callout" : "Conteúdo do toggle"} onInput={(event) => { const input = event.currentTarget; input.style.height = "auto"; input.style.height = `${input.scrollHeight}px`; change(block.id, { text: input.value }); }}/>
            </section>
          </Show>
        }>
          <ImageBlock title={block.title ?? ""} src={block.text} onChange={(patch) => change(block.id, patch)} onError={props.onError}/>
        </Show>
      }><hr/></Show>
      <Show when={command()?.id === block.id}><div class="block-command" id={`cmd-${block.id}`} tabIndex={-1} aria-activedescendant={commandItems().length ? optionId(block.id, command()!.index) : undefined} classList={{ turn: command()?.mode === "turn" }} role="listbox" aria-label={command()?.mode === "turn" ? "Transformar bloco" : "Inserir bloco"} ref={(el) => requestAnimationFrame(() => el.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" }))}>
        <div class="block-command-query">{command()?.query ? <>Buscar: <b>{command()?.query}</b></> : command()?.mode === "turn" ? "Transformar em" : "Inserir bloco · digite para filtrar"}</div>
        <For each={commandItems()}>{(item, commandIndex) => { const first = () => commandIndex() === 0 || groupOf(commandItems()[commandIndex() - 1]) !== groupOf(item); const info = item.type === "kind" ? kindInfo[item.kind] : null; return <>
          <Show when={!command()?.query && first()}><div class="block-command-group">{groupOf(item)}</div></Show>
          <button role="option" id={optionId(block.id, commandIndex())} tabIndex={-1} classList={{ danger: item.type === "action" && item.action === "delete", current: item.type === "kind" && command()?.mode === "turn" && block.kind === item.kind }} aria-selected={command()?.index === commandIndex()} onMouseMove={() => { if (command()?.index !== commandIndex()) setCommand((old) => old ? { ...old, index: commandIndex() } : old); }} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(block.id, item)}>
            <span class="block-command-icon"><Icon name={info?.icon ?? (item.type === "action" && item.action === "delete" ? "trash" : "duplicate")}/></span>
            <span class="block-command-text"><span>{item.label}</span><Show when={info}><small>{info!.about}</small></Show></span>
            <Show when={info?.hint}><kbd>{info!.hint}</kbd></Show>
          </button>
        </>; }}</For>
        <Show when={commandItems().length === 0}><div class="block-command-empty">Nenhum bloco com “{command()?.query}”</div></Show>
      </div></Show>
    </div>}</For>
    {/* Como no Notion: clicar no espaço abaixo do último bloco continua escrevendo (sem botão de "adicionar bloco"). */}
    <div class="block-tail" aria-hidden="true" onMouseDown={(event) => { event.preventDefault(); const last = blocks()[blocks().length - 1]; if (last && last.kind === "paragraph" && !last.text) fieldOf(last.id)?.focus(); else add("paragraph"); }}/>
  </div>;
}
