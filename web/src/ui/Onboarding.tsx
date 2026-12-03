import { For, Match, Show, Switch, createEffect, createSignal, on, onCleanup, onMount } from "solid-js";
import { animate, createTimeline, stagger, svg, utils } from "animejs";
import { Mascot } from "./Mascot";
import { reduced } from "./motion";
import { appPalette } from "./settings/palette";
import { type ThemePref, settings, updateSettings } from "./settings/store";

/** Boas-vindas da primeira abertura: 5 passos curtos, cada um com uma demonstração animada (anime.js).
 *  ← → navegam, Enter avança, Esc pula. Pode ser revista em Configurações › Atalhos. */
const KEY = "memobot.onboarded";
const [open, setOpen] = createSignal(!localStorage.getItem(KEY));
export const onboardingOpen = open;
export const openOnboarding = () => setOpen(true);

type Step = { id: string; kicker: string; title: string; text: string };
const steps: Step[] = [
  { id: "oi", kicker: "Boas-vindas", title: "Oi, eu sou o Memo.", text: "Suas notas ficam neste computador e podem ser exportadas em Markdown. Você pode começar sem criar conta." },
  { id: "barra", kicker: "Escrever", title: "Digite / para criar qualquer coisa", text: "Títulos, tarefas, tabelas com fórmulas, gráficos e desenhos saem do mesmo atalho. Continue digitando para filtrar." },
  { id: "tinta", kicker: "Destacar", title: "Cor, marca-texto e rabisco", text: "Selecione um trecho para colorir ou marcar. Para desenhar à mão livre, use o bloco Desenho." },
  { id: "estilo", kicker: "Aparência", title: "Deixe com a sua cara", text: "Escolha o tema e a cor do app. Dá para mudar depois em Configurações › Aparência." },
  { id: "pronto", kicker: "Pronto", title: "Tudo pronto para começar", text: "Esses atalhos resolvem quase tudo. O resto aparece quando você precisar." },
];
const accents = [15, 13, 12, 8, 6, 29, 26, 21, 19, 17, 0].map((i) => appPalette[i]);

export function Onboarding(props: { onCreate: () => void }) {
  const [step, setStep] = createSignal(0);
  const [dir, setDir] = createSignal(1);
  let root!: HTMLDivElement, card!: HTMLDivElement, stage!: HTMLDivElement, copy!: HTMLDivElement, primary!: HTMLButtonElement;
  let changing = false;
  let closing = false;
  let creating = false;
  let exitStep: ReturnType<typeof animate> | undefined;
  const still = reduced();
  const last = () => step() === steps.length - 1;

  const go = (next: number) => {
    if (changing || closing || next < 0 || next >= steps.length || next === step()) return;
    setDir(next > step() ? 1 : -1);
    if (still) { setStep(next); return; }
    changing = true;
    exitStep = animate([stage, copy], {
      opacity: 0, translateX: -24 * dir(), duration: 160, ease: "inQuad",
      onComplete: () => { changing = false; setStep(next); },
    });
  };
  const close = (create = false) => {
    if (closing) return;
    closing = true;
    creating = create;
    exitStep?.pause();
    localStorage.setItem(KEY, "1");
    const done = () => { setOpen(false); if (create) props.onCreate(); };
    if (still) return done();
    if (create) burst(primary);
    animate(card, { opacity: 0, scale: 0.96, translateY: 10, duration: 280, delay: create ? 260 : 0, ease: "inQuad" });
    animate(root, { opacity: 0, duration: 300, delay: create ? 300 : 60, ease: "linear", onComplete: done });
  };

  // Entrada de cada passo: palco e texto deslizam, filhos marcados com data-in sobem em cascata.
  createEffect(on(step, () => {
    queueMicrotask(() => {
      if (closing || !root.isConnected) return;
      primary?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      if (still) return;
      utils.set([stage, copy], { opacity: 1 });
      animate([stage, copy], { translateX: [28 * dir(), 0], opacity: [0, 1], duration: 520, delay: stagger(50), ease: "outExpo" });
      animate(copy.querySelectorAll("[data-in]"), { opacity: [0, 1], translateY: [10, 0], duration: 480, delay: stagger(55, { start: 80 }), ease: "outQuart" });
    });
  }));

  onMount(() => {
    const previousFocus = document.activeElement;
    const background = new Set<HTMLElement>();
    const container = root.parentElement!;
    const isolate = () => {
      for (const element of container.children) {
        if (element instanceof HTMLElement && element !== root && !element.inert) {
          element.inert = true;
          background.add(element);
        }
      }
    };
    isolate();
    const observer = new MutationObserver(isolate);
    observer.observe(container, { childList: true });
    if (!still) {
      animate(root, { opacity: [0, 1], duration: 260, ease: "linear" });
      animate(card, { opacity: [0, 1], scale: [0.94, 1], translateY: [18, 0], duration: 760, ease: "outElastic(1, .8)" });
    }
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && ["e", "n", "k", "j", "\\", ",", "l", "f"].includes(e.key.toLowerCase()) || e.key === "F11") {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (e.key === "Tab") { trap(e, card); return; }
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
      if ((e.target as HTMLElement).closest?.("input, [role=radio]")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(step() + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(step() - 1); }
    };
    addEventListener("keydown", key, true);
    onCleanup(() => {
      removeEventListener("keydown", key, true);
      observer.disconnect();
      for (const element of background) element.inert = false;
      if (!creating) queueMicrotask(() => {
        const target = previousFocus instanceof HTMLElement && previousFocus !== document.body && previousFocus.isConnected
          ? previousFocus : document.querySelector<HTMLElement>(".title-input, .empty-inner button");
        target?.focus({ preventScroll: true });
      });
    });
  });

  return <div ref={root} class="onb" role="dialog" aria-modal="true" aria-labelledby="onb-title">
    <div ref={card} class="onb-card" data-step={steps[step()].id}>
      <div ref={stage} class="onb-stage" aria-hidden={steps[step()].id !== "estilo"}>
        <Switch>
          <Match when={step() === 0}><HelloDemo/></Match>
          <Match when={step() === 1}><SlashDemo/></Match>
          <Match when={step() === 2}><InkDemo/></Match>
          <Match when={step() === 3}><StyleDemo/></Match>
          <Match when={step() === 4}><KeysDemo/></Match>
        </Switch>
      </div>
      <div ref={copy} class="onb-copy">
        <p class="onb-kicker" data-in>{steps[step()].kicker}<span>{step() + 1} de {steps.length}</span></p>
        <h2 id="onb-title" data-in>{steps[step()].title}</h2>
        <p class="onb-text" data-in>{steps[step()].text}</p>
        <div class="onb-foot" data-in>
          <div class="onb-dots" role="tablist" aria-label="Passos">
            <For each={steps}>{(s, i) => <button role="tab" aria-selected={i() === step()} aria-label={`Passo ${i() + 1}: ${s.kicker}`} classList={{ on: i() === step(), done: i() < step() }} onClick={() => go(i())}/>}</For>
          </div>
          <div class="onb-actions">
            <Show when={step() > 0} fallback={<button class="onb-ghost" onClick={() => close()}>Pular</button>}>
              <Show when={!last()}><button class="onb-ghost" onClick={() => go(step() - 1)}>Voltar</button></Show>
            </Show>
            <Show when={last()} fallback={<button ref={primary} class="onb-primary" onClick={() => go(step() + 1)}>{step() === 0 ? "Começar" : "Próximo"}<span aria-hidden="true">→</span></button>}>
              <button class="onb-ghost" onClick={() => close()}>Só explorar</button>
              <button ref={primary} class="onb-primary" onClick={() => close(true)}>Criar uma página</button>
            </Show>
          </div>
        </div>
      </div>
    </div>
  </div>;
}

function trap(e: KeyboardEvent, box: HTMLElement) {
  const items = [...box.querySelectorAll<HTMLElement>("button:not([disabled]),input")].filter((el) => el.offsetParent);
  if (!items.length) return;
  const first = items[0], end = items[items.length - 1];
  if (!box.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? end : first).focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); end.focus(); }
  else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first.focus(); }
}

/** Confete de pontos nas cores da paleta, saindo do botão. */
function burst(from: HTMLElement) {
  const b = from.getBoundingClientRect();
  const layer = document.createElement("div"); layer.className = "onb-burst"; document.body.append(layer);
  const dots = Array.from({ length: 28 }, (_, i) => {
    const d = document.createElement("i"); d.style.left = `${b.left + b.width / 2}px`; d.style.top = `${b.top + b.height / 2}px`;
    d.style.background = appPalette[(i * 7) % appPalette.length][1]; layer.append(d); return d;
  });
  animate(dots, {
    translateX: () => utils.random(-170, 170), translateY: () => utils.random(-200, -40), rotate: () => utils.random(-200, 200),
    scale: [{ to: () => utils.random(8, 14) / 10, duration: 200 }, { to: 0, duration: 500, delay: 180 }],
    duration: 880, ease: "outCirc", onComplete: () => layer.remove(),
  });
}

/** Loop que para sozinho quando o passo sai de cena. */
function useLoop(build: () => { pause(): unknown } | undefined) {
  onMount(() => { if (reduced()) return; const run = build(); onCleanup(() => run?.pause()); });
}

function HelloDemo() {
  let box!: HTMLDivElement;
  const chips = [["#", "Título"], ["☐", "Tarefa"], ["∑", "Conta"], ["▦", "Tabela"], ["◔", "Gráfico"], ["✎", "Desenho"]];
  useLoop(() => {
    const memo = box.querySelector(".onb-memo")!, items = box.querySelectorAll(".onb-chip");
    animate(memo, { scale: [0.4, 1], rotate: [-12, 0], duration: 900, ease: "outElastic(1, .55)" });
    animate(items, { opacity: [0, 1], scale: [0.6, 1], duration: 600, delay: stagger(70, { start: 260 }), ease: "outBack(2)" });
    return createTimeline({ loop: true, delay: 900 })
      .add(memo, { translateY: [0, -8, 0], duration: 1400, ease: "inOutSine" }, 0)
      .add(memo, { rotate: [0, -8, 6, 0], duration: 900, ease: "inOutSine" }, 200)
      .add(items, { translateY: [{ to: ((_: unknown, i: number) => (i % 2 ? 6 : -6)) as unknown as number }, { to: 0 }], duration: 2400, delay: stagger(120), ease: "inOutSine" }, 0);
  });
  return <div ref={box} class="onb-hello">
    <For each={chips}>{([icon, label], i) => <span class="onb-chip" style={{ "--a": `${i() * 60 - 90}deg` }}><b>{icon}</b>{label}</span>}</For>
    <div class="onb-memo"><Mascot size={96} lines/></div>
  </div>;
}

function SlashDemo() {
  let box!: HTMLDivElement;
  const [typed, setTyped] = createSignal("");
  const [sel, setSel] = createSignal(-1);
  const items: [string, string][] = [["#", "Título"], ["☐", "Lista de tarefas"], ["▦", "Tabela com fórmulas"], ["◔", "Gráfico de barras"], ["✎", "Desenho"]];
  const shown = () => (typed().length > 1 ? items.filter(([, l]) => l.toLowerCase().includes(typed().slice(1))) : items);
  useLoop(() => {
    const menu = box.querySelector(".onb-menu")!, chart = box.querySelector(".onb-chart")!, bars = box.querySelectorAll(".onb-chart i");
    const type = (text: string) => () => setTyped(text);
    return createTimeline({ loop: true, loopDelay: 300 })
      .call(() => { setTyped(""); setSel(-1); utils.set(menu, { opacity: 0, translateY: -4 }); utils.set(chart, { opacity: 0 }); utils.set(bars, { scaleY: 0 }); }, 0)
      .call(type("/"), 500)
      .add(menu, { opacity: 1, translateY: 0, duration: 220, ease: "outQuad" }, 540)
      .call(() => setSel(0), 700).call(() => setSel(1), 950)
      .call(type("/g"), 1300).call(type("/gr"), 1420).call(type("/grá"), 1540)
      .call(() => setSel(0), 1600)
      .add(menu, { opacity: 0, scale: 0.98, duration: 160, ease: "inQuad" }, 2200)
      .call(() => setTyped(""), 2360)
      .add(chart, { opacity: 1, duration: 200 }, 2380)
      .add(bars, { scaleY: [0, 1], duration: 900, delay: stagger(90), ease: "outElastic(1, .7)" }, 2400)
      .add(chart, { opacity: 0, duration: 260 }, 4300);
  });
  return <div ref={box} class="onb-page">
    <div class="onb-line w60"/><div class="onb-line w80"/>
    <div class="onb-input">{typed()}<i class="onb-caret"/></div>
    <div class="onb-menu">
      <For each={shown()}>{([icon, label], i) => <div classList={{ on: i() === sel() }}><b>{icon}</b>{label}</div>}</For>
    </div>
    <div class="onb-chart"><For each={[42, 70, 55, 88, 64]}>{(h) => <i style={{ height: `${h}%` }}/>}</For></div>
  </div>;
}

function InkDemo() {
  let box!: HTMLDivElement;
  useLoop(() => {
    const marks = box.querySelectorAll(".onb-mark"), word = box.querySelector(".onb-colored")!;
    const loops = svg.createDrawable(box.querySelectorAll(".onb-scribble path"));
    return createTimeline({ loop: true, loopDelay: 1200 })
      .call(() => { utils.set(marks, { "--p": "0%" }); word.classList.remove("on"); utils.set(loops, { draw: "0 0" }); }, 0)
      .add(marks, { "--p": "100%", duration: 520, delay: stagger(520, { start: 300 }), ease: "inOutQuad" }, 0)
      .call(() => word.classList.add("on"), 1500)
      .add(loops, { draw: ["0 0", "0 1"], duration: 900, delay: stagger(300), ease: "inOutQuad" }, 1900);
  });
  return <div ref={box} class="onb-ink">
    <p>Reunião de <span class="onb-mark mk-amarelo">sexta</span>: fechar o <span class="onb-mark mk-verde">orçamento</span> e mandar a <span class="onb-colored">proposta</span> até <span class="onb-mark mk-rosa">dia 12</span>.</p>
    <svg class="onb-scribble" viewBox="0 0 400 110" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M40 70c30-40 70-40 90-10s50 30 80-5 60-30 85 0 40 25 70 0" style={{ stroke: "var(--accent, var(--text))" }} stroke-width="3"/>
      <path d="M300 28l14 14 26-30" style={{ stroke: "var(--c-verde, #448361)" }} stroke-width="4"/>
    </svg>
  </div>;
}

function StyleDemo() {
  let box!: HTMLDivElement;
  const themes: [ThemePref, string][] = [["light", "Claro"], ["dark", "Escuro"], ["system", "Sistema"]];
  onMount(() => { if (!reduced()) animate(box.querySelectorAll(".onb-swatch"), { scale: [0, 1], duration: 500, delay: stagger(30, { from: "center", start: 200 }), ease: "outBack(2.4)" }); });
  const pickAccent = (hex: string, el: HTMLElement) => {
    updateSettings({ accent: hex });
    if (!reduced()) animate(el, { scale: [0.8, 1.15, 1], duration: 420, ease: "outBack(3)" });
  };
  return <div ref={box} class="onb-style">
    <div class="onb-themes" role="radiogroup" aria-label="Tema">
      <For each={themes}>{([value, label]) => <button role="radio" aria-checked={settings().theme === value} class={`onb-theme t-${value}`} onClick={() => updateSettings({ theme: value })}><span class="onb-mini"><i/><i/><i/></span>{label}</button>}</For>
    </div>
    <div class="onb-swatches" role="radiogroup" aria-label="Cor do app">
      <button role="radio" aria-checked={!settings().accent} class="onb-swatch ink" title="Tinta (padrão)" aria-label="Tinta (padrão)" onClick={(e) => pickAccent("", e.currentTarget)}/>
      <For each={accents}>{([label, hex]) => <button role="radio" aria-checked={settings().accent === hex} class="onb-swatch" style={{ background: hex }} title={label} aria-label={label} onClick={(e) => pickAccent(hex, e.currentTarget)}/>}</For>
    </div>
  </div>;
}

function KeysDemo() {
  let box!: HTMLDivElement;
  const keys: [string, string][] = [["⌘N", "Nova página"], ["/", "Blocos"], ["⌘K", "Buscar"], ["⌘J", "Falar com o Memo"], ["⌘E", "Ler ou editar"], ["⌘,", "Configurações"]];
  useLoop(() => {
    animate(box.querySelectorAll(".onb-key"), { opacity: [0, 1], translateY: [14, 0], rotateX: [-50, 0], duration: 620, delay: stagger(60, { grid: [3, 2], from: "first" }), ease: "outBack(1.6)" });
    return animate(box.querySelectorAll(".onb-key kbd"), { translateY: [0, 2, 0], duration: 260, delay: stagger(320, { start: 900 }), loop: true, loopDelay: 1400, ease: "inOutQuad" });
  });
  return <div ref={box} class="onb-keys">
    <For each={keys}>{([k, label]) => <div class="onb-key"><kbd>{k}</kbd><span>{label}</span></div>}</For>
  </div>;
}
