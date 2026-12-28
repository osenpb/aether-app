// Reading and changing one property without disturbing the rest of the note.
import { properties, Property } from "./markdown";

const BLOCK = /^---\r?\n([\s\S]*?)(\r?\n)?^---[ \t]*(?=\r?\n|$)/m;

function find(text: string) {
  const match = BLOCK.exec(text);
  return match && match.index === 0 ? match : null;
}

export function readProperties(text: string): Property[] {
  const match = find(text);
  return match ? properties(match[1].replace(/\r\n/g, "\n")) : [];
}

export const property = (all: Property[], key: string) => all.find((p) => p.key === key)?.values ?? [];

/** Quotes what YAML would otherwise read as something else. */
function scalar(value: string) {
  const plain = !/^[\s\-?:,\[\]{}#&*!|>'"%@`]|: |\s#|\s$|:$/.test(value) && !/^(true|false|null|~)$/i.test(value);
  return plain ? value : JSON.stringify(value);
}

/** A string is a single value, an array a list, a boolean a box; empty or false removes the property. */
export function setProperty(text: string, key: string, value: string | string[] | boolean): string {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const empty = value === false || (value !== true && value.length === 0);
  const written = Array.isArray(value)
    ? [`${key}:`, ...value.map((item) => `  - ${scalar(item)}`)]
    : [`${key}: ${value === true ? "true" : scalar(String(value))}`];
  const match = find(text);
  if (!match) return empty ? text : ["---", ...written, "---", ""].join(eol) + text;

  const lines = match[1] ? match[1].split(/\r?\n/) : [];
  const start = lines.findIndex((line) => line.startsWith(`${key}:`));
  let end = start + 1;
  // The lines that belong to the old value: indented ones and list items.
  while (start >= 0 && end < lines.length && /^(\s+\S|-(\s|$))/.test(lines[end])) end++;
  if (start >= 0) lines.splice(start, end - start, ...(empty ? [] : written));
  else if (!empty) lines.push(...written);
  return ["---", ...lines, "---"].join(eol) + text.slice(match[0].length);
}
