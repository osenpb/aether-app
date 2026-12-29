import type { PluginManifest } from "../../core/plugins/api";

export const calendar: PluginManifest = {
  id: "calendar",
  name: "Calendario",
  description: "Un mes con tus bitácoras, las notas con fecha y las tareas con 📅 AAAA-MM-DD.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
