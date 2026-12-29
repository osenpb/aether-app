// The headings of a note, outside properties and code.
export interface Heading { level: number; text: string; line: number }

export function headings(text: string): Heading[] {
  const found: Heading[] = [];
  const lines = text.split("\n");
  let fence = "", front = lines[0]?.trim() === "---";
  lines.forEach((raw, index) => {
    const line = raw.replace(/\r$/, "");
    if (front) {
      if (index && line.trim() === "---") front = false;
      return;
    }
    const mark = /^\s*(```|~~~)/.exec(line)?.[1];
    if (mark) fence = !fence ? mark : mark === fence ? "" : fence;
    const heading = !fence && /^(#{1,6})\s+(.*?)\s*#*$/.exec(line);
    if (!heading) return;
    const plain = heading[2].replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`=]/g, "");
    if (plain) found.push({ level: heading[1].length, text: plain, line: index + 1 });
  });
  return found;
}
