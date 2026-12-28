export interface Folder { folders: Map<string, Folder>; notes: string[] }

/** Groups note paths by folder. */
export function group(paths: string[]): Folder {
  const root: Folder = { folders: new Map(), notes: [] };
  for (const path of paths) {
    let at = root;
    for (const part of path.split("/").slice(0, -1)) {
      let next = at.folders.get(part);
      if (!next) at.folders.set(part, (next = { folders: new Map(), notes: [] }));
      at = next;
    }
    at.notes.push(path);
  }
  return root;
}
