import { describe, expect, it } from "vitest";
import { resolveLink, rewriteLinks } from "./links";
import { freeName, invalidName, movedFiles } from "./names";

const files = ["a/Vieja.md", "a/Otra.md", "b/Nueva.md", "img/foto.png"];
const rename = new Map([["a/Vieja.md", "a/Nueva.md"]]);

describe("rewriteLinks", () => {
  it("keeps alias, heading and embed marks", () => {
    const out = rewriteLinks("[[Vieja|x]] ![[vieja#Uno]] [[a/Vieja.md]] [[Otra]]", "a/Otra.md", rename, files);
    expect(out.text).toBe("[[Nueva|x]] ![[Nueva#Uno]] [[a/Nueva.md]] [[Otra]]");
    expect(out.count).toBe(3);
  });
  it("handles the escaped bar of tables", () => {
    expect(rewriteLinks("| [[Vieja\\|x]] |", "a/Otra.md", rename, files).text).toBe("| [[Nueva\\|x]] |");
    expect(resolveLink("Vieja\\|x", files, "")).toBe("a/Vieja.md");
  });
  it("leaves code alone", () => {
    const doc = "```\n[[Vieja]]\n```\n`[[Vieja]]`\n  ~~~\n[[Vieja]]\n  ~~~";
    expect(rewriteLinks(doc, "a/Otra.md", rename, files)).toEqual({ text: doc, count: 0 });
  });
  it("writes the whole path when the name alone would point elsewhere", () => {
    // From b/, "Nueva" is b/Nueva.md, so the moved note needs its folder.
    expect(rewriteLinks("[[Vieja]]", "b/Nueva.md", rename, files).text).toBe("[[a/Nueva]]");
  });
  it("does not touch a bare link to a note that only changed folder", () => {
    const move = new Map([["a/Vieja.md", "b/Vieja.md"]]);
    expect(rewriteLinks("[[Vieja]]", "a/Otra.md", move, files).count).toBe(0);
  });
});

describe("names", () => {
  it("rejects what Windows or wikilinks cannot hold", () => {
    for (const bad of ["", "  ", "a/b", "a|b", "[x]", ".oculta", "punto.", "CON"]) expect(invalidName(bad), bad).toBeTruthy();
    expect(invalidName("Sección 1.2 (nueva)")).toBeNull();
  });
  it("finds a free name ignoring case", () => {
    expect(freeName("a", "vieja", ".md", files)).toBe("a/vieja 1.md");
  });
  it("lists everything a folder rename moves", () => {
    expect([...movedFiles(files, "a", "z").values()]).toEqual(["z/Vieja.md", "z/Otra.md"]);
  });
});
