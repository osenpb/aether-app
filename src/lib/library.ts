// The books of the library: each PDF with the note that keeps what is known about it.
import { property, readProperties, setProperty } from "./frontmatter";
import { noteName } from "./links";
import { baseName, parent } from "./names";

export interface Book {
  pdf: string;
  note: string;
  title: string;
  author: string;
  pages: number;
  rating: number;
  /** Path of the cover in the vault, if it has one. */
  cover: string;
}

export const libraryFolder = (folders: string[]) =>
  folders.find((f) => !f.includes("/") && /^(\d+\s*-\s*)?(biblioteca|library)$/i.test(f)) ?? "Biblioteca";

export const isPdf = (path: string) => /\.pdf$/i.test(path);
/** The note sits next to its PDF, with the same name. */
export const noteOf = (pdf: string) => pdf.replace(/\.pdf$/i, ".md");

export function bookOf(pdf: string, text: string): Book {
  const all = readProperties(text);
  const one = (key: string) => property(all, key)[0] ?? "";
  const cover = one("portada");
  return {
    pdf, note: noteOf(pdf),
    title: one("titulo") || noteName(noteOf(pdf)),
    author: one("autor"),
    pages: Number(one("paginas")) || 0,
    rating: Math.min(5, Math.max(0, Math.round(Number(one("valoracion")) || 0))),
    cover: cover && parent(pdf) ? `${parent(pdf)}/${cover}` : cover,
  };
}

export function bookNote(pdf: string, info: { title: string; author: string; pages: number }, cover: string) {
  let text = "## Apuntes\n\n";
  const values: [string, string][] = [
    ["titulo", info.title], ["autor", info.author], ["paginas", String(info.pages)], ["valoracion", "0"],
    ["pdf", `[[${baseName(pdf)}]]`], ["portada", cover],
  ];
  for (const [key, value] of values) text = setProperty(text, key, value.replace(/\s+/g, " ").trim());
  return text;
}

export const rated = (text: string, rating: number) => setProperty(text, "valoracion", String(rating));

export type Order = "titulo" | "autor" | "valoracion";

export function shelf(books: Book[], query: string, order: Order) {
  const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const by = (a: string, b: string) => a.localeCompare(b, "es", { numeric: true });
  return books
    .filter((book) => plain(`${book.title} ${book.author}`).includes(plain(query.trim())))
    .sort((a, b) => (order === "valoracion" ? b.rating - a.rating : order === "autor" ? by(a.author, b.author) : 0) || by(a.title, b.title));
}
