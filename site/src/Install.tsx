import { useEffect, useRef } from "react";
import { animate, stagger, utils } from "animejs";
import { useInView } from "motion/react";
import { type Lang, dicts } from "./i18n";

/** Três passos ligados por um caminho pontilhado, como a janela do instalador (.dmg). */
export function Install({ lang, href }: { lang: Lang; href: string }) {
  const t = dicts[lang].install;
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-20% 0px" });
  useEffect(() => {
    const dots = ref.current?.querySelectorAll(".dots i"); const steps = ref.current?.querySelectorAll(".step"); if (!dots || !steps) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!seen) { utils.set(dots, { opacity: 0, scale: 0 }); utils.set(steps, { opacity: 0.25 }); return; }
    const a = animate(dots, { opacity: [0, 1], scale: [0, 1], duration: 260, delay: stagger(28), ease: "outBack" });
    const b = animate(steps, { opacity: [0.25, 1], duration: 400, delay: stagger(620, { start: 80 }), ease: "outQuad" });
    return () => { a.pause(); b.pause(); };
  }, [seen]);
  return (
    <div className="install" ref={ref}>
      <ol className="steps">
        {t.steps.map(([verb, rest], i) => (
          <li className="step" key={verb}>
            <p><strong>{verb}</strong> {rest}</p>
            {i === 0 && <a className="btn small" href={href}>{dicts[lang].nav.download} ↓</a>}
            {i < 2 && <span className="dots" aria-hidden="true">{Array.from({ length: 12 }, (_, k) => <i key={k} />)}</span>}
          </li>
        ))}
      </ol>
      <p className="install-note">{t.note}</p>
    </div>
  );
}
