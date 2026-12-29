import type { PluginManifest } from "../../core/plugins/api";

export const dictionary: PluginManifest = {
  id: "dictionary",
  name: "Diccionario",
  description: "Definiciones en inglés (WordNet), sin internet, al guardar una palabra en el vocabulario.",
  enabledByDefault: true,
  options: [],
  load: () => import("./index"),
};
