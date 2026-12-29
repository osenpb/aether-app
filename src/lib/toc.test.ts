import { describe, expect, it } from "vitest";
import { contents, headingLine, indexLists } from "./toc";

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

describe("index lists", () => {
  it("reads both kinds of link and their depth", () => {
    const [list] = indexLists("## Índice\r\n\r\n- [[#A|a]]\r\n\t- [[#B]]\r\n1. [c](#c)\r\n\r\nfin");
    expect([list.first, list.last]).toEqual([3, 5]);
    expect(list.items.map((i) => `${i.depth} ${i.label} ${i.target}`)).toEqual(["0 a #A", "1 B #B", "0 c #c"]);
  });
  it("leaves other lists alone", () => {
    expect(indexLists("## Índice\n- [[#A]]\n- texto")).toEqual([]);
    expect(indexLists("## Cosas\n- [[#A]]")).toEqual([]);
  });
});
