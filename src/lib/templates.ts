// What the templates write. Pure text: creating the files is the plugin's job.
import { join, parent } from "./names";

export const PROJECT_NOTES: [name: string, text: string][] = [
  ["Alcance y etapas", "## Objetivo\n\n## Alcance\n\n## Fuera de alcance\n\n## Etapas\n\n- [ ] \n"],
  ["Arquitectura", "## Resumen\n\n## Componentes\n\n## Datos\n\n## Riesgos\n"],
  ["Avances", "## Hecho\n\n## Pendiente\n\n- [ ] \n\n## Dónde quedamos\n"],
  ["resources", "```aether-resources\n```\n"],
];

const NUMBER = /(?:^|\/)DEC-(\d+)[^/]*\.md$/i;

/**
 * Where a new decision goes and which number it takes. Each project counts on
 * its own: only the folder and the one above it are looked at.
 */
export function nextDecision(folder: string, notes: string[], folders: string[]) {
  const own = join(folder, "Decisiones");
  const target = folders.includes(own) ? own : folder;
  const numbersUnder = (root: string) =>
    notes.filter((note) => !root || note.startsWith(`${root}/`)).flatMap((note) => NUMBER.exec(note)?.[1] ?? []).map(Number);
  let found = numbersUnder(target);
  if (!found.length && parent(target)) found = numbersUnder(parent(target));
  const number = Math.max(0, ...found) + 1;
  return { folder: target, id: `DEC-${String(number).padStart(3, "0")}` };
}

export const decisionText = (id: string, date: string) => `---
tipo: decision
id: ${id}
fecha: ${date}
estado: propuesta
resumen: ""
---

# ${id} · Título de la decisión

## Contexto

## Decisión

## Por qué

## Alternativas descartadas

## Consecuencias

## Notas relacionadas
`;
