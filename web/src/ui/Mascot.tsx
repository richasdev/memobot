import { Show } from "solid-js";

/** Memo — mascote do Memobot e avatar do bot de IA.
 *  Versão plana e monocromática do caderno espiral com estrela.
 *  `mood`: idle (padrão), thinking (pisca e olha para cima), happy (olhos ^ ^), error (olhos —). */
export type MascotMood = "idle" | "thinking" | "happy" | "error";

export function Mascot(props: { size?: number; mood?: MascotMood; lines?: boolean; title?: string; class?: string }) {
  const mood = () => props.mood ?? "idle";
  const size = () => props.size ?? 20;
  return <svg class={`mascot mascot-${mood()} ${props.class ?? ""}`} width={size()} height={size()} viewBox="0 0 32 32" fill="none" role={props.title ? "img" : undefined} aria-label={props.title} aria-hidden={props.title ? undefined : true}>
    {/* corpo */}
    <rect class="mascot-body" x="4.5" y="7.5" width="23" height="22" rx="6.5" stroke="currentColor" stroke-width="1.6"/>
    {/* pautas */}
    <Show when={props.lines}><g class="mascot-lines" stroke="currentColor" stroke-width=".6" opacity=".28"><path d="M8.5 16.5h10M8.5 25.5h15"/></g></Show>
    {/* espiral */}
    <g stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M10 10V5.6M14 10V5.6M18 10V5.6M22 10V5.6"/></g>
    {/* estrela */}
    <path class="mascot-star" d="M22.40 10.70L23.19 12.51L25.16 12.70L23.68 14.02L24.10 15.95L22.40 14.95L20.70 15.95L21.12 14.02L19.64 12.70L21.61 12.51Z" fill="currentColor"/>
    {/* olhos */}
    <g class="mascot-eyes" fill="currentColor" stroke="currentColor" stroke-linecap="round" stroke-width="1.5">
      <Show when={mood() === "idle" || mood() === "thinking"}><g class="mascot-blink"><ellipse cx="12.2" cy={mood() === "thinking" ? 18.8 : 20.2} rx="1.75" ry="2.7" stroke="none"/><ellipse cx="19.8" cy={mood() === "thinking" ? 18.8 : 20.2} rx="1.75" ry="2.7" stroke="none"/></g></Show>
      <Show when={mood() === "happy"}><path d="M10.4 21q1.8-2.6 3.6 0M18 21q1.8-2.6 3.6 0" fill="none"/></Show>
      <Show when={mood() === "error"}><path d="M10.6 20.4h3.2M18.2 20.4h3.2" fill="none"/></Show>
    </g>
  </svg>;
}
