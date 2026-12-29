// What an assets folder remembers about its files: one Markdown list item each.
//   - [[diagram.png]] — What it shows
import type { Line } from "./resources";

const ITEM = /^\s*[-*]\s+\[\[([^\]|]+)\]\](?:\s+[—–-]\s+(.*))?\s*$/;

export const fileOf = (line: Line) => (typeof line === "string" ? (ITEM.exec(line)?.[1] ?? null) : null);

export const descriptionOf = (lines: Line[], name: string) => {
  const line = lines.find((l) => fileOf(l) === name);
  return typeof line === "string" ? (ITEM.exec(line)?.[2]?.trim() ?? "") : "";
};

/** Sets or clears the description of a file, in place. */
export function describeFile(lines: Line[], name: string, description: string) {
  const at = lines.findIndex((l) => fileOf(l) === name);
  const text = description.replace(/\s+/g, " ").trim();
  if (!text) {
    if (at >= 0) lines.splice(at, 1);
    return;
  }
  const line = `- [[${name}]] — ${text}`;
  if (at < 0) lines.push(line);
  else lines[at] = line;
}

/** A name that works on disk and inside a [[link]]. */
export const safeName = (name: string) => name.replace(/[\\/:*?"<>|#^[\]]+/g, "-").replace(/^\.+/, "").trim() || "archivo";
