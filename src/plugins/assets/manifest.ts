import type { PluginManifest } from "../../core/plugins/api";

export const assets: PluginManifest = {
  id: "assets",
  name: "Carpetas de assets",
  description: "Galería de los archivos y enlaces de un contexto, con su descripción.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
