import type { PluginManifest } from "../../core/plugins/api";

export const codeBlocks: PluginManifest = {
  id: "code-blocks",
  name: "Bloques de código",
  description: "Colores de sintaxis y números de línea en los bloques de código.",
  enabledByDefault: true,
  options: [
    { key: "numbers", label: "Números de línea", description: "Numera las líneas de cada bloque.", default: true },
  ],
  load: () => import("./index"),
};
