import { noteName } from "./links";

export function noteButton(path: string, label: string, open: (path: string) => void) {
  const button = document.createElement("button");
  button.textContent = label;
  button.title = path;
  button.dataset.path = path;
  button.onclick = () => open(path);
  return button;
}

/** Folder tree; folders start closed. */
export function tree(paths: string[], open: (path: string) => void): DocumentFragment {
  const root = document.createDocumentFragment();
  const folders = new Map<string, Node & ParentNode>([["", root]]);
  for (const path of paths) {
    let key = "";
    for (const part of path.split("/").slice(0, -1)) {
      const next = key ? `${key}/${part}` : part;
      if (!folders.has(next)) {
        const details = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = part;
        details.append(summary);
        folders.get(key)!.append(details);
        folders.set(next, details);
      }
      key = next;
    }
    folders.get(key)!.append(noteButton(path, noteName(path), open));
  }
  return root;
}
