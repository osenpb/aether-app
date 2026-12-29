// A table of contents as the Obsidian plugin writes it: a plain list of [[#heading]] links.
import { Heading, headings } from "./outline";

/** Characters that would break the link. */
const linkable = (text: string) => text.replace(/[#|^\[\]]/g, " ").replace(/\s+/g, " ").trim();
const isIndex = (heading: Heading) => /^(índice|indice|index|tabla de contenidos?|contenido)$/i.test(heading.text);

/** The list of the headings from level 2 down, or null if there are none. */
export function contents(text: string): string | null {
  const found = headings(text).filter((h) => h.level >= 2 && !isIndex(h));
  if (!found.length) return null;
  const top = Math.min(...found.map((h) => h.level));
  const seen = (name: string) => found.filter((h) => h.text === name).length;
  return found.map((heading, i) => {
    const name = linkable(heading.text);
    // A repeated title is told apart by the one above it.
    const above = seen(heading.text) > 1 ? found.slice(0, i).reverse().find((h) => h.level < heading.level) : undefined;
    const target = above ? `${linkable(above.text)}#${name}` : name;
    return `${"\t".repeat(heading.level - top)}- [[#${target}|${name}]]`;
  }).join("\n");
}

const plain = (text: string) => linkable(text.replace(/[*_`=]/g, "")).toLowerCase();
/** The anchor of a Markdown link: `¿Qué es?` is `qué-es`. */
const slug = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");

/** The line of the heading a link asks for, or null. */
export function headingLine(text: string, anchor: string): number | null {
  const all = headings(text);
  let from = 0, found: Heading | undefined;
  for (const part of anchor.split("#")) {
    const rest = all.slice(from);
    found = rest.find((h) => plain(h.text) === plain(part)) ?? rest.find((h) => slug(h.text) === part.toLowerCase())
      ?? rest.find((h) => part && slug(h.text).startsWith(`${part.toLowerCase()}-`));
    if (!found) return null;
    from = all.indexOf(found) + 1;
  }
  return found?.line ?? null;
}
