import type { ActivatePlugin } from "../../core/plugins/api";
import { Dictionary, lookup, parseDictionary } from "../../lib/dictionary";

/** Read the first time a word is looked up, and kept. */
let loading: Promise<Dictionary> | null = null;

async function load() {
  const response = await fetch("/dict/en.txt");
  if (!response.ok) throw new Error("No se pudo leer el diccionario");
  return parseDictionary(await response.text());
}

export const activate: ActivatePlugin = () => ({
  async define(word) {
    loading ??= load().catch((error) => { loading = null; throw error; });
    return lookup(await loading, word);
  },
});
