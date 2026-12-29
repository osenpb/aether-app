import { describe, expect, it } from "vitest";
import { describeFile, descriptionOf, safeName } from "./assets";
import { parseResources, writeResources } from "./resources";

describe("assets", () => {
  it("keeps a description per file next to the links", () => {
    const lines = parseResources("- [A](https://a.dev)\n- [[x.png]] — antes");
    describeFile(lines, "x.png", "después");
    describeFile(lines, "y.pdf", "manual");
    expect(descriptionOf(lines, "x.png")).toBe("después");
    expect(writeResources(lines)).toBe("- [A](https://a.dev)\n- [[x.png]] — después\n- [[y.pdf]] — manual");
    describeFile(lines, "x.png", "  ");
    expect(writeResources(lines)).toBe("- [A](https://a.dev)\n- [[y.pdf]] — manual");
  });
  it("cleans names", () => {
    expect(safeName("a/b[1]#.png")).toBe("a-b-1-.png");
    expect(safeName(".oculto")).toBe("oculto");
  });
});
