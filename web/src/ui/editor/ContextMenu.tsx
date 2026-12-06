import { For, type JSX, Show, createSignal, onCleanup, onMount } from "solid-js";
import { colors } from "../blocks/markdown";
import { fileToMarkdown } from "./assets";
import { Icon } from "../icons";
export { fileToMarkdown };

/** Menu do botão direito no editor, no estilo do Notion. Trabalha direto no texto Markdown da página. */
type Edit = { value: string; start: number; end: number };
type Props = { x: number; y: number; editor: HTMLTextAreaElement; onChange: (value: string) => void; onClose: () => void; onError: (text: string) => void };
type Sub = "cor" | "transformar" | null;

const colorNames: Record<(typeof colors)[number], string> = { cinza: "Cinza", marrom: "Marrom", laranja: "Laranja", amarelo: "Amarelo", verde: "Verde", azul: "Azul", roxo: "Roxo", rosa: "Rosa", vermelho: "Vermelho" };
const blockPrefix = /^(\s*)(#{1,3} |- \[[ xX]\] |[-*] |\d+\. |> )?/;
const turnInto: [string, string, string][] = [["Texto", "", "text"], ["Título 1", "# ", "heading1"], ["Título 2", "## ", "heading2"], ["Título 3", "### ", "heading3"], ["Lista", "- ", "bullet"], ["Lista numerada", "1. ", "number"], ["Tarefa", "- [ ] ", "task"], ["Citação", "> ", "quote"]];
export function EditorContextMenu(props: Props) {
  const [sub, setSub] = createSignal<Sub>(null);
  const [pos, setPos] = createSignal({ x: props.x, y: props.y });
  let ref!: HTMLDivElement; let fileRef!: HTMLInputElement; let imageRef!: HTMLInputElement;
  const sel0 = { start: props.editor.selectionStart, end: props.editor.selectionEnd };
  const hasSelection = sel0.end > sel0.start;

  const commit = (e: Edit) => {
    props.onChange(e.value); props.onClose();
    setTimeout(() => { props.editor.focus(); props.editor.setSelectionRange(e.start, e.end); }, 0);
  };
  const value = () => props.editor.value;
  /** Intervalo das linhas tocadas pela seleção. */
  const lineRange = () => { const v = value(); const a = v.lastIndexOf("\n", sel0.start - 1) + 1; let b = v.indexOf("\n", Math.max(sel0.end - (hasSelection && v[sel0.end - 1] === "\n" ? 1 : 0), sel0.start)); if (b < 0) b = v.length; return { a, b }; };
  /** Sem seleção, age sobre o conteúdo da linha atual (como o bloco no Notion). */
  const target = () => {
    if (hasSelection) return { start: sel0.start, end: sel0.end };
    const { a, b } = lineRange(); const line = value().slice(a, b); const pre = blockPrefix.exec(line)![0].length;
    return { start: a + pre, end: b };
  };
  const wrap = (left: string, right = left) => {
    const v = value(); const t = target(); const text = v.slice(t.start, t.end);
    if (text.startsWith(left) && text.endsWith(right) && text.length >= left.length + right.length) { // alterna: remove se já tem
      const inner = text.slice(left.length, text.length - right.length);
      return commit({ value: v.slice(0, t.start) + inner + v.slice(t.end), start: t.start, end: t.start + inner.length });
    }
    commit({ value: v.slice(0, t.start) + left + text + right + v.slice(t.end), start: t.start + left.length, end: t.start + left.length + text.length });
  };
  const stripColor = (text: string) => text.replace(/^\[([^\]\n]+)\]\{(?:fundo-)?[a-z]+\}$/, "$1").replace(/^==([^=\n]+)==$/, "$1");
  const color = (c: string | null, bg = false) => {
    const v = value(); const t = target(); const text = stripColor(v.slice(t.start, t.end));
    if (!text.trim()) return props.onClose();
    const out = c ? `[${text}]{${bg ? "fundo-" : ""}${c}}` : text;
    const off = c ? 1 : 0;
    commit({ value: v.slice(0, t.start) + out + v.slice(t.end), start: t.start + off, end: t.start + off + text.length });
  };
  const transform = (prefix: string) => {
    const v = value(); const { a, b } = lineRange();
    const lines = v.slice(a, b).split("\n").map((l, i) => { const m = blockPrefix.exec(l)!; const body = l.slice(m[0].length); return m[1] + (prefix === "1. " ? `${i + 1}. ` : prefix) + body; });
    const out = lines.join("\n");
    commit({ value: v.slice(0, a) + out + v.slice(b), start: a + out.length, end: a + out.length });
  };
  const codeBlock = () => { const v = value(); const { a, b } = lineRange(); const body = v.slice(a, b); const out = "```\n" + body + "\n```"; commit({ value: v.slice(0, a) + out + v.slice(b), start: a + 4, end: a + 4 + body.length }); };
  const link = () => {
    const v = value(); const t = target(); const text = v.slice(t.start, t.end) || "link"; const out = `[${text}](https://)`;
    const caret = t.start + text.length + 3; commit({ value: v.slice(0, t.start) + out + v.slice(t.end), start: caret, end: caret + 8 });
  };
  const insertAtLine = (md: string) => {
    const v = value(); const { b } = lineRange(); const lineEmpty = !v.slice(lineRange().a, b).trim();
    const at = lineEmpty ? lineRange().a : b; const out = lineEmpty ? md : `\n${md}`;
    const end = lineEmpty ? v.slice(0, at) + out + v.slice(b) : v.slice(0, at) + out + v.slice(at);
    commit({ value: end, start: at + out.length, end: at + out.length });
  };
  const upload = async (file?: File | null) => {
    if (!file) return;
    try { insertAtLine(await fileToMarkdown(file)); } catch (e) { props.onClose(); props.onError(e instanceof Error ? e.message : "Não foi possível enviar o arquivo."); }
  };
  const clipboard = async (kind: "cut" | "copy" | "paste") => {
    const v = value(); const t = { start: sel0.start, end: sel0.end };
    try {
      if (kind === "paste") { const text = await navigator.clipboard.readText(); return commit({ value: v.slice(0, t.start) + text + v.slice(t.end), start: t.start + text.length, end: t.start + text.length }); }
      await navigator.clipboard.writeText(v.slice(t.start, t.end));
      if (kind === "cut") return commit({ value: v.slice(0, t.start) + v.slice(t.end), start: t.start, end: t.start });
      commit({ value: v, start: t.start, end: t.end });
    } catch { props.onClose(); props.onError(kind === "paste" ? "Use ⌘V para colar." : "Não consegui acessar a área de transferência."); }
  };
  const duplicate = () => { const v = value(); const { a, b } = lineRange(); const block = v.slice(a, b); commit({ value: v.slice(0, b) + "\n" + block + v.slice(b), start: b + 1 + block.length, end: b + 1 + block.length }); };
  const remove = () => { const v = value(); const { a, b } = lineRange(); const cut = b < v.length ? b + 1 : a > 0 ? a - 1 : b; const [s, e] = b < v.length ? [a, cut] : [cut, b]; commit({ value: v.slice(0, s) + v.slice(e), start: s, end: s }); };

  // Posiciona dentro da janela, fecha com Esc / clique fora / rolagem, e navega com as setas.
  onMount(() => {
    const r = ref.getBoundingClientRect();
    setPos({ x: Math.max(8, Math.min(props.x, innerWidth - r.width - 8)), y: Math.max(8, Math.min(props.y, innerHeight - r.height - 8)) });
    ref.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
    const down = (e: MouseEvent) => { if (!ref.contains(e.target as Node)) props.onClose(); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (sub()) { setSub(null); focusParent(); } else { props.onClose(); props.editor.focus(); } return; }
      const scope = (document.activeElement?.closest(".ctx-sub") ?? ref.querySelector(".ctx-main")) as HTMLElement | null; if (!scope) return;
      const items = [...scope.querySelectorAll<HTMLElement>(":scope > [role=menuitem], :scope > .ctx-row > [role=menuitem], :scope > .ctx-swatches > [role=menuitem]")];
      const i = items.indexOf(document.activeElement as HTMLElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus(); }
      if (e.key === "ArrowRight") { const s = (document.activeElement as HTMLElement)?.dataset.sub as Sub; if (s) { e.preventDefault(); setSub(s); setTimeout(() => ref.querySelector<HTMLElement>(".ctx-sub [role=menuitem]")?.focus(), 0); } }
      if (e.key === "ArrowLeft" && document.activeElement?.closest(".ctx-sub")) { e.preventDefault(); setSub(null); focusParent(); }
    };
    const close = (e?: Event) => { if (e?.target instanceof Node && ref.contains(e.target)) return; props.onClose(); };
    window.addEventListener("mousedown", down, true); window.addEventListener("keydown", key, true); window.addEventListener("resize", close); document.addEventListener("scroll", close, true);
    onCleanup(() => { window.removeEventListener("mousedown", down, true); window.removeEventListener("keydown", key, true); window.removeEventListener("resize", close); document.removeEventListener("scroll", close, true); });
  });
  const focusParent = () => setTimeout(() => ref.querySelector<HTMLElement>(".ctx-main [aria-expanded=true], .ctx-main [data-sub]")?.focus(), 0);
  // Intenção de hover: com um submenu aberto, espera um pouco antes de trocar, para o mouse chegar até ele.
  let hoverTimer: number | undefined;
  const hoverSub = (next: Sub) => { clearTimeout(hoverTimer); if (next === sub()) return; hoverTimer = window.setTimeout(() => setSub(next), sub() ? 220 : 60); };
  const holdSub = () => clearTimeout(hoverTimer);
  onCleanup(() => clearTimeout(hoverTimer));
  const subLeft = () => pos().x + 240 + 220 > innerWidth;

  const Item = (p: { icon?: JSX.Element; label: string; hint?: string; onClick?: () => void; sub?: Sub; danger?: boolean; disabled?: boolean }) =>
    <button role="menuitem" class="ctx-item" classList={{ danger: p.danger, open: !!p.sub && sub() === p.sub }} disabled={p.disabled} data-sub={p.sub ?? undefined} aria-haspopup={p.sub ? "menu" : undefined} aria-expanded={p.sub ? sub() === p.sub : undefined}
      onMouseEnter={(e) => { if (!e.currentTarget.closest(".ctx-sub")) hoverSub(p.sub ?? null); }} onClick={() => (p.sub ? setSub(p.sub) : p.onClick?.())}>
      <span class="ctx-icon" aria-hidden="true">{p.icon}</span><span class="ctx-label">{p.label}</span>
      <Show when={p.hint}><kbd>{p.hint}</kbd></Show><Show when={p.sub}><span class="ctx-go" aria-hidden="true">›</span></Show>
    </button>;
  const Sep = () => <div class="ctx-sep" role="separator"/>;

  return <div ref={ref} class="ctx" style={{ left: `${pos().x}px`, top: `${pos().y}px` }} onContextMenu={(e) => e.preventDefault()}>
    <div class="ctx-main" role="menu" aria-label="Opções do texto">
      <div class="ctx-row" role="group" aria-label="Formatação">
        <button role="menuitem" class="ctx-fmt" title="Negrito" aria-label="Negrito" onClick={() => wrap("**")}><b>B</b></button>
        <button role="menuitem" class="ctx-fmt" title="Itálico" aria-label="Itálico" onClick={() => wrap("*")}><i>I</i></button>
        <button role="menuitem" class="ctx-fmt" title="Tachado" aria-label="Tachado" onClick={() => wrap("~~")}><s>S</s></button>
        <button role="menuitem" class="ctx-fmt" title="Código" aria-label="Código" onClick={() => wrap("`")}><code>{"<>"}</code></button>
        <button role="menuitem" class="ctx-fmt" title="Marca-texto" aria-label="Marca-texto" onClick={() => wrap("==")}><span class="ctx-mark">A</span></button>
        <button role="menuitem" class="ctx-fmt" title="Link" aria-label="Link" onClick={link}><Icon name="arrowOut" size={15}/></button>
      </div>
      <Sep/>
      <Item icon={<span class="ctx-a">A</span>} label="Cor" sub="cor"/>
      <Item icon={<Icon name="swap" size={15}/>} label="Transformar em" sub="transformar"/>
      <Sep/>
      <Item icon={<Icon name="image" size={15}/>} label="Enviar imagem…" onClick={() => imageRef.click()}/>
      <Item icon={<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M10.5 4.5 5.2 9.8a1.6 1.6 0 0 0 2.3 2.3l5.6-5.6a3 3 0 0 0-4.2-4.2L3.3 7.9a4.3 4.3 0 0 0 6.1 6.1l4.1-4.1"/></svg>} label="Enviar arquivo…" onClick={() => fileRef.click()}/>
      <Sep/>
      <Item icon={<Icon name="cut" size={15}/>} label="Recortar" hint="⌘X" disabled={!hasSelection} onClick={() => void clipboard("cut")}/>
      <Item icon={<Icon name="copy" size={15}/>} label="Copiar" hint="⌘C" disabled={!hasSelection} onClick={() => void clipboard("copy")}/>
      <Item icon={<Icon name="paste" size={15}/>} label="Colar" hint="⌘V" onClick={() => void clipboard("paste")}/>
      <Sep/>
      <Item icon={<Icon name="duplicate" size={15}/>} label="Duplicar bloco" onClick={duplicate}/>
      <Item icon={<Icon name="trash" size={15}/>} label="Excluir bloco" danger onClick={remove}/>
    </div>

    <Show when={sub() === "cor"}>
      <div class="ctx-sub" onMouseEnter={holdSub} onMouseMove={holdSub} classList={{ left: subLeft() }} role="menu" aria-label="Cor" style={{ top: `${(ref?.querySelector<HTMLElement>("[data-sub=cor]")?.offsetTop ?? 40) - 6}px` }}>
        <div class="ctx-caption">Cor do texto</div>
        <Item icon={<span class="ctx-a">A</span>} label="Padrão" onClick={() => color(null)}/>
        <For each={colors}>{(c) => <Item icon={<span class={`ctx-a c-${c}`}>A</span>} label={colorNames[c]} onClick={() => color(c)}/>}</For>
        <div class="ctx-caption">Cor de fundo</div>
        <For each={colors}>{(c) => <Item icon={<span class={`ctx-a ctx-bg bg-${c}`}>A</span>} label={`Fundo ${colorNames[c].toLowerCase()}`} onClick={() => color(c, true)}/>}</For>
      </div>
    </Show>
    <Show when={sub() === "transformar"}>
      <div class="ctx-sub" onMouseEnter={holdSub} onMouseMove={holdSub} classList={{ left: subLeft() }} role="menu" aria-label="Transformar em" style={{ top: `${(ref?.querySelector<HTMLElement>("[data-sub=transformar]")?.offsetTop ?? 70) - 6}px` }}>
        <For each={turnInto}>{([label, prefix, icon]) => <Item icon={<Icon name={icon} size={15}/>} label={label} onClick={() => transform(prefix)}/>}</For>
        <Item icon={<Icon name="code" size={15}/>} label="Código" onClick={codeBlock}/>
      </div>
    </Show>

    <input ref={imageRef} type="file" accept="image/*" hidden onChange={(e) => { void upload(e.currentTarget.files?.[0]); e.currentTarget.value = ""; }}/>
    <input ref={fileRef} type="file" hidden onChange={(e) => { void upload(e.currentTarget.files?.[0]); e.currentTarget.value = ""; }}/>
  </div>;
}
