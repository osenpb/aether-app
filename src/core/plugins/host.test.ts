import { describe, expect, it } from "vitest";
import { defaults } from "../../lib/settings";
import type { PluginManifest } from "./api";
import { loadPlugins, optionsOf } from "./host";

const plugin = (id: string, load: PluginManifest["load"]): PluginManifest => ({
  id, name: id, description: "", enabledByDefault: true, load,
  options: [{ key: "n", label: "", description: "", default: true }],
});

describe("loadPlugins", () => {
  it("does not load what is off and survives a broken one", async () => {
    let loaded = 0;
    const settings = defaults();
    settings.plugins.off = { enabled: false, options: {} };
    const errors: string[] = [];
    const parts = await loadPlugins(
      [
        plugin("off", async () => (loaded++, { activate: () => ({}) })),
        plugin("bad", async () => { throw "roto"; }),
        plugin("good", async () => ({ activate: () => ({ editor: [] }) })),
      ],
      settings,
      (message) => errors.push(message),
    );
    expect(loaded).toBe(0);
    expect(errors).toHaveLength(1);
    expect(parts.editor).toHaveLength(1);
  });
  it("fills options with their defaults", () => {
    const settings = defaults();
    settings.plugins.p = { options: { n: false } };
    expect(optionsOf(plugin("p", async () => ({ activate: () => ({}) })), settings)).toEqual({ n: false });
  });
});
