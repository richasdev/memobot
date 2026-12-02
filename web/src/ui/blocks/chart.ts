import { formatNumber } from "./calc";

/** Bloco ```grafico
 *  tipo: barras | linhas | area | pizza | rosca | barras-h
 *  titulo: Vendas            (opcional)
 *  Jan: 120                  (um valor por linha; "Jan: 120, 80" vira duas séries)
 *  series: Loja, Site        (opcional, nomes das séries) */
export type ChartSpec = { type: string; title?: string; labels: string[]; series: { name: string; values: number[] }[] };

const types = new Set(["barras", "linhas", "area", "pizza", "rosca", "barras-h"]);
const typeAlias: Record<string, string> = { bar: "barras", bars: "barras", line: "linhas", lines: "linhas", pie: "pizza", donut: "rosca", área: "area", colunas: "barras", horizontal: "barras-h" };
const num = (source: string) => {
  const value = source.trim();
  if (/^[+-]?\d{1,3}(?:\.\d{3})+,\d+$/.test(value)) {
    return Number(value.replace(/\./g, "").replace(",", "."));
  }
  return /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(value)
    ? Number(value.replace(",", ".")) : NaN;
};

export function parseChart(src: string): ChartSpec {
  const spec: ChartSpec = { type: "barras", labels: [], series: [] }; let names: string[] = [];
  for (const raw of src.split("\n")) {
    const line = raw.trim(); if (!line || line.startsWith("#")) continue;
    const m = /^([^:]+):\s*(.*)$/.exec(line); if (!m) throw new Error(`Linha sem ":": ${line}`);
    const key = m[1].trim(); const lower = key.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (lower === "tipo" || lower === "type") { const t = m[2].trim().toLowerCase(); spec.type = typeAlias[t] ?? t; if (!types.has(spec.type)) throw new Error(`Tipo desconhecido: ${t}`); continue; }
    if (lower === "titulo" || lower === "title") { spec.title = m[2].trim(); continue; }
    if (lower === "series") { names = m[2].split(/[;,]\s*/).map((s) => s.trim()); continue; }
    const values = m[2].split(/;|,\s+|\s+\|\s+/).map(num);
    if (values.some((v) => !Number.isFinite(v))) throw new Error(`Valor inválido em "${key}"`);
    if (spec.labels.length >= 200 || values.length > 8) throw new Error("Use até 200 categorias e 8 séries");
    const row = spec.labels.length;
    spec.labels.push(key);
    for (let i = 0; i < Math.max(values.length, spec.series.length); i += 1) {
      const series = spec.series[i] ??= { name: names[i] ?? `Série ${i + 1}`, values: Array(row).fill(0) };
      series.values.push(values[i] ?? 0);
    }
  }
  spec.series.forEach((s, i) => { if (names[i]) s.name = names[i]; });
  if (!spec.labels.length) throw new Error("Sem dados");
  if (spec.type === "pizza" || spec.type === "rosca") {
    const values = spec.series[0].values;
    if (spec.series.length > 1 || values.some((v) => v < 0) || !values.some((v) => v > 0)) {
      throw new Error("Pizza e rosca precisam de uma série sem valores negativos e com pelo menos um valor positivo");
    }
  }
  return spec;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
// Tons monocromáticos: série 1 = texto, demais = opacidades decrescentes.
const shade = (i: number) => [1, 0.55, 0.3, 0.75, 0.42, 0.18][i % 6];
const compactFormat = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const compact = (n: number) => compactFormat.format(n);

export function renderChart(spec: ChartSpec): string {
  const W = 640, H = 280; const legend = spec.series.length > 1 ? `<div class="chart-legend">${spec.series.map((s, i) => `<span><i style="opacity:${shade(i)}"></i>${esc(s.name)}</span>`).join("")}</div>` : "";
  const title = spec.title ? `<div class="chart-title">${esc(spec.title)}</div>` : "";
  let body = "";

  if (spec.type === "pizza" || spec.type === "rosca") {
    const values = spec.series[0].values;
    const largest = Math.max(...values);
    const weights = values.map((v) => v / largest);
    const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
    const total = largest * weightTotal;
    const cx = 130, cy = 130, r = 110, inner = spec.type === "rosca" ? 62 : 0; let a = -Math.PI / 2;
    const slices = values.map((v, i) => {
      const frac = weights[i] / weightTotal;
      if (!frac) return "";
      if (frac === 1) {
        const radius = inner ? (r + inner) / 2 : r;
        const paint = inner ? `fill="none" stroke="currentColor" stroke-width="${r - inner}"` : 'fill="currentColor"';
        return `<circle cx="${cx}" cy="${cy}" r="${radius}" ${paint} opacity="${shade(i)}"><title>${esc(spec.labels[i])}: ${formatNumber(v)}</title></circle>`;
      }
      const a2 = a + frac * Math.PI * 2; const large = frac > 0.5 ? 1 : 0;
      const p = (ang: number, rad: number) => `${(cx + rad * Math.cos(ang)).toFixed(2)} ${(cy + rad * Math.sin(ang)).toFixed(2)}`;
      const d = inner
        ? `M${p(a, r)}A${r} ${r} 0 ${large} 1 ${p(a2, r)}L${p(a2, inner)}A${inner} ${inner} 0 ${large} 0 ${p(a, inner)}Z`
        : `M${cx} ${cy}L${p(a, r)}A${r} ${r} 0 ${large} 1 ${p(a2, r)}Z`;
      a = a2; return `<path d="${d}" fill="currentColor" opacity="${shade(i)}" stroke="var(--bg)" stroke-width="2"><title>${esc(spec.labels[i])}: ${formatNumber(v)}</title></path>`;
    }).join("");
    const center = inner && Number.isFinite(total) ? `<text x="${cx}" y="${cy + 6}" text-anchor="middle" class="chart-total">${compact(total)}</text>` : "";
    const keys = spec.labels.map((l, i) => `<li><i style="opacity:${shade(i)}"></i><span>${esc(l)}</span><b>${formatNumber(values[i])}</b><em>${Math.round((weights[i] / weightTotal) * 100)}%</em></li>`).join("");
    return `<figure class="chart chart-pie">${title}<div class="chart-pie-row"><svg viewBox="0 0 260 260" width="220" height="220" role="img" aria-label="${esc(spec.title ?? "Gráfico")}">${slices}${center}</svg><ul class="chart-keys">${keys}</ul></div></figure>`;
  }

  const all = spec.series.flatMap((s) => s.values);
  const scale = Math.max(...all.map(Math.abs)) || 1;
  const scaled = all.map((value) => value / scale);
  const min = Math.min(0, ...scaled);
  const max = Math.max(0, ...scaled) || (min === 0 ? 1 : 0);
  const range = max - min || 1;

  if (spec.type === "barras-h") {
    const rowH = 28, labelW = 110, w = W - labelW - 60; const h = spec.labels.length * rowH * Math.max(1, spec.series.length * 0.7) + 10;
    const groupH = (h - 10) / spec.labels.length; const barH = Math.min(18, (groupH - 8) / spec.series.length);
    const x = (value: number) => labelW + ((value / scale - min) / range) * w;
    const origin = x(0);
    body = spec.labels.map((l, i) => {
      const y = 5 + i * groupH; const bars = spec.series.map((s, k) => {
        const v = s.values[i], end = x(v);
        return `<rect x="${Math.min(origin, end).toFixed(1)}" y="${(y + 4 + k * barH).toFixed(1)}" width="${Math.abs(end - origin).toFixed(1)}" height="${(barH - 2).toFixed(1)}" rx="3" fill="currentColor" opacity="${shade(k)}"><title>${esc(l)} · ${esc(s.name)}: ${formatNumber(v)}</title></rect><text x="${(Math.max(end, origin) + 6).toFixed(1)}" y="${(y + 4 + k * barH + barH / 2 + 3).toFixed(1)}" class="chart-value">${compact(v)}</text>`;
      }).join("");
      return `<text x="${labelW - 8}" y="${(y + groupH / 2 + 4).toFixed(1)}" text-anchor="end" class="chart-label">${esc(l)}</text>${bars}`;
    }).join("");
    return `<figure class="chart">${title}<svg viewBox="0 0 ${W} ${h.toFixed(0)}" role="img" aria-label="${esc(spec.title ?? "Gráfico")}"><line x1="${origin}" x2="${origin}" y1="5" y2="${h - 5}" class="chart-grid"/>${body}</svg>${legend}</figure>`;
  }

  const left = 44, right = 12, top = 12, bottom = 30; const cw = W - left - right, ch = H - top - bottom;
  const position = (scaled: number) => top + ch - ((scaled - min) / range) * ch;
  const y = (v: number) => position(v / scale);
  const ticks = 4;
  const grid = Array.from({ length: ticks + 1 }, (_, i) => { const v = min + (range * i) / ticks, py = position(v); return `<line x1="${left}" x2="${W - right}" y1="${py.toFixed(1)}" y2="${py.toFixed(1)}" class="chart-grid"/><text x="${left - 8}" y="${(py + 4).toFixed(1)}" text-anchor="end" class="chart-axis">${compact(v * scale)}</text>`; }).join("");
  const step = cw / spec.labels.length;
  const xlabels = spec.labels.map((l, i) => `<text x="${(left + step * i + step / 2).toFixed(1)}" y="${H - 10}" text-anchor="middle" class="chart-label">${esc(l.length > 10 ? `${l.slice(0, 9)}…` : l)}</text>`).join("");

  if (spec.type === "barras") {
    const gw = step * 0.7, bw = gw / spec.series.length;
    body = spec.series.map((s, k) => s.values.map((v, i) => { const x = left + step * i + (step - gw) / 2 + k * bw; const y0 = y(Math.max(v, 0)), y1 = y(Math.min(v, 0));
      return `<rect x="${(x + 1).toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.max(bw - 2, 1).toFixed(1)}" height="${Math.max(y1 - y0, 0.5).toFixed(1)}" rx="3" fill="currentColor" opacity="${shade(k)}"><title>${esc(spec.labels[i])} · ${esc(s.name)}: ${formatNumber(v)}</title></rect>`; }).join("")).join("");
  } else {
    body = spec.series.map((s, k) => {
      const pts = s.values.map((v, i) => [left + step * i + step / 2, y(v)] as const);
      const line = pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
      const area = spec.type === "area" ? `<path d="${line}L${pts[pts.length - 1][0].toFixed(1)} ${y(Math.max(min, 0)).toFixed(1)}L${pts[0][0].toFixed(1)} ${y(Math.max(min, 0)).toFixed(1)}Z" fill="currentColor" opacity="${(shade(k) * 0.14).toFixed(2)}"/>` : "";
      const dots = pts.map(([px, py], i) => `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.2" fill="var(--bg)" stroke="currentColor" stroke-width="1.8"><title>${esc(spec.labels[i])} · ${esc(s.name)}: ${formatNumber(s.values[i])}</title></circle>`).join("");
      return `<g opacity="${shade(k)}">${area}<path d="${line}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${k ? 'stroke-dasharray="5 4"' : ""}/>${dots}</g>`;
    }).join("");
  }
  return `<figure class="chart">${title}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(spec.title ?? "Gráfico")}">${grid}${body}${xlabels}</svg>${legend}</figure>`;
}
