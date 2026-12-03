import { fileToCover } from "../cover/store";

/** Imagens e anexos das páginas ficam no IndexedDB do app; o Markdown guarda só a referência curta `memo:<id>`.
 *  Assim o editor não mostra blocos enormes de base64. Os arquivos ficam neste computador. */
const DB = "memobot-assets", STORE = "assets";
type Asset = { id: string; name: string; type: string; blob: Blob; created: number };

let dbPromise: Promise<IDBDatabase> | null = null;
const db = () => (dbPromise ??= new Promise((resolve, reject) => {
  const req = indexedDB.open(DB, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => { dbPromise = null; reject(req.error ?? new Error("Armazenamento indisponível.")); };
}));
const tx = async <T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) => {
  const store = (await db()).transaction(STORE, mode).objectStore(STORE);
  return new Promise<T>((resolve, reject) => { const r = run(store); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
};

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 10);
const urls = new Map<string, Promise<string | null>>();

export const MAX_FILE = 25 * 1024 * 1024;
const MAX_IMAGE_ORIGINAL = 4 * 1024 * 1024;
const cleanName = (name: string) => name.replace(/[[\]()\n]/g, " ").trim() || "arquivo";

/** Guarda o arquivo e devolve o Markdown que aponta para ele. Imagens grandes são reduzidas. */
export async function fileToMarkdown(file: File): Promise<string> {
  const name = cleanName(file.name);
  const image = file.type.startsWith("image/") && file.type !== "image/svg+xml";
  if (!image && file.size > MAX_FILE) throw new Error(`"${name}" tem mais de 25 MB.`);
  let blob: Blob = file;
  if (image && file.size > MAX_IMAGE_ORIGINAL) blob = await (await fetch(await fileToCover(file))).blob();
  const id = newId();
  try { await tx("readwrite", (s) => s.put({ id, name, type: blob.type || "application/octet-stream", blob, created: Date.now() } satisfies Asset)); }
  catch { throw new Error("Sem espaço para guardar este arquivo."); }
  return image ? `![${name}](memo:${id})` : `[${name}](memo:${id})`;
}

/** URL temporária para exibir ou baixar um arquivo guardado; null se ele não existe neste computador. */
export function assetUrl(id: string): Promise<string | null> {
  if (!urls.has(id)) urls.set(id, tx<Asset | undefined>("readonly", (s) => s.get(id)).then((a) => (a ? URL.createObjectURL(a.blob) : null)).catch(() => null));
  return urls.get(id)!;
}

/** Liga as referências memo: renderizadas pelo Markdown aos arquivos guardados. */
export function hydrateAssets(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("[data-asset]").forEach(async (el) => {
    const url = await assetUrl(el.dataset.asset!);
    if (!url) { el.classList.add("asset-missing"); el.setAttribute("title", "Arquivo não encontrado neste computador"); return; }
    if (el instanceof HTMLImageElement) el.src = url; else if (el instanceof HTMLAnchorElement) el.href = url;
  });
}
