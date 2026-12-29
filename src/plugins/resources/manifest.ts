import type { PluginManifest } from "../../core/plugins/api";

export const resources: PluginManifest = {
  id: "resources",
  name: "Resources",
  description: "Notas para guardar enlaces con su descripción.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
