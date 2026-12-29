import { describe, expect, it } from "vitest";
import { excerpt, openTasks, toggle, visit } from "./recent";

describe("recent notes", () => {
  it("keeps the last one first, once", () => {
    expect(visit(["a", "b"], "b")).toEqual(["b", "a"]);
    expect(visit(["a", "b"], "c", 2)).toEqual(["c", "a"]);
    expect(toggle(toggle(["a"], "b"), "a")).toEqual(["b"]);
  });
  it("takes the first line of prose", () => {
    expect(excerpt("---\na: 1\n---\n# T\n\n```x\ny\n```\n- [ ] Ver [[n|la nota]] **ya**")).toBe("Ver la nota ya");
    expect(excerpt("# solo título")).toBe("");
  });
  it("lists what is left to do", () => {
    expect(openTasks("- [ ] uno\n- [x] dos\n- [ ] \n  * [ ] tres")).toEqual(["uno", "tres"]);
  });
});
