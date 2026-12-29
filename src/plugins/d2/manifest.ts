import type { PluginManifest } from "../../core/plugins/api";

export const d2: PluginManifest = {
  id: "d2",
  name: "Diagramas D2",
  description: "Dibuja los bloques de código `d2`. Obsidian no los dibuja.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
