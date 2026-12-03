import { animate } from "motion";
import { type Accessor, createEffect, createSignal, on } from "solid-js";

/** Movimento do app em um só lugar: molas curtas, sem quicar, e tudo desligado quando a pessoa pede menos movimento. */
export const reduced = () =>
  document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;

export const spring = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;
export const soft = { type: "spring", stiffness: 260, damping: 32 } as const;

/** Entrada de conteúdo ao trocar de página ou de modo: sobe 6 px e aparece. */
export function enter(el: Element | undefined | null, distance = 6) {
  if (!el || reduced()) return;
  animate(el, { opacity: [0, 1], y: [distance, 0] }, { ...soft, opacity: { duration: 0.18, ease: "easeOut" } });
}

/** Mantém um elemento montado até a animação de saída terminar (o Show do Solid desmonta na hora). */
export function usePresence(when: Accessor<boolean>, exit: () => Promise<unknown> | undefined): Accessor<boolean> {
  const [mounted, setMounted] = createSignal(when());
  createEffect(on(when, (open) => {
    if (open) { setMounted(true); return; }
    if (!mounted()) return;
    const run = reduced() ? undefined : exit();
    if (!run) { setMounted(false); return; }
    void run.then(() => { if (!when()) setMounted(false); });
  }, { defer: true }));
  return mounted;
}

/** Barra lateral: a largura abre e fecha com mola. Reabrir no meio do fechamento continua de onde parou. */
let sideAnim: { stop: () => void; finished: Promise<unknown> } | undefined;
const clearSide = (el: HTMLElement) => { el.style.width = ""; el.style.opacity = ""; el.style.overflow = ""; };
export function sidebarIn(el: HTMLElement, fresh = false) {
  sideAnim?.stop(); sideAnim = undefined;
  const from = fresh ? 0 : el.getBoundingClientRect().width;
  const fromOpacity = fresh ? 0 : Number(getComputedStyle(el).opacity);
  clearSide(el);
  if (reduced()) return;
  const to = el.offsetWidth || 240;
  if (Math.abs(to - from) < 1 && fromOpacity > 0.99) return;
  el.style.overflow = "hidden";
  const run = animate(el, { width: [from, to], opacity: [fromOpacity, 1] }, { ...spring, opacity: { duration: 0.16 } });
  sideAnim = run;
  void run.finished.then(() => { if (sideAnim === run) { clearSide(el); sideAnim = undefined; } });
}
export function sidebarOut(el: HTMLElement | undefined) {
  if (!el || !el.isConnected || reduced()) return undefined;
  sideAnim?.stop();
  el.style.overflow = "hidden";
  const run = animate(el, { width: [el.getBoundingClientRect().width, 0], opacity: [Number(getComputedStyle(el).opacity), 0] }, { ...spring, opacity: { duration: 0.12 } });
  sideAnim = run;
  return run.finished;
}

/** Troca de tema com um círculo que se abre a partir do botão, quando o WebView suporta View Transitions. */
export function themeTransition(change: () => void, origin?: { x: number; y: number }) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  if (!doc.startViewTransition || reduced()) { change(); return; }
  const x = origin?.x ?? innerWidth / 2, y = origin?.y ?? innerHeight / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.documentElement.classList.add("theme-vt");
  const vt = doc.startViewTransition(change);
  vt.ready.then(() => {
    const a = document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 420, easing: "cubic-bezier(.22,1,.36,1)", pseudoElement: "::view-transition-new(root)" },
    );
    a.finished.finally(() => document.documentElement.classList.remove("theme-vt"));
  }).catch(() => document.documentElement.classList.remove("theme-vt"));
}
