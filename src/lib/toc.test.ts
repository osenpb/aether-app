import { describe, expect, it } from "vitest";
import { contents, headingLine } from "./toc";

const note = "# T\n## Índice\n## ¿Qué es [x]?\n### Uso\n## Otro\n### Uso";

describe("table of contents", () => {
  it("lists from level 2, tells repeated titles apart", () => {
    expect(contents(note)).toBe("- [[#¿Qué es x ?|¿Qué es x ?]]\n\t- [[#¿Qué es x ?#Uso|Uso]]\n- [[#Otro|Otro]]\n\t- [[#Otro#Uso|Uso]]");
    expect(contents("# solo")).toBeNull();
  });
  it("finds the heading of a wikilink or a Markdown anchor", () => {
    expect(headingLine(note, "Otro#Uso")).toBe(6);
    expect(headingLine(note, "¿Qué es x ?")).toBe(3);
    expect(headingLine(note, "qué-es")).toBe(3);
    expect(headingLine(note, "nada")).toBeNull();
  });
});
