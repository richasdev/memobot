import { type ReactNode, useEffect, useRef, useState } from "react";
import { AnimatePresence, type MotionValue, motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import type { StoryScene } from "./scene";
import { markNoGl, useStill } from "./still";

const ease = [0.22, 1, 0.36, 1] as const;
/** Limites de cada capítulo no progresso do scroll; batem com os tempos da cena 3D (scene.ts). */
const bounds = [0, 0.2, 0.47, 0.74];
const chapterOf = (p: number) => bounds.reduce((c, b, i) => (p >= b ? i : c), 0);

/** Canvas 3D. Three.js entra por import dinâmico, depois do primeiro desenho da página. */
function StoryCanvas({ progress, db }: { progress: MotionValue<number>; db: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<StoryScene | null>(null);
  const label = useRef(db);
  useEffect(() => {
    label.current = db;
    scene.current?.setLabels(db);
  }, [db]);
  useEffect(() => {
    let alive = true;
    let visible = false;
    const canvas = ref.current!;
    const fallback = () => { if (alive) markNoGl(); };
    canvas.addEventListener("webglcontextlost", fallback);
    import("./scene").then(({ createStoryScene }) => {
      if (!alive) return;
      scene.current = createStoryScene(canvas, label.current);
      scene.current.setProgress(progress.get());
      scene.current.setActive(visible);
    }).catch(fallback);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scene.current?.setActive(visible);
    });
    io.observe(canvas);
    return () => {
      alive = false;
      io.disconnect();
      canvas.removeEventListener("webglcontextlost", fallback);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);
  useMotionValueEvent(progress, "change", (v) => scene.current?.setProgress(v));
  return <canvas ref={ref} className="story-canvas" aria-hidden="true" />;
}

type Hero = { head: ReactNode; intro: ReactNode; actions: ReactNode };

/** Topo da página: seção longa e fixa na tela; o scroll conduz o 3D e troca o texto de cada capítulo.
 *  Título (h1) e botões ficam sempre montados (o foco não se perde); só o texto do meio troca.
 *  Com "reduzir movimento" ou sem WebGL vira um topo comum com a imagem do ícone, também ao vivo. */
type Props = { hero: Hero; chapters: [string, string][]; db: string; scrollHint: string };

export function Story(props: Props) {
  const still = useStill();
  const { hero, chapters } = props;
  if (still) {
    return <section className="story-static">
      <div className="story-static-copy">{hero.head}{hero.intro}{hero.actions}</div>
      <img className="story-static-art" src="/memobot-icon.png" alt="" width={360} height={360} />
      <ol className="story-static-list">{chapters.map(([t, b]) => <li key={t}><h2>{t}</h2><p>{b}</p></li>)}</ol>
    </section>;
  }
  // Componente próprio: o useScroll nasce junto com a seção, então volta a seguir a rolagem
  // quando a versão animada é montada de novo (ex.: "reduzir movimento" desligado com a página aberta).
  return <StoryMotion {...props} />;
}

function StoryMotion({ hero, chapters, db, scrollHint }: Props) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [chapter, setChapter] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setChapter(chapterOf(v)));
  const rail = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const hint = useTransform(scrollYProgress, [0, 0.06], [1, 0]);

  // Ao montar no meio da página, já começa no capítulo certo.
  useEffect(() => { setChapter(chapterOf(scrollYProgress.get())); }, []);

  const slide = chapter === 0 ? hero.intro : <>
    <span className="story-n">0{chapter}</span>
    <h2>{chapters[chapter - 1][0]}</h2>
    <p className="lead">{chapters[chapter - 1][1]}</p>
  </>;

  return (
    <section className="story" ref={ref}>
      <div className="story-stick">
        <StoryCanvas progress={scrollYProgress} db={db} />
        <div className="story-copy">
          <div className={"story-col" + (chapter > 0 ? " running" : "")}>
            <div className="story-head">{hero.head}</div>
            <div className="story-slides">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={chapter} className="story-slide"
                  initial={{ opacity: 0, y: 18, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -14, filter: "blur(4px)" }}
                  transition={{ duration: 0.45, ease }}
                >{slide}</motion.div>
              </AnimatePresence>
            </div>
            {/* Os botões nunca desmontam (o foco fica neles); só deslizam quando a altura do texto muda. */}
            <motion.div layout="position" transition={{ duration: 0.45, ease }} className="story-actions">{hero.actions}</motion.div>
          </div>
        </div>
        <div className="story-rail" aria-hidden="true"><motion.i style={{ scaleY: rail }} />{bounds.map((b, i) => <b key={b} className={i <= chapter ? "on" : ""} style={{ top: `${b * 100}%` }} />)}</div>
        <motion.div className="story-hint" style={{ opacity: hint }} aria-hidden="true">{scrollHint} <span>↓</span></motion.div>
      </div>
    </section>
  );
}
