import type { PluginManifest } from "../../core/plugins/api";

export const templates: PluginManifest = {
  id: "templates",
  name: "Plantillas",
  description: "Proyectos, decisiones y más ya armados, y tus propias plantillas (carpeta Plantillas).",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
