import { onCleanup, onMount } from "solid-js";
import { animate, createTimeline, stagger, svg, utils } from "animejs";
import { animate as motionAnimate } from "motion";
import { spring } from "./motion";

/** Abertura do app (~2 s no total, pulável com clique ou qualquer tecla). Coreografia em anime.js:
 *  1. a grade de pontos acende em onda a partir do centro;
 *  2. o Memo se desenha (corpo, pautas), a espiral cai, os olhos abrem, a estrela gira e ele pisca;
 *  3. o nome sobe letra a letra;
 *  4. na saída o Memo voa até o logo da barra lateral e a grade se apaga do centro para fora. */
const word = "memobot";
const COLS = 31, ROWS = 19;

export function Splash(props: { onDone: () => void }) {
  let el!: HTMLDivElement, bg!: HTMLDivElement, mark!: HTMLDivElement, logo!: SVGSVGElement, grid!: HTMLDivElement, name!: HTMLDivElement;
  let leaving = false;
  const runs: { pause(): unknown }[] = [];

  const leave = () => {
    if (leaving) return; leaving = true;
    runs.forEach((r) => r.pause());
    el.classList.add("leaving");
    const target = document.querySelector<HTMLElement>(".brand-mark");
    const from = logo.getBoundingClientRect();
    const to = target?.getBoundingClientRect();
    const fly: Record<string, number> = to && to.width
      ? { translateX: to.left + to.width / 2 - (from.left + from.width / 2), translateY: to.top + to.height / 2 - (from.top + from.height / 2), scale: to.width / from.width }
      : { scale: 1.12, opacity: 0 };
    if (target) target.style.opacity = "0";
    animate(logo, { ...fly, duration: 620, ease: "inOutCubic" });
    animate(name.children, { opacity: 0, translateY: -8, duration: 220, delay: stagger(18, { from: "center" }), ease: "inQuad" });
    animate(grid.children, { scale: 0, opacity: 0, duration: 260, delay: stagger(6, { grid: [COLS, ROWS], from: "center" }), ease: "inQuad" });
    animate(bg, { opacity: 0, duration: 380, delay: 200, ease: "linear" });
    const app = document.querySelectorAll<HTMLElement>(".shell > .sidebar, .shell > .workspace");
    if (app.length) motionAnimate(app, { opacity: [0, 1], scale: [0.985, 1] }, { ...spring, opacity: { duration: 0.35 }, delay: 0.18 });
    setTimeout(() => { if (target) { target.style.opacity = ""; } props.onDone(); }, 640);
  };

  onMount(() => {
    const [body] = svg.createDrawable(mark.querySelector(".sp-body")!);
    const lines = svg.createDrawable(mark.querySelectorAll(".sp-lines path"));
    utils.set([body, ...lines], { draw: "0 0" });
    utils.set(mark.querySelectorAll(".sp-ring"), { opacity: 0, translateY: -6 });
    utils.set(mark.querySelector(".sp-eyes")!, { scaleY: 0 });
    utils.set(mark.querySelector(".sp-star")!, { scale: 0, rotate: -160 });
    utils.set(name.children, { opacity: 0, translateY: 14, rotate: 6 });
    utils.set(grid.children, { scale: 0, opacity: 0 });

    const tl = createTimeline()
      .add(grid.children, { scale: [0, 1], opacity: ((_: unknown, i: number) => dotAlpha(i)) as unknown as number, duration: 520, delay: stagger(14, { grid: [COLS, ROWS], from: "center" }), ease: "outQuad" }, 0)
      .add(logo, { scale: [0.86, 1], duration: 900, ease: "outElastic(1, .6)" }, 40)
      .add(body, { draw: ["0 0", "0 1"], duration: 560, ease: "inOutQuad" }, 60)
      .add(mark.querySelectorAll(".sp-ring"), { opacity: 1, translateY: 0, duration: 420, delay: stagger(55), ease: "outBack(2.4)" }, 260)
      .add(lines, { draw: ["0 0", "0 1"], duration: 300, delay: stagger(80), ease: "outQuad" }, 380)
      .add(mark.querySelector(".sp-eyes")!, { scaleY: [0, 1], duration: 380, ease: "outBack(3)" }, 520)
      .add(mark.querySelector(".sp-star")!, { scale: [0, 1], rotate: [-160, 0], duration: 620, ease: "outElastic(1, .5)" }, 600)
      .add(name.children, { opacity: [0, 1], translateY: [14, 0], rotate: [6, 0], duration: 520, delay: stagger(38), ease: "outBack(1.8)" }, 520)
      .add(el.querySelectorAll(".intro-pulse i"), { scale: [0.4, 3.2], opacity: [0.5, 0], duration: 1300, delay: stagger(180), ease: "outCubic" }, 560)
      .add(grid.children, { translateY: [0, -6, 0], scale: [1, 1.8, 1], duration: 560, delay: stagger(11, { grid: [COLS, ROWS], from: "center" }), ease: "inOutSine" }, 700)
      .add(mark.querySelector(".sp-eyes")!, { scaleY: [1, 0.12, 1], duration: 220, ease: "inOutSine" }, 1260);
    runs.push(tl);

    const skip = () => leave();
    addEventListener("keydown", skip, { once: true });
    const timer = setTimeout(leave, 1450); // sai no meio do pulso: a abertura nunca passa de ~2 s
    onCleanup(() => { tl.pause(); clearTimeout(timer); removeEventListener("keydown", skip); });
  });

  return <div ref={el} class="intro-splash" role="presentation" aria-hidden="true" onPointerDown={leave}>
    <div ref={bg} class="intro-bg"/>
    <div ref={grid} class="intro-grid">{Array.from({ length: COLS * ROWS }, () => <i/>)}</div>
    <div class="intro-pulse"><i/><i/><i/></div>
    <div ref={mark} class="intro-mark">
      <svg ref={logo} width="112" height="112" viewBox="0 0 32 32" fill="none">
        <rect class="sp-body" x="4.5" y="7.5" width="23" height="22" rx="6.5" stroke="currentColor" stroke-width="1.6"/>
        <g class="sp-lines" stroke="currentColor" stroke-width=".6" opacity=".3"><path d="M8.5 16.5h10"/><path d="M8.5 25.5h15"/></g>
        <g stroke="currentColor" stroke-width="1.6" stroke-linecap="round">{[10, 14, 18, 22].map((x) => <path class="sp-ring" d={`M${x} 10V5.6`}/>)}</g>
        <path class="sp-star" d="M22.40 10.70L23.19 12.51L25.16 12.70L23.68 14.02L24.10 15.95L22.40 14.95L20.70 15.95L21.12 14.02L19.64 12.70L21.61 12.51Z" style={{ fill: "var(--accent, currentColor)" }}/>
        <g class="sp-eyes" fill="currentColor"><ellipse cx="12.2" cy="20.2" rx="1.75" ry="2.7"/><ellipse cx="19.8" cy="20.2" rx="1.75" ry="2.7"/></g>
      </svg>
      <div ref={name} class="intro-word">{[...word].map((c) => <span>{c}</span>)}</div>
    </div>
  </div>;
}

/** Pontos mais fortes no centro, sumindo nas bordas (vinheta). */
function dotAlpha(i: number) {
  const x = (i % COLS) / (COLS - 1) - 0.5, y = Math.floor(i / COLS) / (ROWS - 1) - 0.5;
  return Math.max(0, 1 - Math.hypot(x, y * 1.15) * 1.6);
}
