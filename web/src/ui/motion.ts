import "./motion.css";

/** Animações suaves: ligadas por padrão (Configurações → Animações suaves), desligadas quando
 *  o usuário pede menos movimento no app ou no macOS (Acessibilidade → Reduzir movimento). */
const systemReduce = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
export const motionOn = () => typeof document !== "undefined" && document.documentElement.dataset.motion !== "reduce" && !systemReduce?.matches;

const ease = "cubic-bezier(.2,.7,.2,1)";

/** Entrada de conteúdo: leve fade + subida. Usada ao trocar de página e entre Editar/Ler. */
export function enter(el: Element | null | undefined, rise = 6, duration = 220) {
  if (!el || !motionOn()) return;
  el.animate([{ opacity: 0, transform: `translateY(${rise}px)` }, { opacity: 1, transform: "none" }], { duration, easing: ease });
}

/** Ajusta a altura do textarea ao conteúdo. Ao digitar, a altura cresce/encolhe com transição (CSS)
 *  em vez de pular; a rolagem interna fica travada no topo para o texto não tremer durante a transição. */
export function fitText(el: HTMLTextAreaElement) {
  const previous = el.style.height;
  if (!previous || !motionOn()) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; return; }
  const from = parseFloat(previous);
  el.style.transition = "none";
  el.style.height = "auto";
  const to = el.scrollHeight;
  el.style.height = `${from}px`;
  void el.offsetHeight;
  el.style.transition = "";
  if (Math.abs(to - from) < 1) return;
  el.dataset.growing = "";
  el.scrollTop = 0;
  el.style.height = `${to}px`;
  if (!el.dataset.motionBound) {
    el.dataset.motionBound = "";
    el.addEventListener("scroll", () => { if (el.dataset.growing !== undefined) el.scrollTop = 0; });
    el.addEventListener("transitionend", () => { delete el.dataset.growing; });
    el.addEventListener("transitioncancel", () => { delete el.dataset.growing; });
  }
}
