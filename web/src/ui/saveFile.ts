import { invoke } from "@tauri-apps/api/core";

const isDesktop = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Salva um arquivo no computador: no app, pela janela "Salvar" do sistema (a WebView do macOS ignora
 *  `<a download>` sem avisar); no navegador, como download comum. Devolve false se a pessoa cancelar. */
export async function saveBlob(blob: Blob, filename: string): Promise<boolean> {
  if (isDesktop) return invoke<boolean>("save_file", new Uint8Array(await blob.arrayBuffer()), { headers: { "x-file-name": encodeURIComponent(filename) } });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/** No app, clicar num anexo (`<a download>`) abre a janela "Salvar". Devolve a função que desliga. */
export function interceptDownloads(onError: (message: string) => void): () => void {
  if (!isDesktop) return () => undefined;
  const click = (event: MouseEvent) => {
    const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[download]");
    if (!link || !/^(blob|data):/.test(link.href)) return;
    event.preventDefault();
    void fetch(link.href).then((response) => response.blob()).then((blob) => saveBlob(blob, link.download || "arquivo"))
      .catch((error) => onError(typeof error === "string" ? error : "Não foi possível salvar o arquivo."));
  };
  document.addEventListener("click", click);
  return () => document.removeEventListener("click", click);
}
