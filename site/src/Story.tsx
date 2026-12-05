import { type ReactNode, useEffect, useRef, useState } from "react";
import { AnimatePresence, type MotionValue, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import type { StoryScene } from "./scene";

const ease = [0.22, 1, 0.36, 1] as const;
/** Limites de cada capítulo no progresso do scroll; batem com os tempos da cena 3D (scene.ts). */
const bounds = [0, 0.2, 0.47, 0.74];
const chapterOf = (p: number) => bounds.reduce((c, b, i) => (p >= b ? i : c), 0);

/** Canvas 3D. Three.js entra por import dinâmico, depois do primeiro desenho da página. */
function StoryCanvas({ progress, db, onFail }: { progress: MotionValue<number>; db: string; onFail: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<StoryScene | null>(null);
  useEffect(() => {
    let alive = true; const canvas = ref.current!;
    import("./scene").then(({ createStoryScene }) => {
      if (!alive) return;
      try { scene.current = createStoryScene(canvas, db); scene.current.setProgress(progress.get()); }
      catch { onFail(); }
    }).catch(onFail);
    const io = new IntersectionObserver(([e]) => scene.current?.setActive(e.isIntersecting));
    io.observe(canvas);
    return () => { alive = false; io.disconnect(); scene.current?.dispose(); scene.current = null; };
  }, []);
  useEffect(() => { scene.current?.setLabels(db); }, [db]);
  useMotionValueEvent(progress, "change", (v) => scene.current?.setProgress(v));
  return <canvas ref={ref} className="story-canvas" aria-hidden="true" />;
}

/** Topo da página: seção longa e fixa na tela; o scroll conduz o 3D e troca o texto de cada capítulo.
 *  Com "reduzir movimento" ou sem WebGL vira um topo comum com a imagem do ícone. */
export function Story({ hero, chapters, db, scrollHint }: { hero: ReactNode; chapters: [string, string][]; db: string; scrollHint: string }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const [noGl, setNoGl] = useState(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [chapter, setChapter] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setChapter(chapterOf(v)));
  const rail = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const hint = useTransform(scrollYProgress, [0, 0.06], [1, 0]);

  if (reduce || noGl) {
    return <section className="story-static">
      <div className="story-static-copy">{hero}</div>
      <img className="story-static-art" src="/memobot-icon.png" alt="" width={360} height={360} />
      <ol className="story-static-list">{chapters.map(([t, b]) => <li key={t}><h2>{t}</h2><p>{b}</p></li>)}</ol>
    </section>;
  }

  return (
    <section className="story" ref={ref}>
      <div className="story-stick">
        <StoryCanvas progress={scrollYProgress} db={db} onFail={() => setNoGl(true)} />
        <div className="story-copy">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={chapter} className="story-chapter" initial={{ opacity: 0, y: 18, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -14, filter: "blur(4px)" }} transition={{ duration: 0.45, ease }}>
              {chapter === 0 ? hero : <>
                <span className="story-n">0{chapter}</span>
                <h2>{chapters[chapter - 1][0]}</h2>
                <p className="lead">{chapters[chapter - 1][1]}</p>
              </>}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="story-rail" aria-hidden="true"><motion.i style={{ scaleY: rail }} />{bounds.map((b, i) => <b key={b} className={i <= chapter ? "on" : ""} style={{ top: `${b * 100}%` }} />)}</div>
        <motion.div className="story-hint" style={{ opacity: hint }} aria-hidden="true">{scrollHint} <span>↓</span></motion.div>
      </div>
    </section>
  );
}
