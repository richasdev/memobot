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

/** Ajusta a altura do textarea ao conteúdo. Ao ganhar linha, cresce na hora: a linha nova aparece inteira
 *  já no primeiro quadro (crescer com transição cortava a linha). Ao perder linha, encolhe com transição (CSS),
 *  o que não esconde texto; a rolagem interna fica no topo para o texto não tremer. */
export function fitText(el: HTMLTextAreaElement) {
  const previous = el.style.height;
  if (!previous || !motionOn()) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; return; }
  const from = parseFloat(previous);
  el.style.transition = "none";
  el.style.height = "auto";
  const to = el.scrollHeight;
  if (to >= from - 0.5) { el.style.height = `${to}px`; void el.offsetHeight; el.style.transition = ""; return; }
  el.style.height = `${from}px`;
  void el.offsetHeight;
  el.style.transition = "";
  el.scrollTop = 0;
  el.style.height = `${to}px`;
}

export const reduced = () => !motionOn();
export const spring = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;
