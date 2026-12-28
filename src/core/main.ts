// Start-up: builds the pieces and connects them. No behaviour of its own.
import { resolveLink } from "../lib/links";
import { invalidName, join, parent } from "../lib/names";
import { backend } from "./backend";
import { byId } from "./dom";
import { ImageCache } from "./editor/assets";
import { fileActions } from "./files";
import { bindShortcuts, Shortcut } from "./shortcuts";
import { shortcutsDialog, toast } from "./ui";
import { createExplorer } from "./views/explorer";
import { createLayout } from "./views/layout";
import { NotePane } from "./views/note-pane";
import { createQuickOpen } from "./views/quick-open";
import { renderTabs } from "./views/tabs-bar";
import { Workspace } from "./workspace";
import "./styles/index.css";

const images = new ImageCache();
let vault = "";

const pane = new NotePane({
  edit: (path, text) => workspace.edit(path, text),
  openLink: (target) => followLink(target),
  openTag: (tag) => {
    layout.showView("search");
    explorer.searchFor(tag);
  },
  image: (target, note) => images.url(target, note),
  rename: (path, name) => void files.rename(path, name, true),
});

const workspace = new Workspace(backend, {
  show: (path, text) => pane.show(path, text),
  empty: (message) => pane.empty(message),
  forget: (paths) => pane.forget(paths),
  saveState: (state, detail) => pane.saveState(state, detail),
  tabsChanged() {
    renderTabs(workspace.tabs, (path) => void workspace.open(path), (path) => void workspace.close(path));
    explorer.markActive();
  },
  entriesChanged() {
    const switched = vault !== workspace.root;
    vault = workspace.root;
    images.update(workspace.entries.assets, switched);
    byId("vault-name").textContent = vault.split(/[\\/]/).filter(Boolean).at(-1)!;
    if (switched) explorer.reset();
    else explorer.render();
  },
  error: (message) => toast(message, "error"),
});

const files = fileActions(workspace, () => pane.focusTitle());

/** The folder where "new" creates things: that of the open note. */
const here = () => parent(workspace.tabs.active ?? "");
const newNote = (folder = here()) => void files.newNote(folder);
async function newFolder(folder = here()) {
  const path = await files.newFolder(folder);
  if (path) explorer.renameFolder(path);
}

const explorer = createExplorer({
  entries: () => workspace.entries,
  active: () => workspace.tabs.active,
  search: (query) => backend.search(query),
  open: (path, newTab) => void workspace.open(path, newTab),
  newNote,
  newFolder: (folder) => void newFolder(folder),
  rename: (path, name, isNote) => void files.rename(path, name, isNote),
  remove: (path, isNote) => void files.remove(path, isNote),
  move: (from, to) => void files.relocate(from, to),
});

const layout = createLayout(() => pane.measure());
const quickOpen = createQuickOpen(() => workspace.entries.notes, (path) => void workspace.open(path, true));

/** An unresolved link creates its note, as in Obsidian. */
function followLink(target: string) {
  const from = workspace.path ?? "";
  const path = resolveLink(target, [...workspace.entries.notes, ...workspace.entries.assets], from);
  if (path) {
    if (path.toLowerCase().endsWith(".md")) void workspace.open(path);
    else toast("Aether todavía no abre este tipo de archivo");
    return;
  }
  const name = target.split(/\\?\|/)[0].split("#")[0].trim().replace(/\.md$/i, "");
  const problem = name.split("/").map(invalidName).find(Boolean);
  if (problem) return toast(problem, "error");
  const wanted = `${name.includes("/") ? name : join(parent(from), name)}.md`;
  void files.create(wanted).catch((error) => toast(String(error), "error"));
}

function search() {
  layout.showView("search");
  explorer.focusSearch();
}

const shortcuts: Shortcut[] = [
  { label: "Abrir nota", keys: "Ctrl+P", run: () => quickOpen() },
  { label: "Nueva nota", keys: "Ctrl+N", run: () => newNote() },
  { label: "Cerrar pestaña", keys: "Ctrl+W", run: () => { const path = workspace.tabs.active; if (path) void workspace.close(path); } },
  {
    label: "Renombrar la nota", keys: "F2",
    run: (event) => {
      // In the tree, F2 renames the entry under the cursor instead.
      if (explorer.contains(event.target as Node) || !workspace.tabs.active) return false;
      pane.focusTitle();
    },
  },
  { label: "Atrás", keys: "Alt+←", run: () => void workspace.back() },
  { label: "Adelante", keys: "Alt+→", run: () => void workspace.forward() },
  { label: "Buscar en las notas", keys: "Ctrl+Shift+F", run: search },
  { label: "Mostrar u ocultar el explorador", keys: "Ctrl+\\", run: () => layout.toggleSidebar() },
];
bindShortcuts(shortcuts);

byId("pick").onclick = async () => {
  const folder = await backend.pickFolder();
  if (folder) await workspace.switchVault(folder);
};
byId("reload").onclick = () => void workspace.reload();
byId("overwrite").onclick = () => void workspace.overwrite();
byId("quick").onclick = quickOpen;
byId("new-note").onclick = () => newNote();
byId("new-folder").onclick = () => void newFolder();
byId("back").onclick = () => void workspace.back();
byId("forward").onclick = () => void workspace.forward();
byId("collapse").onclick = () => explorer.collapse();
byId("reveal").onclick = () => explorer.markActive();
byId("view-files").onclick = () => {
  layout.showView("files");
  explorer.clearSearch();
};
byId("view-search").onclick = search;
byId("help").onclick = () =>
  shortcutsDialog([...shortcuts.map((s): [string, string] => [s.label, s.keys]), ["Buscar en la nota", "Ctrl+F"]]);
for (const button of document.querySelectorAll<HTMLElement>(".soon"))
  button.onclick = () => toast(`${button.dataset.soon ?? "Ajustes"}: todavía no está disponible`);

// The browser's own menu (reload, inspect...) only makes sense where there is text to edit.
window.addEventListener("contextmenu", (event) => {
  if (!(event.target as HTMLElement).closest("input, .cm-content")) event.preventDefault();
});
window.addEventListener("focus", () => { if (!explorer.renaming()) void workspace.refresh(); });
await backend.onClose(() => workspace.flush());

layout.showView("files");
pane.empty((await workspace.load()) ? "Elige una nota" : "Abre una carpeta para empezar");
