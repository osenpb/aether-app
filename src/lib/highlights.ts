// Highlights live in the note of the book: a quote with a link to its page, and the comment below.
export interface Highlight { page: number; quote: string }

const link = (pdf: string, page: number) => `[[${pdf}#page=${page}|p. ${page}]]`;

/** Adds one under `## Página N`, keeping the sections in page order. */
export function addHighlight(text: string, pdf: string, page: number, quote: string, comment: string): string {
  const entry = [`> ${quote.replace(/\s+/g, " ").trim()} ${link(pdf, page)}`, ...(comment.trim() ? ["", comment.trim()] : [])];
  const lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
  const pages = lines.flatMap((line, at) => {
    const found = /^##\s+Página\s+(\d+)\s*$/.exec(line);
    return found ? [{ at, page: Number(found[1]) }] : [];
  });
  const own = pages.find((p) => p.page === page);
  let at = lines.length;
  if (own) {
    const next = lines.findIndex((line, i) => i > own.at && /^#{1,2}\s/.test(line));
    if (next >= 0) at = next;
  } else at = pages.find((p) => p.page > page)?.at ?? lines.length;
  while (at > 0 && !lines[at - 1].trim()) at--;
  const block = own ? ["", ...entry] : ["", `## Página ${page}`, "", ...entry];
  const rest = lines.slice(at).join("\n").replace(/^\n+/, "");
  return `${[...lines.slice(0, at), ...block].join("\n")}\n${rest ? `\n${rest}\n` : ""}`;
}

/** The quotes of a note that point into `pdf`. */
export function highlightsOf(text: string, pdf: string): Highlight[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const found = /^>\s*(.*?)\s*\[\[([^\]|#]+)#page=(\d+)[^\]]*\]\]\s*$/.exec(line);
    return found && found[2].endsWith(pdf) ? [{ page: Number(found[3]), quote: found[1] }] : [];
  });
}

/**
 * Where a quote sits in the pieces of text of a page, ignoring blank space, which a selection and
 * the page do not share: [first piece, offset, last piece, offset past the end].
 */
export function locate(pieces: string[], quote: string): [number, number, number, number] | null {
  const places: [number, number][] = [];
  let page = "";
  pieces.forEach((piece, i) => {
    for (let at = 0; at < piece.length; at++) {
      if (/\s/.test(piece[at])) continue;
      page += piece[at];
      places.push([i, at]);
    }
  });
  const wanted = quote.replace(/\s+/g, "");
  const start = wanted ? page.indexOf(wanted) : -1;
  if (start < 0) return null;
  const [first, from] = places[start], [last, to] = places[start + wanted.length - 1];
  return [first, from, last, to + 1];
}
