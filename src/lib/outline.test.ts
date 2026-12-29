import { describe, expect, it } from "vitest";
import { headings } from "./outline";

describe("outline", () => {
  it("lists headings and skips properties and code", () => {
    const text = "---\n# no\n---\n# **Uno**\n```sh\n# no\n```\n## [[a|Dos]] ##\n#etiqueta";
    expect(headings(text)).toEqual([{ level: 1, text: "Uno", line: 4 }, { level: 2, text: "Dos", line: 8 }]);
  });
});
