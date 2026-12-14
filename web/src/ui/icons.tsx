import type { JSX } from "solid-js";

/** Ícones de traço (20×20, 1.6 px), no mesmo estilo do Memo. Usados no menu "/", no menu do bloco e no botão de opções. */
// Funções, não elementos: em Solid um elemento JSX é um nó do DOM, e o mesmo nó só pode estar em um lugar.
// Com elementos prontos, o mesmo ícone usado duas vezes sumia do primeiro lugar.
const paths: Record<string, () => JSX.Element> = {
  text: () => <><path d="M5 5.5h10M10 5.5v10"/><path d="M7.5 15.5h5"/></>,
  heading2: () => <><path d="M3.5 5v10M10 5v10M3.5 10H10"/><path d="M13 9.2c.3-1 1.1-1.6 2.1-1.6 1.2 0 2 .8 2 1.9 0 1.6-2 2.6-4.1 5.5h4.3"/></>,
  heading3: () => <><path d="M3.5 5v10M10 5v10M3.5 10H10"/><path d="M13.2 8.2c.4-.5 1-.8 1.8-.8 1.1 0 1.9.7 1.9 1.6 0 .9-.8 1.5-1.9 1.5 1.3 0 2.2.7 2.2 1.8 0 1.1-1 1.9-2.2 1.9-.9 0-1.6-.4-2-1"/></>,
  bullet: () => <><circle cx="4.5" cy="6" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="14" r="1.1" fill="currentColor" stroke="none"/><path d="M8.5 6h8M8.5 14h8"/></>,
  number: () => <><path d="M3.6 4.6 5 4v5"/><path d="M3.4 12.4c.2-.6.7-.9 1.3-.9.7 0 1.2.4 1.2 1 0 .9-1.2 1.4-2.5 3h2.6"/><path d="M9 6.5h7.5M9 13.5h7.5"/></>,
  task: () => <><rect x="3.5" y="3.5" width="13" height="13" rx="3.2"/><path d="m6.8 10.2 2.2 2.2 4.3-4.6"/></>,
  toggle: () => <><path d="m4.5 5.5 3 2.5-3 2.5" fill="currentColor"/><path d="M10 8h6.5M7 14h9.5"/></>,
  quote: () => <><path d="M4.5 4.5v11"/><path d="M8.5 7h8M8.5 10.5h8M8.5 14h5"/></>,
  callout: () => <><rect x="3" y="4" width="14" height="12" rx="2.6"/><path d="M6.5 8.2h.01M9 8.2h4.5M6.5 11.8h7"/></>,
  divider: () => <><path d="M3 10h14"/><path d="M6 5.5h8M6 14.5h8" opacity=".45"/></>,
  code: () => <><path d="m7 6-4 4 4 4M13 6l4 4-4 4"/></>,
  image: () => <><rect x="3" y="4" width="14" height="12" rx="2.4"/><circle cx="7.5" cy="8" r="1.4"/><path d="m3.5 14 4-3.6 3 2.6 2.3-1.9 3.7 3"/></>,
  close: () => <><path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/></>,
  collapse: () => <><path d="m10.5 5.5-4.5 4.5 4.5 4.5M15 5.5 10.5 10l4.5 4.5"/></>,
  sidebar: () => <><rect x="3" y="4" width="14" height="12" rx="2.4"/><path d="M8 4v12"/></>,
  star: () => <><path d="m10 3.4 2 4.2 4.5.6-3.3 3.1.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.1 4.5-.6Z"/></>,
  starFill: () => <><path d="m10 3.4 2 4.2 4.5.6-3.3 3.1.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.1 4.5-.6Z" fill="currentColor"/></>,
  history: () => <><path d="M3.8 10a6.2 6.2 0 1 0 1.8-4.4L3.5 7.7"/><path d="M3.5 4v3.7h3.7M10 6.8V10l2.3 1.6"/></>,
  template: () => <><rect x="3.5" y="3.5" width="13" height="13" rx="2.4"/><path d="M3.5 8h13M8 8v8.5"/></>,
  calendar: () => <><rect x="3.5" y="4.5" width="13" height="12" rx="2.4"/><path d="M3.5 8.5h13M7 3v3M13 3v3"/></>,
  people: () => <><circle cx="7.5" cy="7.5" r="2.4"/><path d="M3 15.5c.5-2.4 2.3-3.8 4.5-3.8s4 1.4 4.5 3.8"/><path d="M12.8 5.4a2.3 2.3 0 0 1 0 4.4M14.2 11.9c1.4.5 2.4 1.7 2.8 3.6"/></>,
  book: () => <><path d="M10 5.5C8.6 4.4 6.6 4 4 4v11c2.6 0 4.6.4 6 1.5 1.4-1.1 3.4-1.5 6-1.5V4c-2.6 0-4.6.4-6 1.5Z"/><path d="M10 5.5v11"/></>,
  page: () => <><path d="M5 3h6.5L15 6.5V17H5Z"/><path d="M11 3v4h4M7.5 10.5h5M7.5 13.5h5"/></>,
  arrowOut: () => <><path d="M7 13 13.5 6.5M8 6.5h5.5V12"/></>,
  refresh: () => <><path d="M15.8 9.2A6 6 0 1 0 14 14"/><path d="M16.2 4.8v4.5h-4.5"/></>,
  heading1: () => <><path d="M3.5 5v10M10 5v10M3.5 10H10"/><path d="M13.5 7.2 15.6 5.8V15"/></>,
  cut: () => <><circle cx="6" cy="14" r="2.2"/><circle cx="14" cy="14" r="2.2"/><path d="M7.6 12.4 14 4M12.4 12.4 6 4"/></>,
  copy: () => <><rect x="7" y="7" width="9.5" height="9.5" rx="2"/><path d="M13 7V5a1.5 1.5 0 0 0-1.5-1.5h-6A1.5 1.5 0 0 0 4 5v6a1.5 1.5 0 0 0 1.5 1.5H7"/></>,
  paste: () => <><rect x="4.5" y="4.5" width="11" height="12.5" rx="2"/><path d="M7.5 4.5V3.2h5v1.3M7.5 9h5M7.5 12h3.5"/></>,
  swap: () => <><path d="M4 7h11.5M12.5 4 15.5 7l-3 3M16 13H4.5M7.5 10l-3 3 3 3"/></>,
  plus: () => <><path d="M10 4v12M4 10h12"/></>,
  trash: () => <><path d="M4 6h12M8 6V4.6h4V6M5.5 6l.7 9.4h7.6l.7-9.4"/></>,
  duplicate: () => <><rect x="6.5" y="6.5" width="10" height="10" rx="2.2"/><path d="M13.5 6.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v7A1.5 1.5 0 0 0 5 13.5h1.5"/></>,
  moon: () => <><path d="M15.8 12.4A6.5 6.5 0 0 1 7.6 4.2a6.5 6.5 0 1 0 8.2 8.2Z"/></>,
  sun: () => <><circle cx="10" cy="10" r="3.2"/><path d="M10 2.8v1.6M10 15.6v1.6M2.8 10h1.6M15.6 10h1.6M4.9 4.9 6 6M14 14l1.1 1.1M4.9 15.1 6 14M14 6l1.1-1.1"/></>,
  bin: () => <><path d="M4 6h12M8 6V4.6h4V6M5.5 6l.7 9.4h7.6l.7-9.4M8.4 9v4M11.6 9v4"/></>,
  import: () => <><path d="M10 13V3.5M6.5 7 10 3.5 13.5 7"/><path d="M4 12.5v2.5A1.5 1.5 0 0 0 5.5 16.5h9A1.5 1.5 0 0 0 16 15v-2.5"/></>,
  export: () => <><path d="M10 3.5V13M6.5 9.5 10 13l3.5-3.5"/><path d="M4 12.5v2.5A1.5 1.5 0 0 0 5.5 16.5h9A1.5 1.5 0 0 0 16 15v-2.5"/></>,
  archive: () => <><rect x="3" y="4" width="14" height="4" rx="1.2"/><path d="M4.5 8v6.5A1.5 1.5 0 0 0 6 16h8a1.5 1.5 0 0 0 1.5-1.5V8M8 11h4"/></>,
  gear: () => <><circle cx="10" cy="10" r="2.4"/><path d="M10 2.8v2M10 15.2v2M2.8 10h2M15.2 10h2M4.9 4.9l1.4 1.4M13.7 13.7l1.4 1.4M4.9 15.1l1.4-1.4M13.7 6.3l1.4-1.4"/></>,
  more: () => <><circle cx="5" cy="10" r="1.3" fill="currentColor" stroke="none"/><circle cx="10" cy="10" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1.3" fill="currentColor" stroke="none"/></>,
};

export type IconName = keyof typeof paths;

export function Icon(props: { name: string; size?: number }) {
  // Acessor: o desenho acompanha mudanças do nome (por exemplo, lua ↔ sol ao trocar o tema).
  const shape = () => (paths[props.name] ?? paths.text)();
  return <svg class="ui-icon" width={props.size ?? 18} height={props.size ?? 18} viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{shape()}</svg>;
}
