import type { ActivatePlugin, AppAccess } from "../../core/plugins/api";
import { freeName, join } from "../../lib/names";
import { renderDatabase } from "./view";
import "./style.css";

/** A database is a folder with a note of the same name that shows it. */
async function newDatabase(folder: string, app: AppAccess) {
  const path = freeName(folder, "Base de datos", "", app.notes().map((note) => note.slice(0, note.lastIndexOf("/"))));
  try {
    await app.createFolder(path);
    const host = join(path, `${path.slice(path.lastIndexOf("/") + 1)}.md`);
    await app.create(host, "```aether-base\nvista: tablero\n```\n");
    app.open(host);
  } catch (error) {
    app.error(String(error) === "exists" ? "Ya existe una carpeta con ese nombre" : String(error));
  }
}

export const activate: ActivatePlugin = () => ({
  blocks: { "aether-base": renderDatabase },
  newItems: [{ label: "Nueva base de datos", run: (folder, app) => void newDatabase(folder, app) }],
});
