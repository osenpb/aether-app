export interface Folder { folders: Map<string, Folder>; notes: string[] }

/** Groups note paths by folder. */
export function group(paths: string[], folders: string[] = []): Folder {
  const root: Folder = { folders: new Map(), notes: [] };
  const reach = (parts: string[]) => {
    let at = root;
    for (const part of parts) {
      let next = at.folders.get(part);
      if (!next) at.folders.set(part, (next = { folders: new Map(), notes: [] }));
      at = next;
    }
    return at;
  };
  for (const folder of folders) reach(folder.split("/"));
  for (const path of paths) reach(path.split("/").slice(0, -1)).notes.push(path);
  return root;
}
