export type PageTemplate = { id: string; title: string; content: string };

const storageKey = "memobot.templates";
export const defaultTemplates: PageTemplate[] = [
  { id: "daily", title: "Nota diária", content: "## Gratidão\n\n## Prioridades\n- [ ] \n\n## Notas\n\n## Amanhã\n" },
  { id: "meeting", title: "Reunião", content: "## Participantes\n\n## Pauta\n\n## Decisões\n\n## Ações\n- [ ] \n" },
  { id: "study", title: "Estudo", content: "## Tema\n\n## Conceitos\n\n## Perguntas\n\n## Revisão\n- [ ] \n" },
];

export function loadTemplates(): PageTemplate[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null") as PageTemplate[] | null;
    if (!Array.isArray(saved)) return defaultTemplates;
    const valid = saved.filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.content === "string");
    const custom = new Map(valid.map((item) => [item.id, item]));
    return defaultTemplates.map((template) => custom.get(template.id) ?? template).concat(valid.filter((item) => !defaultTemplates.some((base) => base.id === item.id)));
  } catch { return defaultTemplates; }
}

export function saveTemplates(templates: PageTemplate[]) {
  localStorage.setItem(storageKey, JSON.stringify(templates));
}

export function mergeTemplates(current: PageTemplate[], incoming: PageTemplate[]): PageTemplate[] {
  const merged = new Map(current.map((template) => [template.id, template]));
  incoming.forEach((template) => { if (template.id && template.title && typeof template.content === "string") merged.set(template.id, template); });
  return [...merged.values()];
}
