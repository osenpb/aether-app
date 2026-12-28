import { describe, expect, it } from "vitest";
import { Workspace, WorkspaceView } from "./workspace";

function setup(disk: Record<string, string>) {
  const log: string[] = [];
  const view: WorkspaceView = {
    show: (path, text) => log.push(`show ${path} ${text}`),
    empty: () => log.push("empty"),
    forget: () => {},
    saveState: () => {},
    tabsChanged: () => {},
    entriesChanged: () => log.push("entries"),
    error: (message) => log.push(`error ${message}`),
  };
  const workspace = new Workspace(
    {
      openVault: async () => ({ root: "v", notes: Object.keys(disk), folders: [], assets: [] }),
      read: async (path) => {
        if (!(path in disk)) throw "no existe";
        return disk[path];
      },
      save: async (path, text, base) => {
        if (disk[path] !== base) throw "conflict";
        return (disk[path] = text);
      },
    },
    view,
  );
  return { workspace, log, disk };
}

describe("Workspace", () => {
  it("saves the note before leaving it", async () => {
    const { workspace, disk } = setup({ "a.md": "A", "b.md": "B" });
    await workspace.open("a.md");
    workspace.edit("a.md", "A2");
    await workspace.open("b.md");
    expect(disk["a.md"]).toBe("A2");
    expect(workspace.path).toBe("b.md");
  });
  it("stays on a note that cannot be saved", async () => {
    const { workspace, disk, log } = setup({ "a.md": "A", "b.md": "B" });
    await workspace.open("a.md");
    disk["a.md"] = "outside";
    workspace.edit("a.md", "mine");
    await workspace.open("b.md");
    expect(workspace.path).toBe("a.md");
    expect(disk["a.md"]).toBe("outside");
    expect(log.at(-1)).toContain("error");
  });
  it("follows a rename and drops deleted notes", async () => {
    const { workspace, disk } = setup({ "a.md": "A" });
    await workspace.open("a.md");
    disk["z.md"] = "A";
    delete disk["a.md"];
    await workspace.moved(new Map([["a.md", "z.md"]]));
    expect(workspace.path).toBe("z.md");
    await workspace.removed(new Set(["z.md"]));
    expect(workspace.path).toBeNull();
    expect(workspace.tabs.paths).toEqual([]);
  });
  it("redraws only when the vault changed", async () => {
    const { workspace, log } = setup({ "a.md": "A" });
    await workspace.load();
    await workspace.load();
    expect(log).toEqual(["entries"]);
  });
});
