import { useEffect, useRef } from "react";
import { animate, stagger, utils } from "animejs";
import { useInView } from "motion/react";
import { type Lang, dicts } from "./i18n";

const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Bloco de contas: os resultados contam até o valor quando entram na tela. */
export function CalcDemo({ lang }: { lang: Lang }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-15% 0px" });
  const fmt = (n: number, pct = false) => new Intl.NumberFormat(dicts[lang].htmlLang, pct ? { style: "percent", maximumFractionDigits: 1 } : { maximumFractionDigits: 0 }).format(n);
  const lines: [string, number, boolean?][] = [["x = 1200", 1200], ["y = 340", 340], ["x - y", 860], ["(x - y) / x", 860 / 1200, true]];
  useEffect(() => {
    if (!seen || !ref.current) return;
    const outs = [...ref.current.querySelectorAll<HTMLElement>("output")];
    if (reduce()) { outs.forEach((o, i) => { o.textContent = fmt(lines[i][1], lines[i][2]); }); return; }
    const anims = outs.map((o, i) => { const v = { n: 0 }; return animate(v, { n: lines[i][1], duration: 1100, delay: i * 140, ease: "outExpo", onUpdate: () => { o.textContent = fmt(v.n, lines[i][2]); } }); });
    return () => anims.forEach((a) => a.pause());
  }, [seen, lang]);
  return (
    <figure className="block-demo" ref={ref}>
      <div className="calc" aria-label="calc" data-ui>
        <div className="calc-tag"><code>```calc</code></div>
        {lines.map(([src, v, pct]) => <div className="calc-line" key={src}><code>{src}</code><output>{fmt(seen ? v : 0, pct)}</output></div>)}
      </div>
      <figcaption>{dicts[lang].features.calc}</figcaption>
    </figure>
  );
}

/** Gráfico de barras escrito como texto: as barras sobem em sequência quando aparecem. */
export function ChartDemo({ lang }: { lang: Lang }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-15% 0px" });
  const data = dicts[lang].features.chartData; const max = Math.max(...data.map(([, v]) => v));
  useEffect(() => {
    const bars = ref.current?.querySelectorAll<HTMLElement>(".bar i"); if (!bars) return;
    if (!seen) { utils.set(bars, { scaleY: 0 }); return; }
    if (reduce()) { utils.set(bars, { scaleY: 1 }); return; }
    const a = animate(bars, { scaleY: [0, 1], duration: 900, delay: stagger(80), ease: "outElastic(1, .7)" });
    return () => { a.pause(); };
  }, [seen, lang]);
  return (
    <figure className="block-demo" ref={ref}>
      <div className="chart" data-ui>
        <pre className="chart-src">{"```grafico\ntipo: barras\n" + data.map(([k, v]) => `${k}: ${v}`).join("\n") + "\n```"}</pre>
        <div className="chart-bars" role="img" aria-label={data.map(([k, v]) => `${k} ${v}`).join(", ")}>
          {data.map(([k, v]) => <div className="bar" key={k}><i style={{ height: `${(v / max) * 100}%` }} /><span>{k}</span></div>)}
        </div>
      </div>
      <figcaption>{dicts[lang].features.chart}</figcaption>
    </figure>
  );
}
