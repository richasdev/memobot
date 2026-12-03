/** Movimento do app em um só lugar: molas curtas, sem quicar, e tudo desligado quando a pessoa pede menos movimento. */
export const reduced = () =>
  document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;

export const spring = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;
