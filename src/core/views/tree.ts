import { group, Folder } from "../../lib/group";
import { noteName } from "../../lib/links";
import { baseName, join, parent } from "../../lib/names";
import type { MenuItem } from "../plugins/api";
import { menu } from "../ui";

const byName = new Intl.Collator("es", { numeric: true, sensitivity: "base" }).compare;

export function noteButton(path: string, label: string, open: (path: string, newTab: boolean) => void) {
  const button = document.createElement("button");
  button.textContent = label;
  button.title = path;
  button.dataset.path = path;
  button.draggable = true;
  button.onclick = (event) => open(path, event.ctrlKey);
  button.onauxclick = (event) => { if (event.button === 1) open(path, true); };
  return button;
}

// Muted on purpose: enough to tell folders apart without competing with the names.
export const TONES = ["#7f9ac4", "#8fa98a", "#bba57a", "#b58990", "#7ea6b5", "#9f91bd", "#b99278", "#8b8cc0", "#7faca3"];

/** "01 - Backend" is shown as "Backend": the number is only there to order it. */
export const folderLabel = (name: string) => name.replace(/^\d{1,3}\s*[-.]\s+/, "") || name;

export type Looks = Record<string, { icon?: string; color?: string; images?: boolean }>;

function folderSummary(name: string, tone?: string, icon?: string) {
  const summary = document.createElement("summary");
  summary.draggable = true;
  summary.title = name;
  const label = document.createElement("span");
  label.textContent = folderLabel(name);
  if (tone) {
    const chip = document.createElement("i");
    // A folder drawing, unless the user chose an emoji or letter for it.
    chip.className = icon ? "chip" : "chip folder";
    chip.textContent = icon ?? "";
    chip.style.setProperty("--tone", tone);
    summary.append(chip);
  }
  summary.append(label);
  return summary;
}

/** Folder tree: folders first, then notes, both in natural order. Folders start closed. */
export function tree(
  notes: string[],
  folders: string[],
  open: (path: string, newTab: boolean) => void,
  opened = new Set<string>(),
  looks: Looks = {},
): DocumentFragment {
  const build = (folder: Folder, prefix: string, into: Node & ParentNode) => {
    for (const [index, [name, child]] of [...folder.folders].sort((a, b) => byName(a[0], b[0])).entries()) {
      const key = prefix + name;
      const details = document.createElement("details");
      details.dataset.folder = key;
      details.open = opened.has(key);
      // Top folders always carry a mark; deeper ones only when the user gave them one.
      const look = looks[key];
      if (look?.images) details.classList.add("pictures");
      const tone = look?.color ?? (!prefix || look?.color || look?.icon ? TONES[index % TONES.length] : undefined);
      const summary = folderSummary(name, tone, look?.icon);
      const children = document.createElement("div");
      children.className = "children";
      details.append(summary, children);
      into.append(details);
      build(child, `${key}/`, children);
    }
    for (const path of [...folder.notes].sort((a, b) => byName(noteName(a), noteName(b))))
      into.append(noteButton(path, folderLabel(noteName(path)), open));
  };
  const root = document.createDocumentFragment();
  build(group(notes, folders), "", root);
  return root;
}

export interface Entry { path: string; isNote: boolean; node: HTMLElement }

function entryAt(target: EventTarget | null): Entry | null {
  const node = (target as HTMLElement).closest<HTMLElement>("button[data-path], summary");
  if (!node) return null;
  if (node.dataset.path) return { path: node.dataset.path, isNote: true, node };
  return { path: node.parentElement!.dataset.folder!, isNote: false, node };
}

/** Turns the label of a tree entry into a text box. */
export function editName(entry: Entry, rename: (name: string) => void) {
  const input = document.createElement("input");
  input.className = "rename";
  input.spellcheck = false;
  input.value = entry.isNote ? noteName(entry.path) : baseName(entry.path);
  entry.node.after(input);
  entry.node.hidden = true;
  let done = false;
  const finish = (accept: boolean) => {
    if (done) return;
    done = true;
    const value = input.value;
    input.remove();
    entry.node.hidden = false;
    if (accept) rename(value);
  };
  input.onkeydown = (event) => {
    event.stopPropagation();
    if (event.key === "Enter") finish(true);
    if (event.key === "Escape") finish(false);
  };
  // A click inside the box must not open or close the folder around it.
  input.onclick = (event) => event.preventDefault();
  input.onblur = () => finish(true);
  input.focus();
  input.select();
}

export interface TreeActions {
  open(path: string, newTab: boolean): void;
  newNote(folder: string): void;
  newFolder(folder: string): void;
  startRename(entry: Entry): void;
  isPinned(path: string): boolean;
  togglePin(path: string): void;
  customize(folder: string): void;
  isPictures(folder: string): boolean;
  togglePictures(folder: string): void;
  remove(path: string, isNote: boolean): void;
  move(from: string, to: string): void;
  /** Entries added by plugins to the create section. */
  extraItems(folder: string): MenuItem[];
}

/** Context menu, keyboard and drag and drop for the whole tree. */
export function bindTree(list: HTMLElement, actions: TreeActions) {
  list.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    const entry = entryAt(event.target);
    const folder = !entry ? "" : entry.isNote ? parent(entry.path) : entry.path;
    const create = [
      { label: "Nueva nota", hint: "Ctrl+N", run: () => actions.newNote(folder) },
      { label: "Nueva carpeta", run: () => actions.newFolder(folder) },
      ...actions.extraItems(folder),
    ];
    if (!entry) return menu(event.clientX, event.clientY, create);
    menu(event.clientX, event.clientY, [
      ...(entry.isNote ? [{ label: "Abrir en pestaña nueva", hint: "Ctrl+clic", run: () => actions.open(entry.path, true) }] : []),
      ...(entry.isNote ? [{ label: actions.isPinned(entry.path) ? "Quitar de fijadas" : "Fijar arriba", run: () => actions.togglePin(entry.path) }] : []),
      ...create,
      ...(entry.isNote ? [] : [
        { label: "Icono y color…", run: () => actions.customize(entry.path) },
        { label: actions.isPictures(entry.path) ? "Quitar marca de imágenes" : "Marcar como carpeta de imágenes", run: () => actions.togglePictures(entry.path) },
      ]),
      null,
      { label: "Renombrar", hint: "F2", run: () => actions.startRename(entry) },
      { label: "Eliminar", hint: "Supr", danger: true, run: () => actions.remove(entry.path, entry.isNote) },
    ]);
  });

  list.addEventListener("keydown", (event) => {
    const entry = entryAt(event.target);
    if (!entry) return;
    if (event.key === "F2") actions.startRename(entry);
    else if (event.key === "Delete") actions.remove(entry.path, entry.isNote);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });

  let dragged: Entry | null = null;
  const destination = (event: DragEvent) => {
    const entry = entryAt(event.target);
    const folder = !entry ? "" : entry.isNote ? parent(entry.path) : entry.path;
    if (!dragged || parent(dragged.path) === folder) return null;
    if (!dragged.isNote && `${folder}/`.startsWith(`${dragged.path}/`)) return null;
    return folder;
  };
  const clear = () => {
    list.classList.remove("drop");
    list.querySelectorAll(".drop").forEach((node) => node.classList.remove("drop"));
  };
  list.addEventListener("dragstart", (event) => {
    dragged = entryAt(event.target);
    event.dataTransfer!.effectAllowed = "move";
    event.dataTransfer!.setData("text/plain", dragged?.path ?? "");
  });
  list.addEventListener("dragover", (event) => {
    clear();
    const folder = destination(event);
    if (folder === null) return;
    event.preventDefault();
    const target = folder ? list.querySelector(`details[data-folder="${CSS.escape(folder)}"]`) : list;
    target?.classList.add("drop");
  });
  list.addEventListener("dragleave", (event) => { if (!list.contains(event.relatedTarget as Node)) clear(); });
  list.addEventListener("dragend", () => { dragged = null; clear(); });
  list.addEventListener("drop", (event) => {
    event.preventDefault();
    const folder = destination(event);
    if (folder !== null && dragged) actions.move(dragged.path, join(folder, baseName(dragged.path)));
    clear();
  });
}
