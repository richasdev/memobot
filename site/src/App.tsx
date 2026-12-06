import { type ReactNode, Suspense, lazy, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion, useMotionValueEvent, useScroll } from "motion/react";
import { animate, stagger } from "animejs";
import { type Lang, dicts, initialLang, langs } from "./i18n";
import { Mascot } from "./Mascot";
import { HeroDemo } from "./HeroDemo";
import { CalcDemo, ChartDemo } from "./Blocks";
import { Install } from "./Install";

const ProductScene = lazy(() => import("./ProductScene").then((module) => ({ default: module.ProductScene })));

const REPO = "https://github.com/richasdev/memobot";
const DOWNLOAD = `${REPO}/releases`;
const ISSUES = `${REPO}/issues`;
const ease = [0.22, 1, 0.36, 1] as const;

function useReducedMotionPreference() {
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reducedMotion = useReducedMotionPreference();
  return (
    <motion.div
      className={className}
      initial={reducedMotion ? false : { opacity: 0, y: 28 }}
      animate={reducedMotion ? { opacity: 1, y: 0 } : undefined}
      whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-12% 0px" }}
      transition={{ duration: 0.72, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

function ChapterRail({ items, pages, heading }: { items: [string, string][]; pages: string[]; heading: string }) {
  const ref = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotionPreference();
  const [motionVersion, setMotionVersion] = useState(0);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setMotionVersion((version) => version + 1);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  useEffect(() => {
    const root = ref.current;
    const path = root?.querySelector<SVGPathElement>(".chapter-path");
    if (!root || !path) return;
    if (reducedMotion) {
      path.style.strokeDashoffset = "0";
      root.querySelectorAll<HTMLElement>(".chapter-mark").forEach((mark) => { mark.style.opacity = "1"; mark.style.scale = "1"; });
      return;
    }
    let drawing: ReturnType<typeof animate> | undefined;
    let marks: ReturnType<typeof animate> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      drawing = animate(path, { strokeDashoffset: [220, 0], duration: 1400, ease: "inOutSine" });
      marks = animate(root.querySelectorAll(".chapter-mark"), { scale: [0.5, 1], opacity: [0, 1], delay: stagger(180, { start: 240 }), duration: 420, ease: "outBack" });
      observer.disconnect();
    }, { threshold: 0.2 });
    observer.observe(root);
    return () => { observer.disconnect(); drawing?.pause(); marks?.pause(); };
  }, [reducedMotion, motionVersion]);

  return (
    <section className="chapter-section" id="story" ref={ref}>
      <Reveal className="chapter-intro">
        <span className="eyebrow">{items[0][0]} · {items[1][0]} · {items[2][0]}</span>
        <h2>{heading}</h2>
        <p className="lead">{items[0][1]}</p>
      </Reveal>
      <div className="chapter-flow">
        <svg className="chapter-thread" viewBox="0 0 100 260" preserveAspectRatio="none" aria-hidden="true">
          <path className="chapter-path" d="M50 0 C50 44 22 46 22 86 S78 126 78 172 S50 214 50 260" />
        </svg>
        {items.map(([title, body], index) => (
          <Reveal className={`chapter-row chapter-row-${index + 1}`} key={title} delay={index * 0.08}>
            <span className="chapter-mark" aria-hidden="true">0{index + 1}</span>
            <div className="chapter-paper" data-paper={index + 1}>
              {index === 0 ? <div className="scribble"><i /><i /><i /><i /></div> : index === 1 ? <div className="page-tree"><b>⌂</b><span>{pages[0]}</span><span className="tree-child">↳ {pages[1]}</span><span className="tree-child">↳ {pages[2]}</span></div> : <div className="mcp-stamp"><span>⌘</span><b>MCP</b></div>}
              <span className="paper-shadow" />
            </div>
            <div className="chapter-copy"><h3>{title}</h3><p>{body}</p></div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function ProductShowcase({ lang, title, copy, reducedMotion }: { lang: Lang; title: string; copy: string; reducedMotion: boolean }) {
  return (
    <section className="showcase-section" id="features">
      <div className="showcase-head">
        <Reveal><span className="eyebrow">{dicts[lang].hero.kicker}</span><h2>{title}</h2><p className="lead">{copy}</p></Reveal>
        <Reveal className="showcase-side-note" delay={0.12}><span className="side-note-mark">↘</span><p>{dicts[lang].features.items[0]}</p></Reveal>
      </div>
      <Reveal className="showcase-window"><HeroDemo lang={lang} reducedMotion={reducedMotion} /></Reveal>
      <div className="showcase-caption"><span>⌘ N</span><span>{dicts[lang].demo.menu}</span><span>⌘ K</span></div>
    </section>
  );
}

function PrivacyScene({ lang, webglAvailable, reducedMotion }: { lang: Lang; webglAvailable: boolean; reducedMotion: boolean }) {
  const t = dicts[lang];
  const section = useRef<HTMLElement>(null);
  const [nearViewport, setNearViewport] = useState(false);
  useEffect(() => {
    const element = section.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNearViewport(true);
      observer.disconnect();
    }, { rootMargin: "300px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <section className="privacy-section" id="privacy" ref={section}>
      <div className="privacy-copy">
        <Reveal><span className="eyebrow">{t.not.title}</span><h2>{t.why.items[1][0]}.</h2><p className="lead">{t.why.items[1][1]}</p></Reveal>
        <Reveal className="privacy-points" delay={0.1}>
          <div><span className="privacy-icon">⌂</span><p>{t.not.items[0]}</p></div>
          <div><span className="privacy-icon">✳</span><p>{t.why.items[2][1]}</p></div>
          <div><span className="privacy-icon">↗</span><p>{t.why.items[3][1]}</p></div>
          <div><span className="privacy-icon">◎</span><p>{t.not.items[4]}</p></div>
        </Reveal>
      </div>
      <div className="scene-wrap" aria-hidden="true">
        {webglAvailable && !reducedMotion && nearViewport ? <Suspense fallback={<div className="scene-fallback"><Mascot size={82} /></div>}><ProductScene /></Suspense> : <div className="scene-fallback"><Mascot size={82} /></div>}
        <span className="scene-label scene-label-local">SQLite · local</span>
        <span className="scene-label scene-label-ai">{t.why.items[2][0]}</span>
      </div>
      <span className="privacy-footnote">{t.not.items[1]}</span>
    </section>
  );
}

function useWebGLAvailability() {
  const [available, setAvailable] = useState(true);
  useEffect(() => {
    const onFailure = () => setAvailable(false);
    window.addEventListener("memobot:webgl-unavailable", onFailure);
    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2") || canvas.getContext("webgl");
      if (!context) setAvailable(false);
      else context.getExtension("WEBGL_lose_context")?.loseContext();
    } catch { setAvailable(false); }
    return () => window.removeEventListener("memobot:webgl-unavailable", onFailure);
  }, []);
  return available;
}

function FeatureLab({ lang }: { lang: Lang }) {
  const t = dicts[lang];
  return (
    <section className="feature-lab">
      <Reveal className="feature-lab-head"><span className="eyebrow">{t.features.title}</span><h2>{t.features.items[4]}</h2><p className="lead">{t.features.items[5]}</p></Reveal>
      <div className="lab-grid">
        <Reveal className="lab-list"><ol>{t.features.items.slice(0, 8).map((item, i) => <li key={item}><span>0{i + 1}</span>{item}</li>)}</ol></Reveal>
        <div className="lab-demos"><Reveal><CalcDemo lang={lang} /></Reveal><Reveal delay={0.1}><ChartDemo lang={lang} /></Reveal></div>
      </div>
    </section>
  );
}

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = dicts[lang];
  const [scrolled, setScrolled] = useState(false);
  const webglAvailable = useWebGLAvailability();
  const reducedMotion = useReducedMotionPreference();
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useRef<HTMLDivElement>(null);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 8));
  useMotionValueEvent(scrollYProgress, "change", (value) => { if (progress.current) progress.current.style.transform = `scaleX(${value})`; });

  useEffect(() => {
    document.documentElement.lang = t.htmlLang;
    document.title = `Memobot | ${t.hero.kicker}`;
    document.querySelector('meta[name="description"]')?.setAttribute("content", t.hero.sub);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", t.hero.sub);
    localStorage.setItem("memobot.site.lang", lang);
    const url = new URL(location.href); url.searchParams.set("lang", lang); history.replaceState(null, "", url);
  }, [lang, t]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="scroll-progress" aria-hidden="true"><div ref={progress} /></div>
      <a className="skip" href="#content">{t.nav.skip}</a>
      <header className={`top${scrolled ? " scrolled" : ""}`}>
        <a className="brand" href="#top" aria-label="Memobot"><Mascot size={24} blink /><span>memobot</span></a>
        <nav className="links" aria-label={t.nav.features}>
          <a href="#story">{t.nav.why}</a><a href="#features">{t.nav.features}</a><a href="#privacy">{t.not.title}</a><a href="#install">{t.nav.install}</a>
        </nav>
        <a className="top-dl" href={DOWNLOAD}>{t.nav.download}<span aria-hidden="true">↗</span></a>
        <label className="lang"><span className="sr">{t.nav.language}</span><select value={lang} onChange={(event) => setLang(event.target.value as Lang)} aria-label={t.nav.language}>{langs.map((value) => <option key={value} value={value} lang={dicts[value].htmlLang}>{dicts[value].label}</option>)}</select></label>
      </header>

      <main id="top">
        <span id="content" tabIndex={-1} />
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
          <AnimatePresence mode={reducedMotion ? "sync" : "wait"} initial={false}>
              <motion.div key={lang} className="hero-language" initial={reducedMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -8 }} transition={{ duration: reducedMotion ? 0 : 0.35, ease }}>
                <span className="eyebrow"><i />{t.hero.kicker}</span>
                <h1 id="hero-title">{t.hero.title}</h1>
                <p className="sub">{t.hero.sub}</p>
              </motion.div>
            </AnimatePresence>
            <div className="cta"><a className="btn" href={DOWNLOAD}>{t.hero.download}<span aria-hidden="true">↓</span></a><a className="link" href={REPO}>{t.hero.source} ↗</a></div>
            <p className="meta"><span>◌</span>{t.hero.meta}</p>
          </div>
          <Reveal className="hero-demo" delay={0.14}><HeroDemo lang={lang} reducedMotion={reducedMotion} /></Reveal>
          <div className="hero-note" aria-hidden="true"><span>01</span><span>{t.why.items[0][0]}</span><i /></div>
        </section>

        <div className="scroll-sentence" aria-hidden="true"><span>{t.why.lead}</span><b>↓</b></div>
        <ChapterRail items={t.why.items.slice(0, 3) as [string, string][]} pages={t.demo.pages} heading={t.why.title} />
        <ProductShowcase lang={lang} title={t.features.title} copy={t.features.items[0]} reducedMotion={reducedMotion} />
        <PrivacyScene lang={lang} webglAvailable={webglAvailable} reducedMotion={reducedMotion} />
        <FeatureLab lang={lang} />

        <section className="download-section" id="install">
          <Reveal className="download-copy"><span className="eyebrow">{t.install.title}</span><h2>{t.hero.download}</h2><p className="lead">{t.install.note}</p><a className="btn" href={DOWNLOAD}>{t.nav.download}<span aria-hidden="true">↓</span></a></Reveal>
          <Reveal className="download-steps" delay={0.1}><Install lang={lang} href={DOWNLOAD} /></Reveal>
        </section>

        <section className="faq-section" id="faq">
          <Reveal><span className="eyebrow">{t.faq.title}</span><h2>{t.why.title}</h2></Reveal>
          <div className="faq">{t.faq.items.map(([question, answer], index) => <motion.details key={question} initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={reducedMotion ? { opacity: 1, y: 0 } : undefined} whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true, margin: "-8% 0px" }} transition={{ duration: reducedMotion ? 0 : 0.55, delay: reducedMotion ? 0 : index * 0.035, ease }}><summary>{question}</summary><p>{answer}</p></motion.details>)}</div>
        </section>
      </main>

      <footer className="foot">
        <div className="footer-cta"><Reveal><div className="footer-mascot"><Mascot size={74} /></div><span className="eyebrow">{t.footer.line}</span><h2>{t.hero.title}</h2><p className="lead">{t.hero.sub}</p><a className="btn" href={DOWNLOAD}>{t.hero.download}<span aria-hidden="true">↓</span></a></Reveal></div>
        <div className="footer-bottom"><a className="foot-brand" href="#top"><Mascot size={22} />memobot</a><p>{t.footer.line} <a href={REPO}>GitHub</a> · <a href={DOWNLOAD}>{t.nav.download}</a> · <a href={ISSUES}>{t.roadmap.link}</a></p><label className="lang"><span className="sr">{t.nav.language}</span><select value={lang} onChange={(event) => setLang(event.target.value as Lang)} aria-label={t.nav.language}>{langs.map((value) => <option key={value} value={value} lang={dicts[value].htmlLang}>{dicts[value].label}</option>)}</select></label></div>
      </footer>
    </MotionConfig>
  );
}
