import type { ActivatePlugin, AppAccess } from "../../core/plugins/api";
import { freeName } from "../../lib/names";
import { renderResources } from "./view";
import "./style.css";

async function newResources(folder: string, app: AppAccess) {
  const path = freeName(folder, "resources", ".md", app.notes());
  try {
    await app.create(path, "```aether-resources\n```\n");
    app.open(path);
  } catch (error) {
    app.error(String(error));
  }
}

export const activate: ActivatePlugin = () => ({
  blocks: { "aether-resources": renderResources },
  newItems: [{ label: "Nueva nota resources", run: (folder, app) => void newResources(folder, app) }],
});
