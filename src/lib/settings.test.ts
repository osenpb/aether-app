import { describe, expect, it } from "vitest";
import { defaults, parseSettings } from "./settings";

describe("parseSettings", () => {
  it("gives the defaults without a file", () => {
    expect(parseSettings(null)).toEqual({ settings: defaults(), broken: false });
  });
  it("flags a file that is not JSON so it is not overwritten", () => {
    expect(parseSettings("{ nope").broken).toBe(true);
    expect(parseSettings("[]").broken).toBe(true);
  });
  it("keeps good values and drops bad ones", () => {
    const { settings } = parseSettings(JSON.stringify({
      appearance: { link: "#ff0000", code: "red;}", textSize: 90, textFont: "Comic", lineHeight: "2" },
      plugins: { "code-blocks": { enabled: false, options: { numbers: true, other: 3 } }, x: 4 },
    }));
    expect(settings.appearance).toMatchObject({ link: "#ff0000", code: "#8bd5ca", textSize: 24, textFont: "Outfit", lineHeight: 1.65 });
    expect(settings.plugins).toEqual({ "code-blocks": { enabled: false, options: { numbers: true } } });
  });
});

describe("pins and folders", () => {
  it("keeps what is well formed", () => {
    const { settings } = parseSettings(JSON.stringify({ pinned: ["a.md", 3], folders: { x: { icon: "📚", color: "red" }, y: 2 } }));
    expect(settings.pinned).toEqual(["a.md"]);
    expect(settings.folders).toEqual({ x: { icon: "📚" } });
  });
});

describe("themes and zoom", () => {
  it("keeps known themes and bounds the zoom", () => {
    const read = (appearance: object) => parseSettings(JSON.stringify({ appearance })).settings.appearance;
    expect(read({ theme: "tinta", zoom: 1.3 })).toMatchObject({ theme: "tinta", zoom: 1.3 });
    expect(read({ theme: "otro", zoom: 9 })).toMatchObject({ theme: "aether", zoom: 2 });
  });
});
