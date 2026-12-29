// Lists of note paths: the recently opened and the pinned ones.
export const visit = (list: string[], path: string, max = 12) => [path, ...list.filter((p) => p !== path)].slice(0, max);

export const toggle = (list: string[], path: string) => (list.includes(path) ? list.filter((p) => p !== path) : [...list, path]);

export const follow = (list: string[], moved: Map<string, string>) => list.map((path) => moved.get(path) ?? path);

/** The first line that says something: no properties, headings, fences or markup. */
export function excerpt(text: string, max = 110): string {
  const body = text.replace(/\r/g, "").replace(/^---\n[\s\S]*?\n---\n/, "").replace(/```[\s\S]*?(```|$)/g, "");
  const line = body.split("\n").find((l) => l.trim() && !/^\s*(#|\||!\[|---|\*\*\*)/.test(l)) ?? "";
  const plain = line
    .replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(>\s*(\[!\w+\])?|[-*+]\s+(\[.\]\s+)?|\d+\.\s+)/, "")
    .replace(/[*_`=~]/g, "")
    .trim();
  return plain.length > max ? `${plain.slice(0, max).trimEnd()}…` : plain;
}

/** Unchecked tasks with some text. */
export const openTasks = (text: string) => [...text.matchAll(/^\s*[-*+] \[ \] +(\S.*)$/gm)].map((m) => m[1].trim());
