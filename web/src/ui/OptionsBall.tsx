import { Index, Show, createSignal, onCleanup } from "solid-js";
import { Icon } from "./icons";
import { enter } from "./motion";

type Props = { dark: boolean; hasPage: boolean; toggleTheme: () => void; openTrash: () => void; importMarkdown: () => void; exportPage: () => void; exportSpace: () => void; openSettings: () => void };

/** Canto da barra lateral: uma bolinha só. Ao clicar, as opções sobem num cartão (tema, lixeira, importar, exportar, configurações). */
export function OptionsBall(props: Props) {
  const [open, setOpen] = createSignal(false);
  let ball!: HTMLButtonElement;
  let menu: HTMLDivElement | undefined;
  const items = () => [
    { icon: props.dark ? "sun" : "moon", label: props.dark ? "Tema claro" : "Tema escuro", run: props.toggleTheme, keep: true },
    { icon: "bin", label: "Lixeira", run: props.openTrash },
    { icon: "import", label: "Importar Markdown", run: props.importMarkdown },
    ...(props.hasPage ? [{ icon: "export", label: "Exportar página", run: props.exportPage }] : []),
    { icon: "archive", label: "Exportar tudo", run: props.exportSpace },
    { icon: "gear", label: "Configurações", run: props.openSettings, hint: "⌘," },
  ];
  // Ao escolher uma opção, o menu fecha e o foco volta à bolinha antes da ação: uma janela aberta em seguida
  // (Lixeira, Importar) guarda a bolinha como origem e devolve o foco a ela ao fechar.
  const close = (focusBall = false) => { setOpen(false); if (focusBall) ball.focus(); };
  const toggle = () => {
    if (open()) { close(); return; }
    setOpen(true);
    requestAnimationFrame(() => { if (menu) { enter(menu, 8, 180); menu.querySelector<HTMLButtonElement>("button")?.focus(); } });
  };
  const outside = (event: MouseEvent) => { if (open() && !(event.target as Element).closest?.(".options-ball-wrap")) close(); };
  // Esc fecha de qualquer lugar (o foco pode ter saído do cartão, por exemplo depois de um clique).
  const escape = (event: KeyboardEvent) => { if (open() && event.key === "Escape") { event.preventDefault(); close(true); } };
  document.addEventListener("mousedown", outside); document.addEventListener("keydown", escape);
  onCleanup(() => { document.removeEventListener("mousedown", outside); document.removeEventListener("keydown", escape); });
  const keys = (event: KeyboardEvent) => {
    const buttons = [...(menu?.querySelectorAll<HTMLButtonElement>("button") ?? [])]; const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); buttons[(at + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus(); }
    else if (event.key === "Home" || event.key === "End") { event.preventDefault(); buttons[event.key === "Home" ? 0 : buttons.length - 1]?.focus(); }
    else if (event.key === "Tab") close();
  };
  return <div class="options-ball-wrap">
    <Show when={open()}>
      <div class="options-menu" role="menu" aria-label="Opções" ref={menu} onKeyDown={keys}>
        {/* Index (e não For): trocar o tema muda só o rótulo, sem recriar o botão, e o foco fica nele. */}
        <Index each={items()}>{(item) => <button role="menuitem" onClick={() => { if (!item().keep) close(true); item().run(); }}><Icon name={item().icon}/><span>{item().label}</span><Show when={item().hint}><kbd>{item().hint}</kbd></Show></button>}</Index>
      </div>
    </Show>
    <button ref={ball} class="options-ball" classList={{ open: open() }} aria-label="Opções" aria-haspopup="menu" aria-expanded={open()} title="Opções" onClick={toggle} onKeyDown={(event) => { if (event.key === "ArrowUp" && !open()) { event.preventDefault(); toggle(); } }}><Icon name="more"/></button>
  </div>;
}
