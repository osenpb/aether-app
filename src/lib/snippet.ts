// The line of a note where a search matched, cut around the match.
export function snippet(text: string, query: string, width = 80): [before: string, match: string, after: string] | null {
  const wanted = query.toLowerCase();
  for (const line of text.replace(/\r/g, "").split("\n")) {
    const at = line.toLowerCase().indexOf(wanted);
    if (at < 0 || !wanted) continue;
    const start = Math.max(0, at - Math.floor(width / 4));
    const end = Math.min(line.length, at + wanted.length + width);
    return [
      `${start ? "…" : ""}${line.slice(start, at).trimStart()}`,
      line.slice(at, at + wanted.length),
      `${line.slice(at + wanted.length, end)}${end < line.length ? "…" : ""}`,
    ];
  }
  return null;
}
