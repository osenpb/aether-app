// Start-up: builds the pieces and connects them. No behaviour of its own.
import { resolveLink } from "../lib/links";
import { invalidName, join, parent } from "../lib/names";
import { RANGES, type Settings } from "../lib/settings";
import { plugins } from "../plugins";
import { applyAppearance } from "./appearance";
import { backend } from "./backend";
import { byId } from "./dom";
import { ImageCache } from "./editor/assets";
import { fileActions } from "./files";
import type { AppAccess, NewItem } from "./plugins/api";
import { loadPlugins } from "./plugins/host";
import { SettingsStore } from "./settings-store";
import { bindShortcuts, ctrlWith, Shortcut } from "./shortcuts";
import { chooseDialog, menu, shortcutsDialog, toast } from "./ui";
import { createBacklinks } from "./views/backlinks";
import { createExplorer } from "./views/explorer";
import { createLayout } from "./views/layout";
import { NotePane } from "./views/note-pane";
import { createQuickOpen } from "./views/quick-open";
import { createSettingsWindow } from "./views/settings-window";
import { renderTabs } from "./views/tabs-bar";
import { Workspace } from "./workspace";
import "./styles/index.css";

const images = new ImageCache();
let vault = "";

/** What plugins can do, built on the same commands the app uses. */
const app: AppAccess = {
  notes: () => workspace.entries.notes,
  read: (path) => backend.read(path),
  write: async (path, text, base) => void (await backend.save(path, text, base)),
  async create(path, text) {
    await backend.createNote(path);
    if (text) await backend.save(path, text, "");
    await workspace.load();
  },
  async createFolder(path) {
    await backend.createFolder(path);
    await workspace.load();
  },
  open: (path) => void workspace.open(path),
  folders: () => workspace.entries.folders,
  assets: () => workspace.entries.assets,
  async addFile(path, bytes) {
    await backend.addAsset(path, bytes);
    await workspace.load();
  },
  removeFile: (path) => files.remove(path, false),
  image: (path) => images.url(path, ""),
  openUrl: (url) => void backend.openUrl(url).catch((error) => toast(String(error), "error")),
  menu,
  error: (message) => toast(message, "error"),
  choose: chooseDialog,
};
let newItems: NewItem[] = [];

const pane = new NotePane({
  app,
  backlinks: createBacklinks({
    containing: (needle) => backend.containing(needle),
    read: (path) => backend.read(path),
    files: () => [...workspace.entries.notes, ...workspace.entries.assets],
    open: (path) => void workspace.open(path),
  }),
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
    if (switched) void settings.load();
    byId("vault-name").textContent = vault.split(/[\\/]/).filter(Boolean).at(-1)!;
    if (switched) explorer.reset();
    else explorer.render();
  },
  error: (message) => toast(message, "error"),
});

const settings = new SettingsStore(backend, applySettings, (message) => toast(message, "error"));

/** The editor is rebuilt only when something it is built from changes, not for colours. */
let builtFrom = "";
let buildRun = 0;
async function applySettings({ appearance, editor, plugins: chosen }: Settings) {
  applyAppearance(appearance);
  void backend.setZoom(appearance.zoom);
  byId("width").classList.toggle("active", appearance.readableWidth);
  pane.measure();
  const key = JSON.stringify([editor, chosen]);
  if (key === builtFrom) return;
  builtFrom = key;
  const run = ++buildRun;
  const parts = await loadPlugins(plugins, settings.current, (message) => toast(message, "error"));
  if (run !== buildRun) return;
  newItems = parts.newItems;
  pane.configure({ ...editor, ...parts });
}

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
  galleries: () => backend.containing("```aether-assets"),
  open: (path, newTab) => void workspace.open(path, newTab),
  newNote,
  newFolder: (folder) => void newFolder(folder),
  rename: (path, name, isNote) => void files.rename(path, name, isNote),
  remove: (path, isNote) => void files.remove(path, isNote),
  move: (from, to) => void files.relocate(from, to),
  extraItems: (folder) => newItems.map((item) => ({ label: item.label, run: () => item.run(folder, app) })),
});

const layout = createLayout(() => pane.measure());
const quickOpen = createQuickOpen(() => workspace.entries.notes, (path) => void workspace.open(path, true));

/** An unresolved link creates its note, as in Obsidian. */
function followLink(target: string) {
  if (/^(https?:\/\/|www\.)/i.test(target)) return app.openUrl(target.startsWith("www.") ? `https://${target}` : target);
  if (/^[a-z][a-z0-9+.-]+:/i.test(target)) return toast("Aether solo abre direcciones web");
  // A Markdown link to a note may have its spaces written as %20.
  try { target = decodeURIComponent(target); } catch { /* a literal % */ }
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

const openSettings = createSettingsWindow({ store: settings, plugins, shortcuts: () => shortcutList() });

/** One step in or out; 0 goes back to normal. */
function zoom(step: -1 | 0 | 1) {
  const [min, max, size] = RANGES.zoom;
  settings.update((s) => {
    const next = step ? s.appearance.zoom + step * size : 1;
    s.appearance.zoom = Math.round(Math.min(max, Math.max(min, next)) * 10) / 10;
  });
}

const shortcuts: Shortcut[] = [
  { label: "Acercar", keys: "Ctrl +", match: ctrlWith("+", "="), run: () => zoom(1) },
  { label: "Alejar", keys: "Ctrl −", match: ctrlWith("-", "_"), run: () => zoom(-1) },
  { label: "Tamaño normal", keys: "Ctrl 0", match: ctrlWith("0"), run: () => zoom(0) },
  { label: "Ajustes", keys: "Ctrl+,", run: () => openSettings() },
  { label: "Abrir nota", keys: "Ctrl+P", run: () => quickOpen() },
  { label: "Abrir nota", keys: "Ctrl+K", run: () => quickOpen() },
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
const shortcutList = (): [string, string][] =>
  [...shortcuts.map((s): [string, string] => [s.label, s.keys]), ["Buscar en la nota", "Ctrl+F"]];

byId("pick").onclick = async () => {
  const folder = await backend.pickFolder();
  if (!folder) return;
  await settings.flush(); // what is pending belongs to the vault being left
  await workspace.switchVault(folder);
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
byId("help").onclick = () => shortcutsDialog(shortcutList());
byId("settings").onclick = openSettings;
byId("width").onclick = () => settings.update((s) => (s.appearance.readableWidth = !s.appearance.readableWidth));

// The browser's own menu (reload, inspect...) only makes sense where there is text to edit.
window.addEventListener("contextmenu", (event) => {
  if (!(event.target as HTMLElement).closest("input, .cm-content")) event.preventDefault();
});
window.addEventListener("focus", () => { if (!explorer.renaming()) void workspace.refresh(); });
await backend.onClose(async () => {
  await settings.flush();
  return workspace.flush();
});

layout.showView("files");
pane.empty((await workspace.load()) ? "Elige una nota" : "Abre una carpeta para empezar");
