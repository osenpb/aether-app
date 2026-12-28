import type { ActivatePlugin, AppAccess } from "../../core/plugins/api";
import { freeName, join } from "../../lib/names";
import { writeConfig } from "./config";
import { templates } from "./templates";
import { renderDatabase } from "./view";
import "./style.css";

/** A database is a folder with a note of the same name that shows it. */
async function newDatabase(folder: string, app: AppAccess) {
  const chosen = await app.choose("Nueva base de datos", templates.map(({ id, label, description, config }) => ({
    id, label, description, chips: config.view === "tablero" ? config.states : ["Tabla"],
  })));
  const template = templates.find((t) => t.id === chosen);
  if (!template) return;
  const taken = app.notes().map((note) => note.slice(0, Math.max(note.lastIndexOf("/"), 0)));
  const path = freeName(folder, template.folder, "", taken);
  try {
    await app.createFolder(path);
    const host = join(path, `${path.slice(path.lastIndexOf("/") + 1)}.md`);
    await app.create(host, `\`\`\`aether-base\n${writeConfig({ ...template.config, folder: null })}\n\`\`\`\n`);
    app.open(host);
  } catch (error) {
    app.error(String(error) === "exists" ? "Ya existe una carpeta con ese nombre" : String(error));
  }
}

export const activate: ActivatePlugin = () => ({
  blocks: { "aether-base": renderDatabase },
  newItems: [{ label: "Nueva base de datos…", run: (folder, app) => void newDatabase(folder, app) }],
});
