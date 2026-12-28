import { describe, expect, it } from "vitest";
import { group } from "./sidebar";
import { Tabs } from "./tabs";

describe("Tabs", () => {
  it("replaces the active tab unless a new one is asked for", () => {
    const tabs = new Tabs();
    tabs.visit("a");
    tabs.visit("b");
    expect(tabs.paths).toEqual(["b"]);
    tabs.visit("c", true);
    expect(tabs.paths).toEqual(["b", "c"]);
  });
  it("goes back and forward", () => {
    const tabs = new Tabs();
    tabs.visit("a");
    tabs.visit("b");
    expect(tabs.back()).toBe("a");
    expect(tabs.paths).toEqual(["a"]);
    expect(tabs.forward()).toBe("b");
    expect(tabs.canForward).toBe(false);
  });
  it("shows the neighbour after closing the active tab", () => {
    const tabs = new Tabs();
    for (const path of ["a", "b", "c"]) tabs.visit(path, true);
    tabs.visit("b");
    expect(tabs.close("b")).toBe("c");
    tabs.close("c");
    expect(tabs.close("a")).toBeNull();
  });
});

describe("group", () => {
  it("nests notes under their folders", () => {
    const root = group(["x/y/a.md", "b.md"]);
    expect(root.notes).toEqual(["b.md"]);
    expect(root.folders.get("x")!.folders.get("y")!.notes).toEqual(["x/y/a.md"]);
  });
});
