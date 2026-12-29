// Tidies the spacing of a note. It only touches blank space and bullet signs: never the words,
// the properties or what is inside a code block.

const ITEM = /^\s*(?:[-*+]|\d+[.)])\s/;
const RULE = /^\s*([-*_])(?:\s*\1){2,}$/;

/** Runs of spaces inside a line become one; inline code and table padding are kept. */
function squeeze(line: string) {
  if (line.trimStart().startsWith("|")) return line;
  return line.split(/(`+[^`]*`+)/).map((part, i) => (i % 2 ? part : part.replace(/(?<=\S)[ \t]{2,}(?=\S)/g, " "))).join("");
}

function tidy(line: string) {
  const text = line.trimEnd();
  // Indented text may be a code block: only its tail is safe to cut.
  if (/^(?: {4}|\t)/.test(text) && !ITEM.test(text)) return text;
  if (RULE.test(text)) return text;
  return squeeze(text.replace(/^(\s*)[*+][ \t]+/, "$1- ").replace(/^(\s*(?:-|\d+[.)]))[ \t]+/, "$1 "));
}

export function format(text: string): string {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let at = 0;
  if (lines[0]?.trim() === "---") {
    const end = lines.findIndex((line, i) => i > 0 && line.trim() === "---");
    if (end > 0) out.push(...lines.slice(0, (at = end + 1)));
  }
  let fence = "", blank = false;
  for (const raw of lines.slice(at)) {
    const mark = /^[\s>]*(`{3,}|~{3,})/.exec(raw)?.[1];
    if (fence) {
      out.push(raw);
      if (mark && mark[0] === fence[0] && mark.length >= fence.length && raw.trim().endsWith(mark)) fence = "";
      continue;
    }
    const line = tidy(raw);
    if (!line) {
      blank = true;
      continue;
    }
    const previous = out[out.length - 1];
    // Items of one list sit together; a heading gets room above it.
    if (previous !== undefined && !(ITEM.test(previous) && ITEM.test(line)) && (blank || /^#{1,6}\s/.test(line))) out.push("");
    out.push(line);
    blank = false;
    if (mark) fence = mark;
  }
  // A code block left open keeps its blank lines as they are.
  return `${out.join("\n")}${fence ? "" : "\n"}`;
}

/** Where `position` of `before` falls in `after`, counting what is not blank space. */
export function samePlace(before: string, position: number, after: string) {
  let wanted = before.slice(0, position).replace(/\s/g, "").length;
  let at = 0;
  while (at < after.length && wanted > 0) if (!/\s/.test(after[at++])) wanted--;
  return at;
}
