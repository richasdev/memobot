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
  // Microtarefa, não requestAnimationFrame: o ref roda antes de a janela entrar no DOM, e ela entra no
  // mesmo ciclo síncrono. rAF atrasa (ou nem roda) com a janela do app em segundo plano.
  const enter = (tries = 0) => {
    if (!el.isConnected) { if (tries < 20) setTimeout(() => enter(tries + 1), 10); return; }
    if (el.contains(document.activeElement)) return;
    (el.querySelector<HTMLElement>("[data-autofocus]") ?? items()[0] ?? el).focus();
  };
  queueMicrotask(enter);
  // Com uma confirmação aberta por cima de outra janela, só a de cima (a última no DOM) responde ao teclado.
  const onTop = () => [...document.querySelectorAll("[aria-modal=\"true\"]")].pop() === el;
  const key = (event: KeyboardEvent) => {
    if (!onTop()) return;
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
    queueMicrotask(() => { if (opener?.isConnected && ![...document.querySelectorAll("[aria-modal=\"true\"]")].some((other) => other !== el)) opener.focus(); });
  });
}
