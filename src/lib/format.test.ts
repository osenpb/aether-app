import { describe, expect, it } from "vitest";
import { format, samePlace } from "./format";

describe("format", () => {
  it("cuts extra blank space and unifies bullets", () => {
    const messy = "\n\nHola    mundo   \n\n\n\n## Título\n*   uno\n\n\n+ dos\n\n\n";
    expect(format(messy)).toBe("Hola mundo\n\n## Título\n- uno\n- dos\n");
  });
  it("leaves properties, code, tables and rules alone", () => {
    const kept = "---\na:    1\n\n\n---\n\n```\nx    y\n\n\n*  z\n```\n\n| a    | b |\n\n* * *\n\n`a   b`\n";
    expect(format(kept)).toBe(kept);
  });
  it("keeps the cursor by the same word", () => {
    const before = "a\n\n\n\nbc d", after = format(before);
    expect(after.slice(samePlace(before, before.indexOf("c"), after))).toBe("c d\n");
  });
});
