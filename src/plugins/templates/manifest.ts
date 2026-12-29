import type { PluginManifest } from "../../core/plugins/api";

export const templates: PluginManifest = {
  id: "templates",
  name: "Plantillas",
  description: "Crea proyectos, decisiones, resources y carpetas de assets ya armados.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
