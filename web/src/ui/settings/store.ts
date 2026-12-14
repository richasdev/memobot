import { createSignal } from "solid-js";
import { invoke } from "@tauri-apps/api/core";

/** Preferências de aparência e editor. Aplicadas como atributos/variáveis CSS no <html>, sem re-render. */
export type ThemePref = "light" | "dark" | "system";
export type FontPref = "sans" | "serif" | "mono";
export type SizePref = "small" | "default" | "large";
export type WidthPref = "normal" | "wide" | "full";
export type DensityPref = "compact" | "default" | "relaxed";
export type TintPref = "none" | "leve" | "medio" | "forte";
export type AppIconPref = "pautado" | "caderno" | "grafite" | "nota" | "original" | "traco-claro" | "traco-escuro";

export type Settings = {
  theme: ThemePref; appIcon: AppIconPref; font: FontPref; size: SizePref; width: WidthPref; density: DensityPref;
  spellcheck: boolean; reduceMotion: boolean; sidebarFont: boolean; quickCaptureEnabled: boolean; quickCaptureShortcut: string;
  backupFolder: string; backupIntervalHours: number; backupRetention: number;
  historyMaxVersions: number; historyMaxBytes: number;
  /** Cor de destaque do app em #rrggbb; vazio = tinta (preto e branco). */
  accent: string; tint: TintPref;
};

const key = "memobot.settings";
export const defaults: Settings = { theme: "light", appIcon: "pautado", font: "sans", size: "default", width: "full", density: "default", spellcheck: false, reduceMotion: false, sidebarFont: false, quickCaptureEnabled: true, quickCaptureShortcut: "Alt+Shift+Space", backupFolder: "", backupIntervalHours: 24, backupRetention: 0, historyMaxVersions: 50, historyMaxBytes: 52_428_800, accent: "", tint: "none" };

const load = (): Settings => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved) return { ...defaults, ...saved };
    const legacy = localStorage.getItem("memobot.theme"); // tema salvo antes das configurações
    return { ...defaults, theme: legacy === "dark" ? "dark" : "light" };
  } catch { return { ...defaults }; }
};

const media = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
const [settings, setSignal] = createSignal<Settings>(load());
const [systemDark, setSystemDark] = createSignal(!!media?.matches);
media?.addEventListener("change", (e) => { setSystemDark(e.matches); apply(settings()); });

export const resolvedTheme = () => { const t = settings().theme; return t === "system" ? (systemDark() ? "dark" : "light") : t; };

const sizes: Record<SizePref, string> = { small: "14px", default: "16px", large: "18px" };
const widths: Record<WidthPref, string> = { normal: "708px", wide: "900px", full: "100%" };
const leading: Record<DensityPref, string> = { compact: "1.45", default: "1.6", relaxed: "1.8" };
const tints: Record<TintPref, string> = { none: "0%", leve: "3.5%", medio: "7%", forte: "12%" };
/** Texto escuro ou claro sobre a cor de destaque, pelo contraste (luminância relativa WCAG). */
const onColor = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (l + 0.05) / 0.05 > 1.05 / (l + 0.05) ? "dark" : "light";
};

let fadeTimer: ReturnType<typeof setTimeout> | undefined;
function apply(s: Settings) {
  const root = document.documentElement;
  root.dataset.motion = s.reduceMotion ? "reduce" : "full";
  const theme = s.theme === "system" ? (media?.matches ? "dark" : "light") : s.theme;
  // Troca de tema com crossfade curto das cores (ver motion.css); sem efeito na primeira aplicação.
  if (root.dataset.theme && root.dataset.theme !== theme && !s.reduceMotion) {
    root.classList.add("theme-fading"); clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => root.classList.remove("theme-fading"), 320);
  }
  root.dataset.theme = theme;
  root.dataset.font = s.font;
  root.dataset.sidebarFont = s.sidebarFont ? "page" : "ui";
  root.style.setProperty("--page-size", sizes[s.size]);
  root.style.setProperty("--page-width", widths[s.width]);
  root.style.setProperty("--page-leading", leading[s.density]);
  const accent = /^#[0-9a-f]{6}$/i.test(s.accent) ? s.accent : "";
  if (accent) {
    const on = onColor(accent);
    root.dataset.accent = on; root.style.setProperty("--accent", accent); root.style.setProperty("--accent-on", on === "dark" ? "#1b1b1a" : "#ffffff");
    if (s.tint !== "none") { root.dataset.tint = s.tint; root.style.setProperty("--tint", tints[s.tint]); } else delete root.dataset.tint;
  } else { delete root.dataset.accent; delete root.dataset.tint; }
}
if (typeof document !== "undefined") apply(settings());

// Ícone do app no Dock (só no app nativo). O padrão é o ícone do pacote; os outros trocam enquanto o app está aberto.
const isDesktop = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
/** Só o app nativo no macOS troca o ícone do Dock; fora dele o seletor fica oculto. */
export const canSetAppIcon = isDesktop && /Mac/.test(navigator.userAgent);
let shownIcon: AppIconPref = "pautado";
const applyIcon = (icon: AppIconPref) => {
  if (!canSetAppIcon || icon === shownIcon) return;
  shownIcon = icon;
  void invoke("set_app_icon", { name: icon }).catch(() => { shownIcon = "pautado"; });
};
applyIcon(settings().appIcon);

export { settings };
export function updateSettings(patch: Partial<Settings>) {
  const next = { ...settings(), ...patch }; setSignal(next); apply(next); applyIcon(next.appIcon);
  localStorage.setItem(key, JSON.stringify(next));
  if (patch.theme) localStorage.setItem("memobot.theme", resolvedTheme()); // mantém compatibilidade
}
export const resetSettings = () => updateSettings({ ...defaults });
