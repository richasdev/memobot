import { exportAllAssets, inlineAssets, restoreMarkdownAssets } from "./editor/assets";
import type { Cover } from "./cover/store";

export type TransferPage = { id: string; parent_id: string | null; title: string; content: string; favorite: boolean; cover?: Cover | null };
export type ImportedPage = Omit<TransferPage, "cover"> & { cover: Cover | null };

const openMarker = (page: TransferPage) => `<!-- memobot-page:${encodeURIComponent(JSON.stringify({ id: page.id, parent_id: page.parent_id, title: page.title, favorite: page.favorite, cover: page.cover ?? null }))} -->`;

export async function exportMarkdown(pages: TransferPage[]): Promise<string> {
  const records: string[] = [];
  for (const page of pages) records.push(`${openMarker(page)}\n${await inlineAssets(page.content)}\n<!-- /memobot-page -->`);
  return `<!-- memobot-export:1 -->\n\n${records.join("\n\n")}\n`;
}

/** Snapshot companion format keeps memo IDs stable and packs every IndexedDB attachment into the same file. */
export async function exportBackupMarkdown(pages: TransferPage[]): Promise<string> {
  const records = pages.map((page) => `${openMarker(page)}\n${page.content}\n<!-- /memobot-page -->`);
  const assets = encodeURIComponent(JSON.stringify(await exportAllAssets()));
  return `<!-- memobot-backup:1 -->\n\n${records.join("\n\n")}\n\n<!-- memobot-assets:${assets} -->\n`;
}

export async function parseMarkdown(file: File): Promise<ImportedPage[]> {
  const markdown = await file.text();
  const pages: ImportedPage[] = [];
  const pattern = /<!-- memobot-page:([^\n]+) -->\n([\s\S]*?)\n<!-- \/memobot-page -->/g;
  for (const match of markdown.matchAll(pattern)) {
    try {
      const metadata = JSON.parse(decodeURIComponent(match[1])) as Partial<ImportedPage>;
      const content = await restoreMarkdownAssets(match[2]);
      pages.push({ id: String(metadata.id || crypto.randomUUID()), parent_id: metadata.parent_id ?? null, title: String(metadata.title || "Sem título"), content, favorite: Boolean(metadata.favorite), cover: metadata.cover ?? null });
    } catch (error) {
      throw new Error(`Não foi possível ler uma página exportada: ${error instanceof Error ? error.message : "arquivo inválido"}`);
    }
  }
  if (pages.length) return pages;
  const title = file.name.replace(/\.md$/i, "") || "Sem título";
  const heading = markdown.match(/^#\s+(.+)\s*$/m);
  return [{ id: crypto.randomUUID(), parent_id: null, title: heading?.[1]?.trim() || title, content: heading ? markdown.replace(heading[0], "").replace(/^\s*\n/, "") : markdown, favorite: false, cover: null }];
}

export function downloadMarkdown(markdown: string, filename: string) {
  const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
