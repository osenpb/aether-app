import { describe, expect, it } from "vitest";
import { matchingFolders, matchingNotes } from "./find";

describe("find", () => {
  it("matches names without accents, shallowest folder first", () => {
    expect(matchingFolders(["a/b/Inglés", "Ingles", "Inglés/verbos", "x"], "ingles")).toEqual(["Ingles", "a/b/Inglés"]);
    expect(matchingNotes(["ingles/uno.md", "a/Verbos en inglés.md"], "ingles verbos")).toEqual(["a/Verbos en inglés.md"]);
  });
});
