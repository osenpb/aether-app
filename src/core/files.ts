// Create, rename, move and delete, keeping tabs, the open note and links right.
import { noteName, rewriteLinks } from "../lib/links";
import { baseName, freeName, invalidName, join, movedFiles, parent } from "../lib/names";
import { backend } from "./backend";
import { confirmDialog, toast } from "./ui";
import type { Workspace } from "./workspace";

const explain = (error: unknown) => (String(error) === "exists" ? "Ya existe algo con ese nombre" : String(error));

export function fileActions(workspace: Workspace, focusTitle: () => void, followed: (moved: Map<string, string>, from: string, to: string) => void = () => {}) {
  const files = () => [...workspace.entries.notes, ...workspace.entries.assets];

  async function create(path: string) {
    await backend.createNote(path);
    await workspace.load();
    await workspace.open(path);
  }

  async function newNote(folder: string) {
    try {
      await create(freeName(folder, "Sin título", ".md", workspace.entries.notes));
      focusTitle();
    } catch (error) {
      toast(explain(error), "error");
    }
  }

  async function newFolder(folder: string): Promise<string | null> {
    const path = freeName(folder, "Nueva carpeta", "", workspace.entries.folders);
    try {
      await backend.createFolder(path);
      await workspace.load();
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
      for (const path of await backend.containing(needle)) candidates.add(path);
    const origin = new Map([...moved].map(([from, to]) => [to, from]));
    let links = 0, notes = 0;
    const failed: string[] = [];
    for (const path of candidates) {
      try {
        const base = await backend.read(path);
        const result = rewriteLinks(base, origin.get(path) ?? path, moved, before);
        if (!result.count) continue;
        await backend.save(path, result.text, base);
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
    return workspace.exclusive(async () => {
      const before = files();
      const moved = movedFiles(before, from, to);
      try {
        await backend.rename(from, to);
      } catch (error) {
        return toast(explain(error), "error");
      }
      await workspace.load();
      await updateLinks(moved, before);
      followed(moved, from, to);
      await workspace.moved(moved);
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
    await workspace.exclusive(async () => {
      try {
        await backend.remove(path);
      } catch (error) {
        return toast(explain(error), "error");
      }
      await workspace.load();
      await workspace.removed(new Set(inside));
    });
  }

  return { newNote, newFolder, create, rename, relocate, remove };
}
