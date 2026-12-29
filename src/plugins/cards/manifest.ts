import type { PluginManifest } from "../../core/plugins/api";

export const cards: PluginManifest = {
  id: "cards",
  name: "Tarjetas de repaso",
  description: "Repasa las líneas `Pregunta :: Respuesta` de tus notas, espaciando las que ya sabes, y guarda el vocabulario que vas encontrando.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
