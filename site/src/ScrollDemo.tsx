import { useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { type Lang, dicts } from "./i18n";
import { HeroDemo } from "./HeroDemo";
import { useStillDemo } from "./still";

/** Seção fixa na tela: o scroll escreve a página de exemplo (título, menu /, tabela, total).
 *  A janela entra inclinada e endireita; a lista à esquerda marca o passo atual. */
export function ScrollDemo({ lang }: { lang: Lang }) {
  const s = dicts[lang].story;
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const { scrollYProgress: enter } = useScroll({ target: ref, offset: ["start end", "start start"] });
  const write = useTransform(scrollYProgress, [0.04, 0.88], [0, 1]);
  const rotateX = useTransform(enter, [0, 1], [18, 0]);
  const scale = useTransform(enter, [0, 1], [0.88, 1]);
  const y = useTransform(enter, [0, 1], [80, 0]);
  // Parada (reduzir movimento, sem WebGL ou tela baixa): sem prender o scroll e com a página já escrita.
  const reduce = useStillDemo();
  const [step, setStep] = useState(0);
  useMotionValueEvent(write, "change", (v) => setStep(Math.min(3, Math.floor(v * 4.2))));
  return (
    <section className={"scrolldemo" + (reduce ? " still" : "")} ref={ref} id="demo">
      <div className="scrolldemo-stick">
        <div className="scrolldemo-copy">
          <span className="kicker">{s.demoKicker}</span>
          <h2>{s.demoTitle}</h2>
          <ol className="scrolldemo-steps">
            {s.demoSteps.map((label, i) => <li key={label} className={reduce ? "done" : i === step ? "on" : i < step ? "done" : ""}><span>{i + 1}</span>{label}</li>)}
          </ol>
        </div>
        <motion.div className="scrolldemo-window" style={reduce ? { rotateX: 0, scale: 1, y: 0 } : { rotateX, scale, y }}>
          <HeroDemo lang={lang} progress={reduce ? undefined : write} still={reduce} />
        </motion.div>
      </div>
    </section>
  );
}
