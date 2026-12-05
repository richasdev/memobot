import { useSyncExternalStore } from "react";

/** Quando a página fica parada: "reduzir movimento" (acompanhado ao vivo, sem recarregar) ou navegador sem WebGL.
 *  Story e ScrollDemo leem o mesmo estado, então os dois viram versão estática juntos. */
const reduceQuery = typeof window !== "undefined" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
/** Celular baixo: a demo fixa não cabe na tela, então ela aparece pronta, sem prender o scroll. */
const shortQuery = typeof window !== "undefined" ? matchMedia("(max-width: 900px) and (max-height: 640px)") : null;

function probeGl() {
  if (typeof document === "undefined") return true;
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch { return false; }
}

let noGl = !probeGl();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
reduceQuery?.addEventListener("change", emit);
shortQuery?.addEventListener("change", emit);

function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }

/** A cena 3D falhou ao iniciar: tudo passa para a versão estática. */
export function markNoGl() { if (!noGl) { noGl = true; emit(); } }

export const useReduce = () => useSyncExternalStore(subscribe, () => !!reduceQuery?.matches, () => false);
/** true quando o topo e a demo devem ficar estáticos. */
export const useStill = () => useSyncExternalStore(subscribe, () => !!reduceQuery?.matches || noGl, () => false);
/** true quando a demo do editor deve aparecer pronta (estático ou tela baixa). */
export const useStillDemo = () => useSyncExternalStore(subscribe, () => !!reduceQuery?.matches || noGl || !!shortQuery?.matches, () => false);
