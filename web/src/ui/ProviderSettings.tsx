import { For, Show, createMemo, createSignal, onMount } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { type AISettings, type Provider, type ProviderId, baseUrlFor, groups, modelFor, providerById, providers, saveSettings } from "./providers";

type KeyStatus = Partial<Record<ProviderId, boolean>>;
export type Status = { available: boolean; keys: KeyStatus; savedKeys: KeyStatus };
export const unavailable: Status = { available: false, keys: {}, savedKeys: {} };
const isDesktop = () => "__TAURI_INTERNALS__" in window;
const errText = (e: unknown, fallback: string) => (typeof e === "string" ? e : e instanceof Error ? e.message : fallback);

export async function loadStatus(): Promise<Status> {
  if (!isDesktop()) return unavailable;
  try {
    const status = await invoke<Omit<Status, "available">>("ai_provider_status");
    return { available: true, ...status };
  } catch { return unavailable; }
}

export const ready = (status: Status, p: Provider) => status.available && (p.kind === "local" || !!status.keys[p.id]);

export function ProviderSettings(props: { settings: AISettings; onChange: (s: AISettings) => void; onClose: () => void; onStatus?: (s: Status) => void }) {
  const [status, setStatus] = createSignal<Status>(unavailable);
  const [detail, setDetail] = createSignal<ProviderId | null>(null);
  const [key, setKey] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal<{ ok: boolean; text: string } | null>(null);
  const current = createMemo(() => (detail() ? providerById(detail()!) : null));

  const refresh = async () => { const s = await loadStatus(); setStatus(s); props.onStatus?.(s); };
  onMount(() => { void refresh(); });

  const update = (patch: Partial<AISettings>) => { const next = { ...props.settings, ...patch }; saveSettings(next); props.onChange(next); };
  const setModel = (id: ProviderId, model: string) => update({ models: { ...props.settings.models, [id]: model } });
  const setBaseUrl = (id: ProviderId, url: string) => update({ baseUrls: { ...props.settings.baseUrls, [id]: url } });
  const open = (id: ProviderId) => { setDetail(id); setKey(""); setMessage(null); };
  const openList = () => { setDetail(null); setKey(""); setMessage(null); };

  const statusLabel = (p: Provider) => {
    const s = status();
    if (!s.available) return "Desktop";
    if (p.kind === "local") return "Local";
    return s.savedKeys[p.id] ? "Chave salva" : s.keys[p.id] ? "Variável de ambiente" : "Sem chave";
  };

  const saveKey = async (p: Provider) => {
    if (!key().trim()) return; setBusy(true); setMessage(null);
    try {
      await invoke("save_ai_key", { provider: p.id, apiKey: key().trim() });
      setKey(""); await refresh(); setMessage({ ok: true, text: "Chave salva no Chaves do macOS." });
    } catch (e) { setMessage({ ok: false, text: errText(e, "Não foi possível salvar a chave.") }); } finally { setBusy(false); }
  };
  const removeKey = async (p: Provider) => {
    setBusy(true); setMessage(null);
    try { await invoke("remove_ai_key", { provider: p.id }); await refresh(); setMessage({ ok: true, text: "Chave removida." }); }
    catch (e) { setMessage({ ok: false, text: errText(e, "Não foi possível remover a chave.") }); } finally { setBusy(false); }
  };
  const test = async (p: Provider) => {
    setBusy(true); setMessage(null);
    try { await invoke<string>("ai_test", { provider: p.id, model: props.settings.models[p.id], baseUrl: baseUrlFor(props.settings, p.id) }); setMessage({ ok: true, text: "Conexão funcionando." }); }
    catch (e) { setMessage({ ok: false, text: errText(e, "A conexão falhou.") }); } finally { setBusy(false); }
  };

  return <section class="prov" aria-label="Provedores de IA">
    <Show when={current()} fallback={<>
      <header class="prov-head"><strong>Provedor de IA</strong><button class="icon-button" aria-label="Fechar configurações" title="Fechar" onClick={props.onClose}>×</button></header>
      <div class="prov-list">
        <For each={groups}>{(g) => <div class="prov-group">
          <div class="prov-caption">{g.label}</div>
          <For each={providers.filter((p) => p.kind === g.kind)}>{(p) => {
            const active = () => props.settings.provider === p.id;
            return <button class="prov-row" classList={{ active: active(), off: !status().available }} onClick={() => open(p.id)} aria-current={active() ? "true" : undefined}>
              <span class="prov-radio" aria-hidden="true"/>
              <span class="prov-name">{p.name}</span>
              <span class="prov-chip" classList={{ ok: ready(status(), p) }}>{statusLabel(p)}</span>
              <span class="prov-go" aria-hidden="true">›</span>
            </button>;
          }}</For>
        </div>}</For>
        <Show when={!isDesktop()}><p class="prov-foot">A IA funciona no app desktop.</p></Show>
      </div>
    </>}>
      {(p) => <>
        <header class="prov-head"><button class="icon-button" aria-label="Voltar" title="Voltar" disabled={busy()} onClick={() => openList()}>‹</button><strong>{p().name}</strong><span class="prov-chip" classList={{ ok: ready(status(), p()) }}>{statusLabel(p())}</span></header>
        <div class="prov-detail">
          <p class="prov-note">{p().note}</p>

          <Show when={p().kind === "api"}>
            <label class="prov-field">Chave da API
              <div class="prov-inline">
                <input type="password" value={key()} onInput={(e) => setKey(e.currentTarget.value)} placeholder={status().savedKeys[p().id] ? "Chave salva · cole outra para trocar" : p().keyHint ?? "Cole a chave"} autocomplete="off" spellcheck={false} disabled={!status().available || busy()}/>
                <button class="prov-btn" disabled={!key().trim() || busy() || !status().available} onClick={() => void saveKey(p())}>Salvar</button>
              </div>
            </label>
            <div class="prov-links">
              <Show when={p().keyUrl}><a href={p().keyUrl} target="_blank" rel="noreferrer">Onde pego a chave?</a></Show>
              <Show when={status().savedKeys[p().id]}><button class="prov-link" disabled={busy()} onClick={() => void removeKey(p())}>Remover chave</button></Show>
            </div>
            <Show when={p().credits}>{(credits) =>
              <p class="prov-note">{credits().text} <a href={credits().url} target="_blank" rel="noreferrer">Ver elegibilidade</a></p>
            }</Show>
          </Show>

          <Show when={p().kind === "local"}>
            <label class="prov-field">Endereço<input value={baseUrlFor(props.settings, p().id) ?? ""} onChange={(e) => setBaseUrl(p().id, e.currentTarget.value.trim())} spellcheck={false}/></label>
          </Show>

          <label class="prov-field">Modelo
            <input list={`models-${p().id}`} value={modelFor(props.settings, p().id)} onChange={(e) => setModel(p().id, e.currentTarget.value.trim())} spellcheck={false}/>
            <datalist id={`models-${p().id}`}><For each={p().models}>{(m) => <option value={m}/>}</For></datalist>
          </label>

          <Show when={message()}>{(m) => <p class="prov-msg" classList={{ error: !m().ok }} role={m().ok ? "status" : "alert"}>{m().text}</p>}</Show>

          <div class="prov-actions">
            <button class="prov-btn ghost" disabled={busy() || !ready(status(), p())} onClick={() => void test(p())}>Testar</button>
            <button class="prov-btn primary" disabled={busy() || !ready(status(), p()) || props.settings.provider === p().id} onClick={() => { update({ provider: p().id }); props.onClose(); }}>
              {props.settings.provider === p().id ? "Em uso" : "Usar este"}
            </button>
          </div>
        </div>
      </>}
    </Show>
  </section>;
}
