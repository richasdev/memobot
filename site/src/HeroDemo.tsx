import { useEffect, useRef, useState } from "react";
import { animate, createTimeline, stagger, utils } from "animejs";
import { type Lang, dicts, money } from "./i18n";
import { Mascot } from "./Mascot";

/** Janela do app desenhada em HTML: digita um título, abre o menu "/", insere a tabela e soma o total.
 *  Tudo com anime.js; com "reduzir movimento" mostra só o estado final. */
export function HeroDemo({ lang, reducedMotion = false }: { lang: Lang; reducedMotion?: boolean }) {
  const d = dicts[lang].demo;
  const root = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useRef(reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches);
  const total = d.rows.reduce((s, [, q, p]) => s + q * p, 0);
  const [motionPreferenceVersion, setMotionPreferenceVersion] = useState(0);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotionPreferenceVersion((version) => version + 1);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    prefersReducedMotion.current = reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = root.current; if (!el) return;
    const $ = <T extends Element>(s: string) => el.querySelector(s) as T;
    const title = $<HTMLElement>(".demo-title-text");
    const slash = $<HTMLElement>(".demo-slash");
    const menu = $<HTMLElement>(".demo-menu");
    const items = [...el.querySelectorAll<HTMLElement>(".demo-menu li:not(.caption)")];
    const rows = el.querySelectorAll(".demo-table tr");
    const totalEl = $<HTMLElement>(".demo-total");
    const caret = $<HTMLElement>(".demo-caret");
    const setSel = (i: number) => items.forEach((li, k) => li.classList.toggle("on", k === i));

    if (prefersReducedMotion.current) {
      title.textContent = d.title; utils.set(menu, { opacity: 0 }); utils.set(slash, { opacity: 0 }); utils.set(rows, { opacity: 1, translateY: 0 }); totalEl.textContent = money(lang, total); return;
    }
    const typed = { n: 0 }; const sum = { v: 0 };
    const reset = () => {
      typed.n = 0; sum.v = 0; title.textContent = ""; totalEl.textContent = money(lang, 0); setSel(0);
      utils.set(slash, { opacity: 0 }); utils.set(menu, { opacity: 0, translateY: -4, scale: 0.98 }); utils.set(rows, { opacity: 0, translateY: 6 });
    };
    reset();
    const blink = animate(caret, { opacity: [1, 0], duration: 530, ease: "steps(1)", loop: true, alternate: true });
    const tl = createTimeline({ loop: true, loopDelay: 2600, onLoop: reset })
      .add(typed, { n: d.title.length, duration: d.title.length * 70, ease: "linear", onUpdate: () => { title.textContent = d.title.slice(0, Math.round(typed.n)); } }, 400)
      .add(slash, { opacity: [0, 1], duration: 1 }, "+=420")
      .add(menu, { opacity: [0, 1], translateY: [-4, 0], scale: [0.98, 1], duration: 220, ease: "outQuad" }, "+=120")
      .call(() => setSel(1), "+=420")
      .call(() => setSel(2), "+=260")
      .add(menu, { opacity: 0, duration: 140 }, "+=420")
      .add(slash, { opacity: 0, duration: 1 }, "<")
      .add(rows, { opacity: [0, 1], translateY: [6, 0], duration: 360, delay: stagger(90), ease: "outQuart" }, "+=60")
      .add(sum, { v: total, duration: 900, ease: "outExpo", onUpdate: () => { totalEl.textContent = money(lang, sum.v); } }, "-=200");
    return () => { tl.revert(); blink.revert(); };
  }, [lang, d, total, reducedMotion, motionPreferenceVersion]);

  return (
    <div className="demo" ref={root} aria-hidden="true" data-ui>
      <div className="demo-bar"><i /><i /><i /></div>
      <div className="demo-body">
        <aside className="demo-side">
          <div className="demo-brand"><Mascot size={14} /> memobot</div>
          {d.pages.map((p, i) => <div key={p} className={"demo-page" + (i === 2 ? " on" : "")}>{p}</div>)}
        </aside>
        <section className="demo-main">
          <h3 className="demo-title"><span className="demo-title-text" /><span className="demo-caret" /></h3>
          <div className="demo-line"><span className="demo-slash">/</span>
            <ul className="demo-menu"><li className="caption">{d.menu}</li><li><b>H1</b>{d.menuItems[0]}</li><li><b>[ ]</b>{d.menuItems[1]}</li><li><b>▦</b>{d.block}</li></ul>
          </div>
          <table className="demo-table">
            <tbody>
              <tr className="head">{d.head.map((h) => <td key={h}>{h}</td>)}</tr>
              {d.rows.map(([name, q, p]) => <tr key={name}><td>{name}</td><td>{q}</td><td>{money(lang, p)}</td><td>{money(lang, q * p)}</td></tr>)}
              <tr className="sum"><td>{d.total}</td><td /><td /><td className="demo-total">{money(lang, total)}</td></tr>
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
