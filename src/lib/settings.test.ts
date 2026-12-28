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
    expect(settings.appearance).toMatchObject({ link: "#ff0000", code: "#6cc7c9", textSize: 24, textFont: "Outfit", lineHeight: 1.55 });
    expect(settings.plugins).toEqual({ "code-blocks": { enabled: false, options: { numbers: true } } });
  });
});
