// Small pure parsers used by the widgets.

/** Splits a table row into cells; `\|` is a literal pipe. */
export function cells(row: string): string[] {
  const inner = row.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  return inner.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

export interface Span { kind: "text" | "strong" | "em" | "code" | "link" | "mark"; text: string }

/** Inline formatting of a table cell, without nesting. */
export function spans(source: string): Span[] {
  const pattern = /\*\*(.+?)\*\*|`([^`]+)`|\[\[(?:[^\]|]*\|)?([^\]]*)\]\]|\[([^\]]+)\]\([^)]*\)|\*([^*]+)\*|==([^=]+)==/g;
  const kinds = ["strong", "code", "link", "link", "em", "mark"] as const;
  const out: Span[] = [];
  let last = 0;
  for (const match of source.matchAll(pattern)) {
    if (match.index > last) out.push({ kind: "text", text: source.slice(last, match.index) });
    const group = match.slice(1).findIndex((g) => g !== undefined);
    out.push({ kind: kinds[group], text: match[group + 1] });
    last = match.index + match[0].length;
  }
  if (last < source.length) out.push({ kind: "text", text: source.slice(last) });
  return out;
}

export interface Property { key: string; values: string[]; list: boolean }

const unquote = (value: string) => value.trim().replace(/^(["'])(.*)\1$/, "$2");

/** The flat YAML that note frontmatter uses: scalars and lists. */
export function properties(yaml: string): Property[] {
  const out: Property[] = [];
  for (const line of yaml.split("\n")) {
    const item = /^\s*-\s+(.*)$/.exec(line);
    const entry = /^([^\s:#][^:]*):\s*(.*)$/.exec(line);
    const last = out.at(-1);
    if (item && last) {
      last.values.push(unquote(item[1]));
      last.list = true;
    } else if (entry) {
      const value = entry[2].trim();
      const inline = /^\[(.*)\]$/.exec(value);
      const values = inline ? inline[1].split(",").map(unquote).filter(Boolean) : value ? [unquote(value)] : [];
      out.push({ key: entry[1].trim(), values, list: !!inline });
    }
  }
  return out;
}
