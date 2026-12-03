import { cellRef, evaluate, formatNumber, parseRef, runCalc } from "./calc";
import { parseChart, renderChart } from "./chart";

/** Markdown → HTML seguro (todo texto é escapado). Suporta títulos, listas, tarefas, citações, código,
 *  divisores, tabelas GFM com fórmulas (=soma(B1:B3)), blocos ```calc, ```grafico, ```math/$$ e $inline$. */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const attr = esc;

/** Cores no estilo Notion: [texto]{azul} pinta o texto, [texto]{fundo-azul} marca o fundo, ==texto== é marca-texto. */
export const colors = ["cinza", "marrom", "laranja", "amarelo", "verde", "azul", "roxo", "rosa", "vermelho"] as const;
const colorRe = new RegExp(`\\[([^\\]\\n]+)\\]\\{(fundo-)?(${colors.join("|")})\\}`, "g");
const imageRe = /!\[([^\]]*)\]\(((?:https?:\/\/|data:image\/(?:png|jpe?g|gif|webp);base64,|memo:)[^)\s]+)\)/g;
const fileRe = /\[([^\]]+)\]\((memo:[a-z0-9]+|data:(?!text\/html|image\/svg)[\w.+-]+\/[\w.+-]+;base64,[A-Za-z0-9+/=]+)\)/g;
/** memo:<id> aponta para um arquivo guardado no app; o Reader liga o endereço real depois. */
const assetAttr = (url: string, attrName: "src" | "href") => (url.startsWith("memo:") ? `data-asset="${attr(url.slice(5))}"${attrName === "href" ? ' href="#"' : ""}` : `${attrName}="${attr(url)}"`);

export function inline(src: string): string {
  const stash: string[] = []; const keep = (html: string) => `\u0000${stash.push(html) - 1}\u0000`;
  let s = src
    .replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`))
    .replace(/\[\[([^\]\n|]+)\|([a-zA-Z0-9-]+)\]\]/g, (_, label, id) => keep(`<a class="wiki-link" href="#" data-wiki-page="${attr(id)}">${esc(label)}</a>`))
    .replace(/(?<![\\$])\$([^\s$](?:[^$]*?[^\s$])?)\$(?![\p{L}\p{N}$])/gu, (_, tex) => keep(`<span class="math" data-tex="${attr(tex)}">${esc(tex)}</span>`))
    .replace(imageRe, (_, alt, url) => keep(`<img class="inline-img" ${assetAttr(url, "src")} alt="${attr(alt)}" loading="lazy"/>`))
    .replace(fileRe, (_, label, url) => keep(`<a class="file-chip" ${assetAttr(url, "href")} download="${attr(label)}">${esc(label)}</a>`))
    .replace(/\[([^\]]+)\]\(((?:https?:|mailto:)[^)\s]+)\)/g, (_, label, url) => keep(`<a href="${attr(url)}" target="_blank" rel="noreferrer">${esc(label)}</a>`));
  s = esc(s)
    .replace(colorRe, (_, text, bg, color) => `<span class="${bg ? "bg" : "c"}-${color}">${text}</span>`)
    .replace(/==([^=\n]+?)==/g, "<mark>$1</mark>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, "$1<em>$2</em>")
    .replace(/~~(.+?)~~/g, "<s>$1</s>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[Number(i)]);
}

const parseCellNumber = (raw: string) => {
  let t = raw.replace(/R\$|US\$|€|\s/g, ""); const pct = t.endsWith("%"); if (pct) t = t.slice(0, -1);
  if (t.includes(",") && t.includes(".")) t = t.replace(/\./g, "").replace(",", "."); else t = t.replace(",", ".");
  const n = Number(t); return t === "" || !Number.isFinite(n) ? NaN : pct ? n / 100 : n;
};

function renderTable(rows: string[][], aligns: string[]): string {
  const [head, ...body] = rows; const cache = new Map<string, number>(); const visiting = new Set<string>();
  const valueAt = (ref: string): number => {
    const { row, col } = parseRef(ref);
    if (col >= head.length || row >= body.length) throw new Error(`Referência fora da tabela: ${ref}`);
    ref = cellRef(col, row);
    if (cache.has(ref)) return cache.get(ref)!;
    if (visiting.has(ref)) throw new Error("Referência circular");
    if (visiting.size >= 128) throw new Error("Cadeia de referências longa demais");
    const raw = (body[row][col] ?? "").trim();
    visiting.add(ref);
    try {
      const value = raw.startsWith("=") ? evaluate(raw.slice(1), {}, valueAt) : parseCellNumber(raw);
      if (Array.isArray(value)) throw new Error("Use uma função para calcular com um intervalo");
      const numeric = Number.isNaN(value) ? 0 : value;
      cache.set(ref, numeric);
      return numeric;
    } finally { visiting.delete(ref); }
  };
  const cell = (raw: string, r: number, c: number, tag: "td" | "th") => {
    const align = aligns[c] ? ` style="text-align:${aligns[c]}"` : "";
    if (tag === "td" && raw.trim().startsWith("=")) {
      const ref = cellRef(c, r);
      try { return `<td class="formula"${align} title="${attr(raw.trim())}">${formatNumber(valueAt(ref))}</td>`; }
      catch (e) { return `<td class="formula error"${align} title="${attr(e instanceof Error ? e.message : "Erro")}">#erro</td>`; }
    }
    const numeric = tag === "td" && !Number.isNaN(parseCellNumber(raw)) ? ' class="num"' : "";
    return `<${tag}${numeric}${align}>${inline(raw.trim())}</${tag}>`;
  };
  return `<div class="table-wrap"><table><thead><tr>${head.map((h, c) => cell(h, -1, c, "th")).join("")}</tr></thead><tbody>${body.map((r, ri) => `<tr>${head.map((_, c) => cell(r[c] ?? "", ri, c, "td")).join("")}</tr>`).join("")}</tbody></table></div>`;
}

const splitRow = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, "|"));

function renderFence(lang: string, code: string): string {
  const l = lang.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  try {
    if (["grafico", "chart"].includes(l)) return renderChart(parseChart(code));
    if (["calc", "calculo", "conta", "contas"].includes(l)) {
      return `<div class="calc">${runCalc(code).map((line) => line.comment ? `<div class="calc-comment">${esc(line.source)}</div>` : !line.source ? `<div class="calc-gap"></div>`
        : `<div class="calc-line${line.error ? " error" : ""}"><span class="calc-src">${esc(line.source)}</span><span class="calc-out">${line.error ? esc(line.error) : formatNumber(line.value!)}</span></div>`).join("")}</div>`;
    }
    if (["math", "latex", "tex", "formula"].includes(l)) return `<div class="math-block" data-tex="${attr(code)}">${esc(code)}</div>`;
  } catch (e) { return `<div class="block-error">${esc(e instanceof Error ? e.message : "Erro")}<pre>${esc(code)}</pre></div>`; }
  return `<pre class="code"${lang ? ` data-lang="${attr(lang)}"` : ""}><code>${esc(code)}</code></pre>`;
}

export function renderMarkdown(src: string): string {
  const lines = src.split("\n"); const out: string[] = []; let i = 0;
  const isTableSep = (l?: string) => !!l && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith(":::toggle")) {
      const title = line.slice(":::toggle".length).trim(); const body: string[] = []; i++;
      while (i < lines.length && lines[i].trim() !== ":::") body.push(lines[i++]); i++;
      out.push(`<details class="reader-toggle"><summary>${inline(title || "Detalhes")}</summary><div>${renderMarkdown(body.join("\n"))}</div></details>`); continue;
    }
    if (line.trim() === ":::callout") {
      const body: string[] = []; i++;
      while (i < lines.length && lines[i].trim() !== ":::") body.push(lines[i++]); i++;
      out.push(`<aside class="reader-callout">${renderMarkdown(body.join("\n"))}</aside>`); continue;
    }
    const fence = /^```\s*([\wÀ-ſ-]*)\s*$/.exec(line);
    if (fence) { const body: string[] = []; i++; while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++]); i++; out.push(renderFence(fence[1], body.join("\n"))); continue; }
    if (/^\$\$\s*$/.test(line)) { const body: string[] = []; i++; while (i < lines.length && !/^\$\$\s*$/.test(lines[i])) body.push(lines[i++]); i++; out.push(renderFence("math", body.join("\n"))); continue; }
    if (line.includes("|") && isTableSep(lines[i + 1])) {
      const aligns = splitRow(lines[i + 1]).map((c) => (/^\s*:-+:\s*$/.test(c) ? "center" : /-+:\s*$/.test(c) ? "right" : /^\s*:-/.test(c) ? "left" : ""));
      const rows = [splitRow(line)]; i += 2; while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(splitRow(lines[i++]));
      out.push(renderTable(rows, aligns)); continue;
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line); if (h) { out.push(`<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`); i++; continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(line)) { out.push("<hr/>"); i++; continue; }
    if (/^>\s?/.test(line)) { const body: string[] = []; while (i < lines.length && /^>\s?/.test(lines[i])) body.push(lines[i++].replace(/^>\s?/, "")); out.push(`<blockquote>${body.map(inline).join("<br/>")}</blockquote>`); continue; }
    const listRe = /^(\s*)(- \[[ xX]\] |[-*+] |\d+\. )(.*)$/;
    if (listRe.test(line)) {
      const ordered = /^\s*\d+\. /.test(line); const items: string[] = [];
      while (i < lines.length && listRe.test(lines[i]) && /^\s*\d+\. /.test(lines[i]) === ordered) {
        const [, indent, marker, text] = listRe.exec(lines[i])!; const pad = ` style="margin-left:${Math.floor(indent.length / 2) * 22}px"`;
        const task = /^- \[([ xX])\] $/.exec(marker);
        items.push(task ? `<li class="task${task[1] !== " " ? " done" : ""}"${pad}><input type="checkbox" data-line="${i}"${task[1] !== " " ? " checked" : ""} aria-label="Concluir tarefa"/><span>${inline(text)}</span></li>` : `<li${pad}>${inline(text)}</li>`);
        i++;
      }
      out.push(ordered ? `<ol>${items.join("")}</ol>` : `<ul${items.some((x) => x.startsWith('<li class="task')) ? ' class="tasks"' : ""}>${items.join("")}</ul>`); continue;
    }
    if (!line.trim()) { i++; continue; }
    const para: string[] = []; while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|```|\$\$|>|\s*[-*+] |\s*\d+\. |---\s*$)/.test(lines[i]) && !(lines[i].includes("|") && isTableSep(lines[i + 1]))) para.push(lines[i++]);
    if (!para.length) { para.push(lines[i++]); }
    out.push(`<p>${para.map(inline).join("<br/>")}</p>`);
  }
  return out.join("");
}

/** Converte fórmulas TeX depois de renderizar; o KaTeX só é baixado quando a página tem matemática. */
export async function hydrateMath(root: HTMLElement) {
  const nodes = root.querySelectorAll<HTMLElement>("[data-tex]"); if (!nodes.length) return;
  const [{ default: katex }] = await Promise.all([import("katex"), import("katex/dist/katex.min.css")]);
  nodes.forEach((node) => { node.innerHTML = katex.renderToString(node.dataset.tex ?? "", { displayMode: node.classList.contains("math-block"), throwOnError: false, trust: false, strict: "ignore" }); });
}
