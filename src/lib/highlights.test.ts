import { describe, expect, it } from "vitest";
import { addHighlight, highlightsOf, locate } from "./highlights";

describe("highlights", () => {
  it("keeps pages in order and reads the quotes back", () => {
    let text = "---\na: 1\n---\n## Apuntes\n\n";
    text = addHighlight(text, "l.pdf", 5, "cinco\n  líneas", "mío");
    text = addHighlight(text, "l.pdf", 2, "dos", "");
    text = addHighlight(text, "l.pdf", 5, "otra", "");
    expect(text).toBe("---\na: 1\n---\n## Apuntes\n\n## Página 2\n\n> dos [[l.pdf#page=2|p. 2]]\n\n## Página 5\n\n> cinco líneas [[l.pdf#page=5|p. 5]]\n\nmío\n\n> otra [[l.pdf#page=5|p. 5]]\n");
    expect(highlightsOf(text, "l.pdf").map((h) => `${h.page} ${h.quote}`)).toEqual(["2 dos", "5 cinco líneas", "5 otra"]);
    expect(highlightsOf(text, "x.pdf")).toEqual([]);
  });
  it("finds a quote across pieces of text", () => {
    expect(locate(["Hola mun", "do cruel", "fin"], "mundo  cru")).toEqual([0, 5, 1, 6]);
    expect(locate(["abc"], "zz")).toBeNull();
  });
});
