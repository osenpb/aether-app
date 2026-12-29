// Start-up: builds the pieces and connects them. No behaviour of its own.
import { DIARY_TEXT, diaryPath } from "../lib/diary";
import { markRail, renderRail } from "./views/rail";
import { safeName } from "../lib/assets";
import { resolveLink } from "../lib/links";
import { isPicturesFolder, pastedName, picturesFor } from "../lib/pictures";
import { compress } from "./compress";
import { themes } from "../lib/themes";
import type { FolderLook } from "../lib/settings";
import { follow, toggle, visit } from "../lib/recent";
import { movedFiles, freeName, invalidName, join, parent } from "../lib/names";
import { RANGES, type Settings } from "../lib/settings";
import { plugins } from "../plugins";
import { applyAppearance } from "./appearance";
import { backend } from "./backend";
import { byId } from "./dom";
import { ImageCache } from "./editor/assets";
import { fileActions } from "./files";
import type { AppAccess, NewItem, PluginCommand } from "./plugins/api";
import type { Definition } from "../lib/dictionary";
import { loadPlugins } from "./plugins/host";
import { SettingsStore } from "./settings-store";
import { bindShortcuts, ctrlWith, Shortcut } from "./shortcuts";
import { chooseDialog, menu, shortcutsDialog, toast } from "./ui";
import { createBacklinks } from "./views/backlinks";
import { createExplorer } from "./views/explorer";
import { folderLookDialog } from "./views/folder-look";
import { folderLabel } from "./views/tree";
import { createHome } from "./views/home";
import { renderQuickLists } from "./views/quick-lists";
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
    await storeFile(path, bytes, isPicturesFolder(parent(path), settings.current.folders));
  },
  removeFile: (path) => files.remove(path, false),
  async beside(note, panel, closed) {
    await workspace.open(note);
    pane.showPanel(note, panel, closed);
  },
  closeBeside: () => pane.closePanel(),
  current: () => pane.current,
  define: async (word) => (definers.length ? definers[0](word) : null),
  notify: (message) => toast(message),
  selectionActions: () => commands.filter((c) => c.onSelection).map((c) => ({ label: c.onSelection!, run: () => c.run(app) })),
  editNote: (note, change) => pane.editNote(note, change),
  bytes: (path) => backend.readAsset(path),
  image: (path) => images.url(path, ""),
  openUrl: (url) => void backend.openUrl(url).catch((error) => toast(String(error), "error")),
  menu,
  error: (message) => toast(message, "error"),
  choose: chooseDialog,
  openDay: (date) => void openDay(date),
  reviews: () => settings.current.reviews,
  saveReview: (id, review) => settings.update((s) => (s.reviews[id] = review)),
};
let newItems: NewItem[] = [];

function setLook(folder: string, look: FolderLook) {
  settings.update((s) => {
    if (look.icon || look.color || look.images) s.folders[folder] = look;
    else delete s.folders[folder];
  });
}

/** Writes a new file, compressed first if asked; returns where it ended up. */
async function storeFile(path: string, bytes: ArrayBuffer, squeeze: boolean) {
  const folder = parent(path);
  const file = squeeze ? await compress(path.slice(path.lastIndexOf("/") + 1), bytes, settings.current.editor.images) : null;
  if (file && !path.endsWith(file.name)) {
    const dot = file.name.lastIndexOf(".");
    path = freeName(folder, file.name.slice(0, dot), file.name.slice(dot), workspace.entries.assets);
  }
  await backend.addAsset(path, file?.bytes ?? bytes);
  await workspace.load();
  return path;
}

/** A picture pasted or dropped on a note: saved with its context, returns the embed to write. */
async function attach(file: File, note: string) {
  const folder = picturesFor(parent(note), settings.current.folders);
  // The folders are made one by one, and a new one is marked.
  let made = "";
  for (const part of folder.split("/")) {
    made = join(made, part);
    if (!workspace.entries.folders.includes(made)) await app.createFolder(made);
  }
  if (!isPicturesFolder(folder, settings.current.folders)) setLook(folder, { ...settings.current.folders[folder], images: true });
  const clean = safeName(file.name);
  const dot = clean.lastIndexOf(".");
  const extension = dot > 0 ? clean.slice(dot) : `.${file.type.split("/")[1] ?? "png"}`;
  // A capture has no name of its own.
  const name = dot > 0 && clean !== "image.png" ? clean.slice(0, dot) : pastedName(new Date());
  const path = await storeFile(freeName(folder, name, extension, workspace.entries.assets), await file.arrayBuffer(), true);
  const short = path.slice(path.lastIndexOf("/") + 1);
  const unique = workspace.entries.assets.filter((p) => p.endsWith(`/${short}`) || p === short).length === 1;
  return `![[${unique ? short : path}]]`;
}
let commands: PluginCommand[] = [];
let definers: ((word: string) => Promise<Definition[]>)[] = [];
let openers: ((path: string, anchor: string, app: AppAccess) => boolean)[] = [];

/** The recent notes of this vault; they stay out of the vault, being of no use to anyone else. */
const recentKey = () => `recent:${vault}`;
const recent = (): string[] => {
  const stored: string[] = JSON.parse(localStorage.getItem(recentKey()) ?? "[]");
  return stored.filter((path) => workspace.entries.notes.includes(path));
};
function quickLists() {
  renderQuickLists(
    settings.current.pinned.filter((path) => workspace.entries.notes.includes(path)),
    recent(),
    workspace.tabs.active,
    (path, newTab) => void workspace.open(path, newTab),
    togglePin,
  );
}
function togglePin(path: string) {
  settings.update((s) => (s.pinned = toggle(s.pinned, path)));
}
/** Pins and recent notes go on pointing at a note that was renamed or moved. */
function moved(paths: Map<string, string>, from: string, to: string) {
  localStorage.setItem(recentKey(), JSON.stringify(follow(recent(), paths)));
  // A renamed folder keeps its icon and mark, also one that holds no notes.
  for (const [folder, next] of movedFiles(Object.keys(settings.current.folders), from, to)) {
    if (next !== folder) settings.update((s) => {
      s.folders[next] = s.folders[folder];
      delete s.folders[folder];
    });
  }
  if (settings.current.pinned.some((path) => paths.has(path))) settings.update((s) => (s.pinned = follow(s.pinned, paths)));
}

const home = createHome({
  recent,
  read: (path) => backend.read(path),
  open: (path) => void workspace.open(path),
  actions: () => [
    { label: "＋ Nota", run: () => newNote("") },
    { label: "Bitácora de hoy", run: () => void today() },
    ...commands.map((command) => ({ label: command.label, run: () => command.run(app) })),
    ...newItems.map((item) => ({ label: item.label, run: () => item.run("", app) })),
  ],
});

async function drawing(text: string, note: string) {
  const { drawingSvg } = await import("./drawing/render");
  return drawingSvg(text, (name) => images.url(name, note));
}
/** `![[x.excalidraw]]` shows the drawing as a picture. */
function embeddedDrawing(target: string, note: string): Promise<string> | null {
  if (!/\.excalidraw(\.md)?$/i.test(target)) return null;
  const path = resolveLink(target.replace(/\.md$/i, "") + ".md", workspace.entries.notes, note);
  if (!path) return null;
  return backend.read(path).then(async (text) => {
    const svg = await drawing(text, path);
    return URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
  });
}

const pane = new NotePane({
  app,
  drawing,
  attach: (file, note) => attach(file, note).catch((error) => {
    toast(`No se pudo guardar la imagen: ${error}`, "error");
    return null;
  }),
  home: (message) => home(message),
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
  image: (target, note) => embeddedDrawing(target, note) ?? images.url(target, note),
  rename: (path, name) => void files.rename(path, name, true),
});

const workspace = new Workspace(backend, {
  show: (path, text) => pane.show(path, text),
  empty: (message) => pane.empty(message),
  forget: (paths) => pane.forget(paths),
  saveState: (state, detail) => pane.saveState(state, detail),
  tabsChanged() {
    renderTabs(workspace.tabs, (path) => void workspace.open(path), (path) => void workspace.close(path));
    const open = workspace.tabs.active;
    if (open) localStorage.setItem(recentKey(), JSON.stringify(visit(recent(), open)));
    explorer.markActive();
    quickLists();
    markRail();
  },
  entriesChanged() {
    const switched = vault !== workspace.root;
    vault = workspace.root;
    images.update(workspace.entries.assets, switched);
    if (switched) void settings.load();
    byId("vault-name").textContent = vault.split(/[\\/]/).filter(Boolean).at(-1)!;
    if (switched) explorer.reset();
    else explorer.render();
    quickLists();
  },
  error: (message) => toast(message, "error"),
});

const settings = new SettingsStore(backend, applySettings, (message) => toast(message, "error"));

/** The editor is rebuilt only when something it is built from changes, not for colours. */
let builtFrom = "";
let drawnLooks = "{}";
let buildRun = 0;
async function applySettings({ appearance, editor, plugins: chosen }: Settings) {
  applyAppearance(appearance);
  void backend.setZoom(appearance.zoom);
  byId("width").classList.toggle("active", appearance.readableWidth);
  pane.measure();
  quickLists();
  // Redrawn only when a folder changed its look: the tree keeps what is open.
  const looks = JSON.stringify(settings.current.folders);
  if (looks !== drawnLooks) {
    drawnLooks = looks;
    explorer.render();
  }
  const key = JSON.stringify([editor, chosen]);
  if (key === builtFrom) return;
  builtFrom = key;
  const run = ++buildRun;
  const parts = await loadPlugins(plugins, settings.current, (message) => toast(message, "error"));
  if (run !== buildRun) return;
  newItems = parts.newItems;
  commands = parts.commands;
  openers = parts.openers;
  definers = parts.definers;
  // The table of shortcuts is read on every key: those of the plugins are swapped in place.
  shortcuts.splice(fixedShortcuts, Infinity, ...commands.filter((c) => c.keys)
    .map((c) => ({ label: c.label, keys: c.keys!, run: () => c.run(app) })));
  pane.configure({ ...editor, ...parts });
  renderRail([
    { label: "Inicio", keys: "Alt+Inicio", icon: "M4 11l8-7 8 7M6 10v10h12V10", run: () => void workspace.home(), active: () => !workspace.tabs.active },
    { label: "Buscar notas y carpetas", keys: "Ctrl+Shift+F", icon: "M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM16 16l4 4", run: search, active: () => document.body.dataset.view === "search" && !document.body.classList.contains("no-sidebar") },
    { label: "Bitácora de hoy", keys: "Ctrl+Shift+D", icon: "M6 4h13v16H6zM6 4v16M3 8h3M3 12h3M3 16h3M10 9h5M10 13h5", run: () => void today(), active: () => workspace.tabs.active === diaryPath(workspace.entries.folders, new Date()).path },
    ...commands.filter((c) => c.icon).map((c) => ({ label: c.label, keys: c.keys, icon: c.icon!, run: () => c.run(app), active: () => !!workspace.tabs.active && !!c.shows?.(workspace.tabs.active, app) })),
  ]);
  // The start page lists what the plugins can create.
  if (!workspace.tabs.active && workspace.root) pane.empty("Elige una nota");
}

const files = fileActions(workspace, () => pane.focusTitle(), (paths, from, to) => moved(paths, from, to));

/** The folder where "new" creates things: that of the open note. */
const here = () => parent(workspace.tabs.active ?? "");
const newNote = (folder = here()) => void files.newNote(folder);
async function newFolder(folder = here()) {
  const path = await files.newFolder(folder);
  if (path) explorer.renameFolder(path);
}

const explorer = createExplorer({
  showTree: () => layout.showView("files"),
  entries: () => workspace.entries,
  looks: () => settings.current.folders,
  customize: (folder) => folderLookDialog(folderLabel(folder.slice(folder.lastIndexOf("/") + 1)), settings.current.folders[folder] ?? {}, (look) =>
    setLook(folder, look)),
  isPictures: (folder) => !!settings.current.folders[folder]?.images,
  togglePictures(folder) {
    const on = !settings.current.folders[folder]?.images;
    setLook(folder, { ...settings.current.folders[folder], images: on || undefined });
    toast(on ? "Lo que añadas a esta carpeta se comprimirá" : "La carpeta ya no comprime imágenes");
  },
  active: () => workspace.tabs.active,
  search: (query) => backend.search(query),
  read: (path) => backend.read(path),
  galleries: () => backend.containing("```aether-assets"),
  resources: () => backend.containing("```aether-resources"),
  open: (path, newTab) => void workspace.open(path, newTab),
  newNote,
  newFolder: (folder) => void newFolder(folder),
  rename: (path, name, isNote) => void files.rename(path, name, isNote),
  remove: (path, isNote) => void files.remove(path, isNote),
  move: (from, to) => void files.relocate(from, to),
  isPinned: (path) => settings.current.pinned.includes(path),
  togglePin,
  extraItems: (folder) => newItems.map((item) => ({ label: item.label, run: () => item.run(folder, app) })),
});

const layout = createLayout(() => pane.measure());
function formatNote() {
  toast(pane.format() ? "Nota ordenada · Ctrl+Z para deshacer" : "La nota ya está ordenada");
}

const today = () => openDay(new Date());

async function openDay(date: Date) {
  const { folder, path } = diaryPath(workspace.entries.folders, date);
  try {
    if (!workspace.entries.notes.includes(path)) {
      if (!workspace.entries.folders.includes(folder)) await app.createFolder(folder);
      await app.create(path, DIARY_TEXT);
    }
    await workspace.open(path, true);
  } catch (error) {
    toast(String(error), "error");
  }
}

const quickOpen = createQuickOpen(
  () => workspace.entries.notes,
  (path) => void workspace.open(path, true),
  () => workspace.entries.folders,
  (folder) => explorer.reveal(folder),
  () => [
    { label: "Bitácora de hoy", hint: "Ctrl+Shift+D", run: () => void today() },
    { label: "Nueva nota", hint: "Ctrl+N", run: () => newNote() },
    { label: "Nueva carpeta", run: () => void newFolder() },
    { label: "Formatear la nota", hint: "Shift+Alt+F", run: () => formatNote() },
    ...commands.map((command) => ({ label: command.label, hint: command.keys, run: () => command.run(app) })),
    ...newItems.map((item) => ({ label: item.label, run: () => item.run(here(), app) })),
    { label: "Inicio", hint: "Alt+Inicio", run: () => void workspace.home() },
    { label: "Buscar en las notas", hint: "Ctrl+Shift+F", run: search },
    { label: "Ajustes", hint: "Ctrl+,", run: () => openSettings() },
    ...themes.map((theme) => ({
      label: `Tema: ${theme.name}`,
      run: () => settings.update((s) => Object.assign(s.appearance, theme.values, { theme: theme.id })),
    })),
  ],
  recent,
);

/** An unresolved link creates its note, as in Obsidian. */
function followLink(target: string) {
  if (/^(https?:\/\/|www\.)/i.test(target)) return app.openUrl(target.startsWith("www.") ? `https://${target}` : target);
  if (/^[a-z][a-z0-9+.-]+:/i.test(target)) return toast("Aether solo abre direcciones web");
  // A Markdown link to a note may have its spaces written as %20.
  try { target = decodeURIComponent(target); } catch { /* a literal % */ }
  const from = workspace.path ?? "";
  // `note#heading`: the heading is looked for once the note is on screen.
  const anchor = target.split(/\\?\|/)[0].split("#").slice(1).join("#").trim();
  const path = resolveLink(target, [...workspace.entries.notes, ...workspace.entries.assets], from);
  if (path) {
    if (!path.toLowerCase().endsWith(".md")) {
      if (openers.some((open) => open(path, anchor, app))) return;
      return toast("Aether todavía no abre este tipo de archivo");
    }
    void (path === from ? Promise.resolve() : workspace.open(path)).then(() => anchor && pane.goTo(anchor));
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
  { label: "Bitácora de hoy", keys: "Ctrl+Shift+D", run: () => void today() },
  { label: "Formatear la nota", keys: "Shift+Alt+F", run: () => formatNote() },
  { label: "Inicio", keys: "Alt+Home", run: () => void workspace.home() },
  { label: "Atrás", keys: "Alt+←", run: () => void workspace.back() },
  { label: "Adelante", keys: "Alt+→", run: () => void workspace.forward() },
  { label: "Buscar en las notas", keys: "Ctrl+Shift+F", run: search },
  { label: "Mostrar u ocultar el explorador", keys: "Ctrl+\\", run: () => layout.toggleSidebar() },
];
const fixedShortcuts = shortcuts.length;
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
byId("home").onclick = () => void workspace.home();
byId("win-min").onclick = () => void backend.minimize();
byId("win-max").onclick = () => void backend.maximize();
byId("win-close").onclick = () => void backend.closeWindow();
byId("back").onclick = () => void workspace.back();
byId("forward").onclick = () => void workspace.forward();
byId("collapse").onclick = () => explorer.collapse();
byId("reveal").onclick = () => explorer.markActive();
byId("view-files").onclick = () => {
  layout.showView("files");
  explorer.clearSearch();
};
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

// The side bar changes what it shows from several places.
new MutationObserver(markRail).observe(document.body, { attributeFilter: ["class", "data-view"] });
layout.showView("files");
pane.empty((await workspace.load()) ? "Elige una nota" : "Abre una carpeta para empezar");
