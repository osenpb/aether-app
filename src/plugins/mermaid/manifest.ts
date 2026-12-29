import type { PluginManifest } from "../../core/plugins/api";

export const mermaid: PluginManifest = {
  id: "mermaid",
  name: "Diagramas Mermaid",
  description: "Dibuja los bloques de código `mermaid`.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
