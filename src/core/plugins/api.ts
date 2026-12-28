// Everything a plugin may use from the app. Plugins import from here, from
// CodeMirror and from `lib`, never from the rest of `core`.
import type { LanguageDescription } from "@codemirror/language";
import type { Extension } from "@codemirror/state";

export interface PluginOption {
  key: string;
  label: string;
  description: string;
  default: boolean;
}

/** What an active plugin adds to the app. */
export interface PluginParts {
  /** Grammars for fenced code blocks. */
  codeLanguages?: LanguageDescription[];
  editor?: Extension;
}

export type ActivatePlugin = (options: Record<string, boolean>) => PluginParts;

export interface PluginManifest {
  id: string;
  name: string;
  description: string;
  enabledByDefault: boolean;
  options: PluginOption[];
  /** The code is fetched only when the plugin is on. */
  load: () => Promise<{ activate: ActivatePlugin }>;
}
