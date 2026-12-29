// Reads the drawings the Excalidraw plugin of Obsidian keeps inside Markdown notes.
import LZString from "lz-string";

export const isDrawing = (text: string) => /^---\r?\n(?:(?!---)[^\n]*\n)*?excalidraw-plugin:/.test(text);

export interface Drawing {
  elements: unknown[];
  appState: Record<string, unknown>;
  /** Pictures placed on the drawing: id of the file and the name in the vault. */
  embedded: Map<string, string>;
}

export function parseDrawing(text: string): Drawing {
  const body = text.replace(/\r/g, "");
  const found = /\n```(compressed-json|json)\n([\s\S]*?)\n```/.exec(body);
  if (!found) throw new Error("La nota no tiene datos de dibujo");
  const json = found[1] === "json" ? found[2] : LZString.decompressFromBase64(found[2].replace(/\s/g, ""));
  if (!json) throw new Error("No se pudieron descomprimir los datos");
  const data = JSON.parse(json);
  const embedded = new Map([...body.matchAll(/^([0-9a-f]{20,}): \[\[([^\]|]+)/gm)].map((m) => [m[1], m[2]]));
  return { elements: data.elements ?? [], appState: data.appState ?? {}, embedded };
}
