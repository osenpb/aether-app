// Folders marked as holding only pictures: what goes into them is compressed.
import type { FolderLook } from "./settings";
import { join, parent } from "./names";

export type Quality = "equilibrada" | "sin pérdida" | "original";
export const QUALITIES: Quality[] = ["equilibrada", "sin pérdida", "original"];

type Looks = Record<string, FolderLook>;

/** The mark reaches the folders inside. */
export function isPicturesFolder(folder: string, looks: Looks): boolean {
  for (let at = folder; at; at = parent(at)) if (looks[at]?.images) return true;
  return false;
}

/**
 * Where a picture pasted into a note goes: the marked folder of its context, which is the folder of
 * the note or one above, holding the mark itself, a child or `assets/x`. Otherwise `assets/imgs`
 * next to the note.
 */
export function picturesFor(noteFolder: string, looks: Looks): string {
  const marked = Object.keys(looks).filter((folder) => looks[folder].images).sort((a, b) => a.length - b.length);
  for (let at = noteFolder; at; at = parent(at)) {
    const found = marked.find((folder) => folder === at || parent(folder) === at || parent(folder) === join(at, "assets"));
    if (found) return found;
  }
  return marked.includes("assets/imgs") && !noteFolder ? "assets/imgs" : join(noteFolder, "assets/imgs");
}

/** `Pasted image 20261229153000`, as Obsidian names them. */
export const pastedName = (now: Date) => `Pasted image ${now.toLocaleString("sv").replace(/\D/g, "")}`;
