import type { PluginManifest } from "../../core/plugins/api";

export const database: PluginManifest = {
  id: "database",
  name: "Bases de datos",
  description: "Muestra las notas de una carpeta como tabla o tablero kanban, con sus propiedades.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
