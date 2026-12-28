import { describe, expect, it } from "vitest";
import { SettingsStore } from "./settings-store";

function setup(file: string | null) {
  const writes: string[] = [];
  const errors: string[] = [];
  const store = new SettingsStore(
    { readSettings: async () => file, writeSettings: async (text) => void writes.push(text) },
    () => {},
    (message) => errors.push(message),
    10_000,
  );
  return { store, writes, errors };
}

describe("SettingsStore", () => {
  it("writes only after a change", async () => {
    const { store, writes } = setup(null);
    await store.load();
    await store.flush();
    expect(writes).toEqual([]);
    store.update((s) => (s.appearance.link = "#000000"));
    await store.flush();
    expect(JSON.parse(writes[0]).appearance.link).toBe("#000000");
  });
  it("never writes over a file it could not read", async () => {
    const { store, writes, errors } = setup("{ broken");
    await store.load();
    store.update((s) => (s.editor.spellcheck = true));
    await store.flush();
    expect(writes).toEqual([]);
    expect(errors).toHaveLength(1);
  });
});
