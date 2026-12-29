import type { PluginManifest } from "../../core/plugins/api";

export const library: PluginManifest = {
  id: "library",
  name: "Biblioteca",
  description: "Tus PDF con su portada, autor y valoración, y una nota por libro.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
