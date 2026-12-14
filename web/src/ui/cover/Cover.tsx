import { For, Show, createEffect, createSignal, on, onCleanup } from "solid-js";
import { type Cover as CoverData, fileToCover, gallery, getCover, setCover } from "./store";
import { Icon } from "../icons";

type Tab = "galeria" | "enviar" | "link";

/** Capa no estilo Notion: "Adicionar capa" aparece ao passar o mouse; na capa, Trocar / Reposicionar / Remover. */
export function PageCover(props: { pageId: string }) {
  const [cover, setLocal] = createSignal<CoverData | null>(null);
  const [picker, setPicker] = createSignal(false);
  const [tab, setTab] = createSignal<Tab>("galeria");
  const [link, setLink] = createSignal("");
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [moving, setMoving] = createSignal<number | null>(null);
  const [dragOver, setDragOver] = createSignal(false);
  let fileRef!: HTMLInputElement;
  let pickerRef: HTMLDivElement | undefined;
  let revision = 0;
  onCleanup(() => { revision += 1; });

  const errorText = (error: unknown, fallback: string) =>
    typeof error === "string" ? error : error instanceof Error ? error.message : fallback;

  /* Só recarrega quando a página muda de verdade. Salvar troca o objeto da página ativa (mesmo id), e recarregar
     aqui sumia com a capa por um instante: a página inteira pulava ~300 px a cada salvamento. */
  let loadedId: string | undefined;
  createEffect(on(() => props.pageId, (id) => {
    if (id === loadedId) return;
    loadedId = id;
    const current = ++revision;
    setLocal(null);
    setPicker(false);
    setMoving(null);
    setError("");
    setLink("");
    setBusy(true);
    void getCover(id).then((cover) => {
      if (revision === current) setLocal(cover);
    }).catch((error) => {
      if (revision === current) setError(errorText(error, "Não foi possível carregar a capa."));
    }).finally(() => {
      if (revision === current) setBusy(false);
    });
  }));

  const changeCover = async (prepare: () => CoverData | null | Promise<CoverData | null>) => {
    if (busy()) return;
    const id = props.pageId;
    const current = revision;
    setBusy(true);
    setError("");
    try {
      const next = await prepare();
      if (revision !== current) return;
      await setCover(id, next);
      if (revision !== current) return;
      setLocal(next);
      setPicker(false);
      setMoving(null);
      setLink("");
    } catch (error) {
      if (revision === current) setError(errorText(error, "Não foi possível salvar a capa."));
    } finally {
      if (revision === current) setBusy(false);
    }
  };
  const apply = (next: CoverData | null) => void changeCover(() => next);
  const choose = (src: string) => apply({ src, y: cover()?.y ?? 50 });
  const upload = (file?: File | null) => {
    if (file) void changeCover(async () => ({ src: await fileToCover(file), y: cover()?.y ?? 50 }));
  };
  const useLink = () => void changeCover(async () => {
    const pasted = link().trim();
    const url = /^https?:\/\/\S+$/i.test(pasted) ? new URL(pasted) : null;
    if (!url || url.username || url.password) throw new Error("Cole um link público HTTP ou HTTPS de uma imagem.");
    await new Promise<void>((resolve, reject) => {
      const probe = new Image();
      probe.onload = () => resolve();
      probe.onerror = () => reject(new Error("Não consegui carregar a imagem deste link."));
      probe.src = url.href;
    });
    return { src: url.href, y: cover()?.y ?? 50 };
  });
  const openPicker = (t: Tab = "galeria") => { setTab(t); setError(""); setPicker(true); };
  const random = () => choose(gallery[Math.floor(Math.random() * gallery.length)].src);

  // Fecha o seletor com Esc ou clique fora; aceita colar imagem enquanto aberto.
  createEffect(() => {
    if (!picker()) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setPicker(false); } };
    const down = (e: MouseEvent) => { if (pickerRef && !pickerRef.contains(e.target as Node) && !(e.target as HTMLElement).closest(".cover-trigger")) setPicker(false); };
    const paste = (e: ClipboardEvent) => { const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/")); if (file) { e.preventDefault(); void upload(file); } };
    window.addEventListener("keydown", key, true); window.addEventListener("mousedown", down); window.addEventListener("paste", paste);
    onCleanup(() => { window.removeEventListener("keydown", key, true); window.removeEventListener("mousedown", down); window.removeEventListener("paste", paste); });
  });

  // Reposicionar: arrastar na vertical muda o enquadramento.
  const startDrag = (e: PointerEvent) => {
    if (moving() === null) return; e.preventDefault();
    const el = e.currentTarget as HTMLElement; const h = el.clientHeight; const startY = e.clientY; const start = moving()!;
    el.focus(); el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => setMoving(Math.max(0, Math.min(100, start - ((ev.clientY - startY) / h) * 100)));
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up);
  };
  const nudge = (e: KeyboardEvent) => { if (moving() === null || busy()) return; if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setMoving((y) => Math.max(0, Math.min(100, (y ?? 50) + (e.key === "ArrowUp" ? 5 : -5)))); } if (e.key === "Enter") { e.preventDefault(); apply({ ...cover()!, y: moving()! }); } if (e.key === "Escape") setMoving(null); };

  const Picker = () => <div class="cover-picker" ref={pickerRef} role="dialog" aria-label="Escolher capa"
    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
    onDrop={(e) => { e.preventDefault(); setDragOver(false); void upload(e.dataTransfer?.files[0]); }}>
    <div class="cover-tabs" role="tablist">
      <For each={[["galeria", "Galeria"], ["enviar", "Enviar"], ["link", "Link"]] as [Tab, string][]}>{([id, label]) =>
        <button role="tab" aria-selected={tab() === id} classList={{ on: tab() === id }} onClick={() => { setTab(id); setError(""); }}>{label}</button>}</For>
      <Show when={cover()}><button class="cover-tab-remove" disabled={busy()} onClick={() => apply(null)}>Remover</button></Show>
    </div>
    <Show when={tab() === "galeria"}>
      <div class="cover-grid"><For each={gallery}>{(g) => <button class="cover-thumb" classList={{ on: cover()?.src === g.src }} title={g.name} aria-label={g.name} disabled={busy()} style={{ "background-image": `url("${g.src}")` }} onClick={() => choose(g.src)}/>}</For></div>
    </Show>
    <Show when={tab() === "enviar"}>
      <button class="cover-drop" classList={{ over: dragOver() }} disabled={busy()} onClick={() => fileRef.click()}>
        <strong>{busy() ? "Processando…" : "Escolher imagem"}</strong><span>ou arraste / cole aqui (⌘V)</span>
      </button>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { void upload(e.currentTarget.files?.[0]); e.currentTarget.value = ""; }}/>
    </Show>
    <Show when={tab() === "link"}>
      <form class="cover-link" onSubmit={(e) => { e.preventDefault(); useLink(); }}>
        <input value={link()} onInput={(e) => setLink(e.currentTarget.value)} placeholder="https://…" aria-label="Link da imagem" spellcheck={false} autofocus/>
        <button type="submit" disabled={!link().trim() || busy()}>{busy() ? "…" : "Usar"}</button>
      </form>
    </Show>
    <Show when={error()}><p class="cover-error" role="alert">{error()}</p></Show>
  </div>;

  return <><Show when={cover()} fallback={
    <div class="cover-slot">
      <div class="cover-ghost">
        <button class="cover-trigger" disabled={busy()} onClick={random} title="Adicionar uma capa da galeria"><Icon name="image" size={15}/>Adicionar capa</button>
        <button class="cover-trigger more" onClick={() => openPicker()} aria-label="Escolher capa">Escolher…</button>
      </div>
      <Show when={picker()}><Picker/></Show>
    </div>}>
    {(c) => <div class="cover" classList={{ moving: moving() !== null }}>
      <div class="cover-img" style={{ "background-image": `url(${JSON.stringify(c().src)})`, "background-position": `center ${moving() ?? c().y}%` }}
        onPointerDown={startDrag} onKeyDown={nudge} tabIndex={moving() !== null ? 0 : -1} role={moving() !== null ? "slider" : undefined}
        aria-label={moving() !== null ? "Posição da capa" : undefined} aria-valuenow={moving() !== null ? Math.round(moving()!) : undefined}/>
      <Show when={moving() !== null} fallback={
        <div class="cover-actions">
          <button class="cover-trigger" onClick={() => openPicker()}>Trocar capa</button>
          <button onClick={() => setMoving(c().y)}>Reposicionar</button>
          <button disabled={busy()} onClick={() => apply(null)} aria-label="Remover capa">Remover</button>
        </div>}>
        <div class="cover-hint">Arraste para ajustar</div>
        <div class="cover-actions show">
          <button disabled={busy()} onClick={() => apply({ ...c(), y: moving()! })}>Salvar posição</button>
          <button onClick={() => setMoving(null)}>Cancelar</button>
        </div>
      </Show>
      <Show when={picker()}><Picker/></Show>
    </div>}
  </Show>
  <Show when={error() && !picker()}><p class="cover-status" role="alert">{error()}</p></Show></>;
}
