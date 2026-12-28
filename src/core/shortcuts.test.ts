import { describe, expect, it } from "vitest";
import { matches } from "./shortcuts";

const press = (key: string, mods: Partial<Record<"ctrlKey" | "altKey" | "shiftKey", boolean>> = {}) =>
  ({ key, ctrlKey: false, altKey: false, shiftKey: false, ...mods });

describe("matches", () => {
  it("needs exactly the modifiers written", () => {
    expect(matches("Ctrl+P", press("p", { ctrlKey: true }))).toBe(true);
    expect(matches("Ctrl+P", press("p"))).toBe(false);
    expect(matches("Ctrl+F", press("F", { ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(matches("Alt+←", press("ArrowLeft", { altKey: true }))).toBe(true);
  });
});
