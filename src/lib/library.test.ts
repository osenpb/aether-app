import { describe, expect, it } from "vitest";
import { bookNote, bookOf, libraryFolder, rated, shelf } from "./library";

describe("library", () => {
  const text = bookNote("Biblioteca/a b.pdf", { title: "Hábitos: atómicos", author: "James  Clear", pages: 320 }, "portadas/a b.webp");

  it("writes a note and reads it back", () => {
    expect(bookOf("Biblioteca/a b.pdf", text)).toEqual({
      pdf: "Biblioteca/a b.pdf", note: "Biblioteca/a b.md", title: "Hábitos: atómicos", author: "James Clear",
      pages: 320, rating: 0, cover: "Biblioteca/portadas/a b.webp",
    });
    expect(bookOf("Biblioteca/a b.pdf", rated(text, 4)).rating).toBe(4);
    expect(bookOf("x/sin nota.pdf", "").title).toBe("sin nota");
  });
  it("finds its folder, filters and sorts", () => {
    expect(libraryFolder(["Books", "03 - Biblioteca"])).toBe("03 - Biblioteca");
    expect(libraryFolder(["Books"])).toBe("Biblioteca");
    const books = [bookOf("b.pdf", ""), bookOf("a.pdf", ""), bookOf("Biblioteca/a b.pdf", rated(text, 5))];
    expect(shelf(books, "", "titulo").map((b) => b.pdf)).toEqual(["a.pdf", "b.pdf", "Biblioteca/a b.pdf"]);
    expect(shelf(books, "", "valoracion")[0].rating).toBe(5);
    expect(shelf(books, "habitos clear", "titulo")).toEqual([]);
    expect(shelf(books, "atomicos", "titulo").length).toBe(1);
  });
});
