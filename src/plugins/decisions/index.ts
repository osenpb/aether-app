import type { ActivatePlugin, AppAccess } from "../../core/plugins/api";
import { isDecision } from "../../lib/decisions";
import { freeName, join, parent } from "../../lib/names";
import { renderDecisions } from "./view";
import "./style.css";

/** The note that shows the table of a folder, made the first time it is asked for. */
async function openTable(folder: string, app: AppAccess) {
  if (!app.notes().some((path) => isDecision(path) && (!folder || path.startsWith(`${folder}/`))))
    return app.error("Aquí no hay notas DEC-… todavía");
  const name = `Índice de decisiones`;
  const path = join(folder, `${name}.md`);
  try {
    if (!app.notes().includes(path)) await app.create(freeName(folder, name, ".md", app.notes()), "```aether-decisions\n```\n");
    app.open(path);
  } catch (error) {
    app.error(String(error));
  }
}

export const activate: ActivatePlugin = () => ({
  blocks: { "aether-decisions": renderDecisions },
  newItems: [{ label: "Tabla de decisiones", run: (folder, app) => void openTable(folder || parent(folder), app) }],
});
