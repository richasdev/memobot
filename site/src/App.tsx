import { type ReactNode, useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion, useScroll, useMotionValueEvent } from "motion/react";
import { type Lang, dicts, initialLang, langs } from "./i18n";
import { Mascot } from "./Mascot";
import { HeroDemo } from "./HeroDemo";
import { CalcDemo, ChartDemo } from "./Blocks";
import { Install } from "./Install";

/** Endereços em um só lugar: troque aqui quando houver um domínio ou um arquivo de release fixo. */
const REPO = "https://github.com/richasdev/memobot";
// Até existir uma release com artefatos, encaminhe à página de releases em vez de prometer um arquivo.
const DOWNLOAD = `${REPO}/releases`;
const ISSUES = `${REPO}/issues`;

const ease = [0.22, 1, 0.36, 1] as const;
const reveal = (delay = 0) => ({ initial: { opacity: 0, y: 14 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-10% 0px" }, transition: { duration: 0.6, ease, delay } });
function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return <motion.div className={className} {...reveal(delay)}>{children}</motion.div>;
}

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = dicts[lang];
  const [scrolled, setScrolled] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 8));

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
      <a className="skip" href="#content">{t.nav.skip}</a>
      <header className={"top" + (scrolled ? " scrolled" : "")}>
        <a className="brand" href="#top" aria-label="Memobot"><Mascot size={22} blink /> <span>memobot</span></a>
        <nav className="links">
          <a href="#why">{t.nav.why}</a><a href="#features">{t.nav.features}</a><a href="#install">{t.nav.install}</a><a href={REPO}>{t.nav.source}</a>
        </nav>
        <a className="top-dl" href={DOWNLOAD}>{t.nav.download} <span aria-hidden="true">↓</span></a>
        <label className="lang">
          <span className="sr">{t.nav.language}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t.nav.language}>
            {langs.map((l) => <option key={l} value={l} lang={dicts[l].htmlLang}>{dicts[l].label}</option>)}
          </select>
        </label>
      </header>

      <main id="top">
        <span id="content" tabIndex={-1} />
        <section className="hero">
          <div className="hero-copy">
            <AnimatePresence mode="wait" initial={false}>
              <motion.h1 key={lang} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease }}>{t.hero.title}</motion.h1>
            </AnimatePresence>
            <p className="sub">{t.hero.sub}</p>
            <div className="cta">
              <a className="btn" href={DOWNLOAD}>{t.hero.download} <span aria-hidden="true">↓</span></a>
              <a className="link" href={REPO}>{t.hero.source} →</a>
            </div>
            <p className="meta">{t.hero.meta}</p>
          </div>
          <Reveal className="hero-demo" delay={0.15}><HeroDemo lang={lang} /></Reveal>
        </section>

        <section id="why" className="section">
          <Reveal><h2>{t.why.title}</h2><p className="lead">{t.why.lead}</p></Reveal>
          <ol className="reasons">
            {t.why.items.map(([title, body], i) => (
              <motion.li key={title} {...reveal(i * 0.06)}><span className="r-n" aria-hidden="true">{String.fromCharCode(97 + i)}</span><h3>{title}</h3><p>{body}</p></motion.li>
            ))}
          </ol>
        </section>

        <section id="features" className="section">
          <Reveal><h2>{t.features.title}</h2></Reveal>
          <div className="features">
            <ul className="feature-list">{t.features.items.map((f, i) => <motion.li key={f} {...reveal(i * 0.03)}>{f}</motion.li>)}</ul>
            <div className="demos"><CalcDemo lang={lang} /><ChartDemo lang={lang} /></div>
          </div>
        </section>

        <section className="section split">
          <Reveal className="not">
            <h2>{t.not.title}</h2>
            <ul>{t.not.items.map((x) => <li key={x}>{x}</li>)}</ul>
          </Reveal>
          <Reveal className="roadmap" delay={0.1}>
            <h2>{t.roadmap.title}</h2>
            <p className="lead small">{t.roadmap.lead}</p>
            <ul>{t.roadmap.items.map((x) => <li key={x}>{x}</li>)}</ul>
            <a className="link" href={ISSUES}>{t.roadmap.link} →</a>
          </Reveal>
        </section>

        <section id="install" className="section">
          <Reveal><h2>{t.install.title}</h2></Reveal>
          <Install lang={lang} href={DOWNLOAD} />
        </section>

        <section id="faq" className="section">
          <Reveal><h2>{t.faq.title}</h2></Reveal>
          <div className="faq">
            {t.faq.items.map(([q, a], i) => (
              <motion.details key={q} {...reveal(i * 0.05)}><summary>{q}</summary><p>{a}</p></motion.details>
            ))}
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="foot-brand"><Mascot size={18} /> memobot</div>
        <p>{t.footer.line} <a href={REPO}>github.com/richasdev/memobot</a></p>
        <p className="muted">{t.footer.license}</p>
      </footer>
    </MotionConfig>
  );
}
