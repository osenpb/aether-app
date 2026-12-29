import type { ActivatePlugin, AppAccess } from "../../core/plugins/api";
import { freeName, join, parent } from "../../lib/names";
import { renderAssets } from "./view";
import "../resources/style.css";
import "./style.css";

async function newAssets(folder: string, app: AppAccess) {
  const path = freeName(folder, "assets", "", app.notes().map(parent));
  try {
    await app.createFolder(path);
    const note = join(path, `${path.slice(path.lastIndexOf("/") + 1)}.md`);
    await app.create(note, "```aether-assets\n```\n");
    app.open(note);
  } catch (error) {
    app.error(String(error) === "exists" ? "Ya existe una carpeta con ese nombre" : String(error));
  }
}

export const activate: ActivatePlugin = () => ({
  blocks: { "aether-assets": renderAssets },
  newItems: [{ label: "Nueva carpeta de assets", run: (folder, app) => void newAssets(folder, app) }],
});
