// Turns the settings into the parts of the plugins that are on.
import type { Settings } from "../../lib/settings";
import type { PluginManifest, PluginParts } from "./api";

export const isEnabled = (plugin: PluginManifest, settings: Settings) =>
  settings.plugins[plugin.id]?.enabled ?? plugin.enabledByDefault;

export const optionsOf = (plugin: PluginManifest, settings: Settings): Record<string, boolean> =>
  Object.fromEntries(plugin.options.map((o) => [o.key, settings.plugins[plugin.id]?.options[o.key] ?? o.default]));

export type Loaded = Required<Omit<PluginParts, "editor" | "opens" | "define">> & {
  editor: NonNullable<PluginParts["editor"]>[];
  openers: NonNullable<PluginParts["opens"]>[];
  definers: NonNullable<PluginParts["define"]>[];
};

export const nothingLoaded = (): Loaded => ({ codeLanguages: [], editor: [], blocks: {}, newItems: [], commands: [], openers: [], definers: [] });

/** A plugin that fails to start is reported and left out; the app goes on. */
export async function loadPlugins(
  plugins: PluginManifest[],
  settings: Settings,
  report: (message: string) => void,
): Promise<Loaded> {
  const out = nothingLoaded();
  for (const plugin of plugins.filter((p) => isEnabled(p, settings))) {
    try {
      const parts = (await plugin.load()).activate(optionsOf(plugin, settings));
      out.codeLanguages.push(...(parts.codeLanguages ?? []));
      if (parts.editor) out.editor.push(parts.editor);
      Object.assign(out.blocks, parts.blocks);
      out.newItems.push(...(parts.newItems ?? []));
      out.commands.push(...(parts.commands ?? []));
      if (parts.opens) out.openers.push(parts.opens);
      if (parts.define) out.definers.push(parts.define);
    } catch (error) {
      report(`No se pudo activar «${plugin.name}»: ${error}`);
    }
  }
  return out;
}
