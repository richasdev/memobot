/** Motor de contas seguro (sem eval).
 *  Números aceitam "." ou "," como decimal; argumentos de função separados por ";" (como no Excel em português).
 *  Operadores: + - * / ^ % (percentual), parênteses. Referências de célula (A1) e intervalos (A1:B3) via resolver. */
export type Value = number | number[];
export type Scope = Record<string, number>;
export type CellResolver = (ref: string) => number;

const fns: Record<string, (args: number[]) => number> = {
  soma: (a) => a.reduce((s, n) => s + n, 0),
  media: (a) => (a.length ? a.reduce((s, n) => s + n, 0) / a.length : 0),
  min: (a) => a.reduce((min, n) => Math.min(min, n), Infinity),
  max: (a) => a.reduce((max, n) => Math.max(max, n), -Infinity),
  cont: (a) => a.length, raiz: ([n]) => Math.sqrt(n), abs: ([n]) => Math.abs(n),
  arred: ([n, d = 0]) => { const f = 10 ** d; return Math.round(n * f) / f; },
  pot: ([a, b]) => a ** b, log: ([n, b = 10]) => Math.log(n) / Math.log(b), ln: ([n]) => Math.log(n),
  sen: ([n]) => Math.sin(n), cos: ([n]) => Math.cos(n), tan: ([n]) => Math.tan(n),
  mediana: (a) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; },
};
const aliases: Record<string, string> = { sum: "soma", avg: "media", average: "media", média: "media", count: "cont", sqrt: "raiz", round: "arred", pow: "pow", sin: "sen", median: "mediana" };
const constants: Record<string, number> = { pi: Math.PI, π: Math.PI, e: Math.E };
const MAX_RANGE_CELLS = 10_000;
const MAX_ARGUMENTS = 10_000;

type Tok = { t: "num" | "id" | "ref" | "range" | "op" | "(" | ")" | ";"; v: string };

const tokenize = (src: string): Tok[] => {
  const out: Tok[] = []; let i = 0;
  while (i < src.length) {
    if (out.length >= 512) throw new Error("Expressão longa demais");
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = /^(?:\d+(?:[.,]\d+)?|[.,]\d+)/.exec(src.slice(i));
    if (num) { out.push({ t: "num", v: num[0].replace(",", ".") }); i += num[0].length; continue; }
    const range = /^([A-Z]+\d+):([A-Z]+\d+)(?![\p{L}\p{N}_])/iu.exec(src.slice(i));
    if (range) { out.push({ t: "range", v: range[0].toUpperCase() }); i += range[0].length; continue; }
    const ref = /^[A-Z]+\d+(?![\p{L}\p{N}_])/iu.exec(src.slice(i));
    if (ref) { out.push({ t: "ref", v: ref[0] }); i += ref[0].length; continue; }
    const id = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(src.slice(i));
    if (id) { out.push({ t: "id", v: id[0] }); i += id[0].length; continue; }
    if ("+-*/^%×÷".includes(c)) { out.push({ t: "op", v: c === "×" ? "*" : c === "÷" ? "/" : c }); i++; continue; }
    if (c === "(" || c === ")" || c === ";") { out.push({ t: c as Tok["t"], v: c }); i++; continue; }
    throw new Error(`Caractere inválido: ${c}`);
  }
  return out;
};

const colIndex = (letters: string) => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
export const parseRef = (ref: string) => {
  const match = /^([A-Z]+)(\d+)$/.exec(ref.toUpperCase());
  if (!match) throw new Error(`Referência inválida: ${ref}`);
  const col = colIndex(match[1]);
  const row = Number(match[2]) - 1;
  if (!Number.isSafeInteger(col) || !Number.isSafeInteger(row) || row < 0) {
    throw new Error(`Referência inválida: ${ref}`);
  }
  return { col, row };
};

export function cellRef(col: number, row: number): string {
  let letters = "";
  for (let index = col + 1; index > 0; index = Math.floor((index - 1) / 26)) {
    letters = String.fromCharCode(65 + (index - 1) % 26) + letters;
  }
  return letters + (row + 1);
}

export function evaluate(src: string, scope: Scope = {}, cell?: CellResolver): Value {
  if (src.length > 4_096) throw new Error("Expressão longa demais");
  const toks = tokenize(src); let p = 0;
  const peek = () => toks[p]; const next = () => toks[p++];
  const expect = (t: Tok["t"]) => { if (peek()?.t !== t) throw new Error("Expressão incompleta"); return next(); };
  const flat = (v: Value) => (Array.isArray(v) ? v : [v]);
  const num = (v: Value) => { if (Array.isArray(v)) throw new Error("Intervalo precisa de função, ex.: soma(A1:A3)"); return v; };

  const expr = (): Value => { let v = term(); while (peek()?.t === "op" && "+-".includes(peek().v)) { const op = next().v; const r = num(term()); v = op === "+" ? num(v) + r : num(v) - r; } return v; };
  const term = (): Value => { let v = unary(); while (peek()?.t === "op" && "*/".includes(peek().v)) { const op = next().v; const r = num(unary()); if (op === "/" && r === 0) throw new Error("Divisão por zero"); v = op === "*" ? num(v) * r : num(v) / r; } return v; };
  const power = (): Value => { const b = postfix(); if (peek()?.t === "op" && peek().v === "^") { next(); return num(b) ** num(unary()); } return b; };
  const unary = (): Value => { if (peek()?.t === "op" && "+-".includes(peek().v)) { const op = next().v; const v = num(unary()); return op === "-" ? -v : v; } return power(); };
  const postfix = (): Value => { let v = atom(); while (peek()?.t === "op" && peek().v === "%") { next(); v = num(v) / 100; } return v; };
  const atom = (): Value => {
    const tok = next(); if (!tok) throw new Error("Expressão incompleta");
    if (tok.t === "num") return Number(tok.v);
    if (tok.t === "(") { const v = expr(); expect(")"); return v; }
    if (tok.t === "ref") {
      const ref = tok.v.toUpperCase();
      if (!cell && Object.prototype.hasOwnProperty.call(scope, tok.v.toLowerCase())) return scope[tok.v.toLowerCase()];
      if (!cell) throw new Error(`Referência ${ref} fora de tabela`);
      return cell(ref);
    }
    if (tok.t === "range") {
      if (!cell) throw new Error("Intervalo fora de tabela");
      const [a, b] = tok.v.split(":").map(parseRef);
      const rows = Math.abs(a.row - b.row) + 1;
      const cols = Math.abs(a.col - b.col) + 1;
      if (rows * cols > MAX_RANGE_CELLS) throw new Error("Intervalo grande demais");
      const vals: number[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          vals.push(cell(cellRef(Math.min(a.col, b.col) + c, Math.min(a.row, b.row) + r)));
        }
      }
      return vals;
    }
    if (tok.t === "id") {
      const name = tok.v.toLowerCase();
      if (peek()?.t === "(") {
        next();
        const key = Object.prototype.hasOwnProperty.call(aliases, name)
          ? aliases[name] : name.normalize("NFD").replace(/[̀-ͯ]/g, "");
        const resolved = key === "pow" ? "pot" : key;
        if (!Object.prototype.hasOwnProperty.call(fns, resolved)) throw new Error(`Função desconhecida: ${tok.v}`);
        const args: number[] = [];
        const addArgument = () => {
          const values = flat(expr());
          if (args.length + values.length > MAX_ARGUMENTS) throw new Error("Argumentos demais");
          args.push(...values);
        };
        if (peek()?.t !== ")") { addArgument(); while (peek()?.t === ";") { next(); addArgument(); } }
        expect(")"); return fns[resolved](args);
      }
      if (Object.prototype.hasOwnProperty.call(scope, name)) return scope[name];
      if (Object.prototype.hasOwnProperty.call(constants, name)) return constants[name];
      throw new Error(`Variável desconhecida: ${tok.v}`);
    }
    throw new Error("Expressão inválida");
  };
  const result = expr();
  if (p < toks.length) throw new Error("Expressão inválida");
  if (!Array.isArray(result) && !Number.isFinite(result)) throw new Error("Resultado fora do domínio numérico");
  return result;
}

const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 6 });
export const formatNumber = (n: number) => (Number.isFinite(n) ? numberFormat.format(n) : "—");

/** Bloco ```calc: cada linha é "nome = expressão", só expressão, "# comentário" ou "total" (soma das linhas acima até a última vazia). */
export type CalcLine = { source: string; label?: string; value?: number; error?: string; comment?: boolean };
export function runCalc(src: string): CalcLine[] {
  const scope: Scope = Object.create(null); const out: CalcLine[] = []; let total = 0;
  for (const raw of src.split("\n")) {
    const line = raw.trim();
    if (!line) { out.push({ source: "" }); total = 0; continue; }
    if (line.startsWith("#") || line.startsWith("//")) { out.push({ source: line.replace(/^(#|\/\/)\s*/, ""), comment: true }); continue; }
    const assign = /^([\p{L}_][\p{L}\p{N}_ ]*?)\s*=\s*(.+)$/u.exec(line);
    const label = assign?.[1].trim(); const expression = assign ? assign[2] : line;
    try {
      const lower = expression.trim().toLowerCase();
      const subtotal = lower === "total" || lower === "soma";
      const value = subtotal ? total : evaluate(expression, scope);
      if (Array.isArray(value)) throw new Error("Resultado é uma lista");
      if (!Number.isFinite(value)) throw new Error("Resultado fora do domínio numérico");
      if (label) scope[label.toLowerCase().replace(/\s+/g, "_")] = value;
      scope.ans = value;
      if (!subtotal) total += value;
      out.push({ source: line, label, value });
    } catch (error) { out.push({ source: line, label, error: error instanceof Error ? error.message : "Erro" }); }
  }
  return out;
}
