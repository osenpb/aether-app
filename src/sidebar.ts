import { noteName } from "./links";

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

const byName = new Intl.Collator("es", { numeric: true, sensitivity: "base" }).compare;

export function noteButton(path: string, label: string, open: (path: string) => void) {
  const button = document.createElement("button");
  button.textContent = label;
  button.title = path;
  button.dataset.path = path;
  button.onclick = () => open(path);
  return button;
}

/** Folder tree: folders first, then notes, both in natural order. Folders start closed. */
export function tree(paths: string[], open: (path: string) => void, opened = new Set<string>()): DocumentFragment {
  const build = (folder: Folder, prefix: string, parent: Node & ParentNode) => {
    for (const [name, child] of [...folder.folders].sort((a, b) => byName(a[0], b[0]))) {
      const key = prefix + name;
      const details = document.createElement("details");
      details.dataset.folder = key;
      details.open = opened.has(key);
      const summary = document.createElement("summary");
      summary.textContent = name;
      const children = document.createElement("div");
      children.className = "children";
      details.append(summary, children);
      parent.append(details);
      build(child, `${key}/`, children);
    }
    for (const path of [...folder.notes].sort((a, b) => byName(noteName(a), noteName(b))))
      parent.append(noteButton(path, noteName(path), open));
  };
  const root = document.createDocumentFragment();
  build(group(paths), "", root);
  return root;
}
