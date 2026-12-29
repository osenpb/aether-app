import type { PluginManifest } from "../../core/plugins/api";

export const decisions: PluginManifest = {
  id: "decisions",
  name: "Tabla de decisiones",
  description: "Las notas DEC de una carpeta en una tabla, con su estado y resumen.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
