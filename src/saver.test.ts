import { describe, expect, it } from "vitest";
import { Saver, SaveState } from "./saver";

function setup(save: (text: string, base: string) => Promise<string>) {
  const states: SaveState[] = [];
  const saver = new Saver({ save: (_, text, base) => save(text, base) }, (s) => states.push(s), 10_000);
  saver.load("a.md", "base");
  return { saver, states };
}

describe("Saver", () => {
  it("writes nothing when the note was not edited", async () => {
    let writes = 0;
    const { saver } = setup(async (t) => (writes++, t));
    expect(await saver.flush()).toBe(true);
    expect(writes).toBe(0);
  });

  it("also saves what was typed while a write was running", async () => {
    const writes: [string, string][] = [];
    const { saver } = setup(async (text, base) => {
      writes.push([text, base]);
      if (writes.length === 1) saver.edit("two");
      return text;
    });
    saver.edit("one");
    expect(await saver.flush()).toBe(true);
    expect(writes).toEqual([["one", "base"], ["two", "one"]]);
  });

  it("stops at a conflict until the user decides", async () => {
    let disk = "outside";
    const { saver, states } = setup(async (text, base) => {
      if (base !== disk) throw "conflict";
      return (disk = text);
    });
    saver.edit("mine");
    expect(await saver.flush()).toBe(false);
    saver.edit("mine, more");
    expect(await saver.flush()).toBe(false);
    expect(disk).toBe("outside");
    expect(states.at(-1)).toBe("conflict");
    expect(await saver.overwrite("outside")).toBe(true);
    expect(disk).toBe("mine, more");
  });
});
