// Create, rename, move and delete, keeping tabs, the open note and links right.
import { invoke } from "@tauri-apps/api/core";
import { noteName, rewriteLinks } from "../lib/links";
import { baseName, freeName, invalidName, join, movedFiles, parent } from "../lib/names";
import { confirmDialog, toast } from "./ui";

export interface Host {
  entries(): { notes: string[]; folders: string[]; assets: string[] };
  /** Runs after any navigation in progress, with the open note saved. */
  exclusive(task: () => Promise<void>): Promise<void>;
  reload(): Promise<void>;
  moved(moved: Map<string, string>): Promise<void>;
  removed(gone: Set<string>): Promise<void>;
  open(path: string, newTab: boolean): Promise<void>;
  focusTitle(): void;
}

const explain = (error: unknown) => (String(error) === "exists" ? "Ya existe algo con ese nombre" : String(error));

export function fileActions(host: Host) {
  const files = () => [...host.entries().notes, ...host.entries().assets];

  async function create(path: string) {
    await invoke("create_note", { path });
    await host.reload();
    await host.open(path, false);
  }

  async function newNote(folder: string) {
    try {
      await create(freeName(folder, "Sin título", ".md", host.entries().notes));
      host.focusTitle();
    } catch (error) {
      toast(explain(error), "error");
    }
  }

  async function newFolder(folder: string): Promise<string | null> {
    const path = freeName(folder, "Nueva carpeta", "", host.entries().folders);
    try {
      await invoke("create_folder", { path });
      await host.reload();
      return path;
    } catch (error) {
      toast(explain(error), "error");
      return null;
    }
  }

  async function updateLinks(moved: Map<string, string>, before: string[]) {
    // One search per renamed name; with many, simply every note that has a link.
    const needles = moved.size > 5 ? ["[["] : [...moved.keys()].map((path) => noteName(path));
    const candidates = new Set<string>();
    for (const needle of needles)
      for (const path of await invoke<string[]>("notes_containing", { needle })) candidates.add(path);
    const origin = new Map([...moved].map(([from, to]) => [to, from]));
    let links = 0, notes = 0;
    const failed: string[] = [];
    for (const path of candidates) {
      try {
        const base = await invoke<string>("read_note", { path });
        const result = rewriteLinks(base, origin.get(path) ?? path, moved, before);
        if (!result.count) continue;
        await invoke("save_note", { path, text: result.text, base });
        links += result.count;
        notes++;
      } catch {
        failed.push(noteName(path));
      }
    }
    if (links) toast(`${links} ${links === 1 ? "enlace actualizado" : "enlaces actualizados"} en ${notes} ${notes === 1 ? "nota" : "notas"}`);
    if (failed.length) toast(`No se actualizaron los enlaces de: ${failed.join(", ")}`, "error");
  }

  /** Renames or moves a note or folder to the path `to`. */
  function relocate(from: string, to: string) {
    if (from === to) return Promise.resolve();
    return host.exclusive(async () => {
      const before = files();
      const moved = movedFiles(before, from, to);
      try {
        await invoke("rename_entry", { from, to });
      } catch (error) {
        return toast(explain(error), "error");
      }
      await host.reload();
      await updateLinks(moved, before);
      await host.moved(moved);
    });
  }

  function rename(path: string, name: string, isNote: boolean) {
    const clean = name.trim();
    if (clean === (isNote ? noteName(path) : baseName(path))) return Promise.resolve();
    const problem = invalidName(clean);
    if (problem) {
      toast(problem, "error");
      return Promise.resolve();
    }
    return relocate(path, join(parent(path), isNote ? `${clean}.md` : clean));
  }

  async function remove(path: string, isNote: boolean) {
    const inside = [...movedFiles(files(), path, path).keys()];
    const what = isNote ? `la nota «${noteName(path)}»` : `la carpeta «${baseName(path)}» y sus ${inside.length} archivos`;
    if (!(await confirmDialog("Eliminar", `Se enviará ${what} a la papelera de reciclaje.`, "Eliminar"))) return;
    await host.exclusive(async () => {
      try {
        await invoke("delete_entry", { path });
      } catch (error) {
        return toast(explain(error), "error");
      }
      await host.reload();
      await host.removed(new Set(inside));
    });
  }

  return { newNote, newFolder, create, rename, relocate, remove };
}
