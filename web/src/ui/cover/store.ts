import { invoke } from "@tauri-apps/api/core";

export type Cover = { src: string; y: number };
const key = "memobot.covers";
const desktop = () => "__TAURI_INTERNALS__" in window;

const readAll = (): Record<string, Cover> => {
  try { return JSON.parse(localStorage.getItem(key) || "{}") ?? {}; }
  catch { return {}; }
};
const saveLocalCover = (pageId: string, cover: Cover | null) => {
  const all = readAll(); if (cover) all[pageId] = cover; else delete all[pageId];
  try { localStorage.setItem(key, JSON.stringify(all)); }
  catch { throw new Error("Sem espaço para mais imagens. Use uma imagem menor ou um link."); }
};

export async function getCover(pageId: string): Promise<Cover | null> {
  const legacyCover = readAll()[pageId] ?? null;
  if (!desktop()) return legacyCover;
  const cover = await invoke<Cover | null>("get_page_cover", { id: pageId, legacyCover });
  const legacyNow = readAll()[pageId];
  if (legacyCover && legacyNow?.src === legacyCover.src && legacyNow.y === legacyCover.y) {
    try { saveLocalCover(pageId, null); } catch { /* O banco já recebeu a capa. */ }
  }
  return cover;
}

export async function setCover(pageId: string, cover: Cover | null): Promise<void> {
  if (desktop()) await invoke("set_page_cover", { id: pageId, cover });
  else saveLocalCover(pageId, cover);
}

/** Remove capas de páginas que não existem mais. */
export function pruneCovers(existing: string[]) {
  const ids = new Set(existing); const all = readAll(); let changed = false;
  for (const id of Object.keys(all)) if (!ids.has(id)) { delete all[id]; changed = true; }
  if (changed) {
    try { localStorage.setItem(key, JSON.stringify(all)); } catch { /* A nota já foi excluída. */ }
  }
}

export async function fileToCover(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error("Não consegui abrir esta imagem.")); i.src = url; });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar esta imagem.");
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally { URL.revokeObjectURL(url); }
}

const svg = (body: string, bg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="400" viewBox="0 0 1600 400"><rect width="1600" height="400" fill="${bg}"/>${body}</svg>`)}`;
const repeat = (count: number, fn: (i: number) => string) => Array.from({ length: count }, (_, i) => fn(i)).join("");

/** Galeria monocromática embutida, no tom do app. */
export const gallery: { name: string; src: string }[] = [
  { name: "Papel", src: svg("", "#f1f1ef") },
  { name: "Grafite", src: svg("", "#2a2a2a") },
  { name: "Degradê", src: svg('<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#f4f4f4"/><stop offset="1" stop-color="#9a9a9a"/></linearGradient></defs><rect width="1600" height="400" fill="url(#g)"/>', "#fff") },
  { name: "Noite", src: svg('<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset="1" stop-color="#111"/></linearGradient></defs><rect width="1600" height="400" fill="url(#g)"/>', "#111") },
  { name: "Pontos", src: svg(repeat(40 * 10, (i) => `<circle cx="${(i % 40) * 40 + 20}" cy="${Math.floor(i / 40) * 40 + 20}" r="2" fill="#bdbdbd"/>`), "#f7f7f7") },
  { name: "Caderno", src: svg(repeat(13, (i) => `<line x1="0" x2="1600" y1="${i * 32 + 20}" y2="${i * 32 + 20}" stroke="#d6d6d6" stroke-width="1.5"/>`) + '<line x1="120" x2="120" y1="0" y2="400" stroke="#bbb" stroke-width="2"/>', "#fbfbfa") },
  { name: "Grade", src: svg(repeat(41, (i) => `<line x1="${i * 40}" x2="${i * 40}" y1="0" y2="400" stroke="#3b3b3b"/>`) + repeat(11, (i) => `<line x1="0" x2="1600" y1="${i * 40}" y2="${i * 40}" stroke="#3b3b3b"/>`), "#1c1c1c") },
  { name: "Diagonais", src: svg(repeat(70, (i) => `<line x1="${i * 32 - 400}" y1="400" x2="${i * 32}" y2="0" stroke="#e2e2e2" stroke-width="10"/>`), "#f6f6f6") },
  { name: "Ondas", src: svg(repeat(9, (i) => `<path d="M0 ${60 + i * 36} ${repeat(9, (k) => `Q ${k * 200 + 100} ${(k % 2 ? 30 : -30) + 60 + i * 36} ${k * 200 + 200} ${60 + i * 36}`)}" fill="none" stroke="#cfcfcf" stroke-width="2"/>`), "#fafafa") },
  { name: "Círculos", src: svg('<circle cx="1250" cy="200" r="260" fill="none" stroke="#4a4a4a" stroke-width="2"/><circle cx="1250" cy="200" r="190" fill="none" stroke="#4a4a4a" stroke-width="2"/><circle cx="1250" cy="200" r="120" fill="none" stroke="#4a4a4a" stroke-width="2"/><circle cx="1250" cy="200" r="50" fill="#e9e9e9"/>', "#181818") },
];
