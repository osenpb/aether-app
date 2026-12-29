import { describe, expect, it } from "vitest";
import { lookup, parseDictionary } from "./dictionary";

const dictionary = parseDictionary([
  "5", "continue a state", "move from one place to another", "stay abreast", "an assembly", "in good condition",
  "continue\tv:0", "go\tv:1", "keep up\tv:2", "meeting\tn:3", "meet\tv:1", "kept up\ta:4", "",
].join("\n"));
const words = (text: string) => [...new Set(lookup(dictionary, text).map((d) => d.word))];

describe("dictionary", () => {
  it("finds a word from its forms", () => {
    expect(words("continues")).toEqual(["continue"]);
    expect(words("Continued")).toEqual(["continue"]);
    expect(words("went")).toEqual(["go"]);
    expect(words("meeting")).toEqual(["meeting", "meet"]);
    expect(lookup(dictionary, "go")[0]).toEqual({ word: "go", kind: "verb", meaning: "move from one place to another" });
  });

  it("finds expressions", () => {
    expect(words("to keep up with")).toEqual(["keep up"]);
    expect(words("kept up")).toEqual(["keep up", "kept up"]);
    expect(words("kept up with")).toEqual(["keep up", "kept up"]);
    expect(words("sharding")).toEqual([]);
  });
});
