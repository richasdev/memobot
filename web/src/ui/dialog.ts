import { onCleanup } from "solid-js";

const focusable = "button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),[tabindex]:not([tabindex='-1'])";

/**
 * Comportamento de janela modal: o foco entra na janela ao abrir (no elemento com
 * data-autofocus, ou no primeiro botão), Tab circula só dentro dela, Esc fecha e,
 * ao fechar, o foco volta para quem abriu. Use como ref: ref={(el) => dialog(el, fechar)}.
 */
export function dialog(el: HTMLElement, close: () => void) {
  const opener = document.activeElement as HTMLElement | null;
  const items = () => [...el.querySelectorAll<HTMLElement>(focusable)].filter((item) => item.offsetParent !== null);
  requestAnimationFrame(() => {
    if (el.contains(document.activeElement)) return;
    (el.querySelector<HTMLElement>("[data-autofocus]") ?? items()[0] ?? el).focus();
  });
  const key = (event: KeyboardEvent) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key !== "Tab") return;
    const list = items(); if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    const at = document.activeElement;
    if (event.shiftKey && (at === first || !el.contains(at))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (at === last || !el.contains(at))) { event.preventDefault(); first.focus(); }
  };
  // Na captura do documento: Esc funciona mesmo se o foco tiver saído da janela (por exemplo, depois de um clique no fundo).
  document.addEventListener("keydown", key, true);
  onCleanup(() => {
    document.removeEventListener("keydown", key, true);
    if (opener?.isConnected) requestAnimationFrame(() => opener.focus());
  });
}
