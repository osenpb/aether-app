// The links of a "resources" block: one Markdown list item each, readable without Aether.
//   - [Title](https://example.com) — What it is for

export interface Resource { title: string; url: string; description: string }

/** A line that is not a link is kept as it was written. */
export type Line = Resource | string;

const ITEM = /^\s*[-*]\s+\[([^\]]*)\]\((\S+?)\)(?:\s+[—–-]\s+(.*))?\s*$/;

/** The address to store, or null if it is not a web address. `example.com` gets https. */
export function webUrl(text: string): string | null {
  const value = text.trim();
  if (!value || /\s/.test(value)) return null;
  const full = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(full);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    // A bracket would end the Markdown link early.
    return full.replace(/\(/g, "%28").replace(/\)/g, "%29");
  } catch {
    return null;
  }
}

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export function parseResources(source: string): Line[] {
  return source.split("\n").filter((line) => line.trim()).map((line) => {
    const [, title, url, description = ""] = ITEM.exec(line) ?? [];
    return url && webUrl(url) ? { title, url, description: description.trim() } : line;
  });
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export function writeResources(lines: Line[]): string {
  return lines.map((line) => {
    if (typeof line === "string") return line;
    const title = oneLine(line.title.replace(/[[\]]/g, "")) || hostOf(line.url);
    const description = oneLine(line.description);
    return `- [${title}](${line.url})${description ? ` — ${description}` : ""}`;
  }).join("\n");
}
