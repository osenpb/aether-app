import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open as pickFolder } from "@tauri-apps/plugin-dialog";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { noteState } from "./editor";
import { noteName, resolveLink } from "../lib/links";
import { Saver, SaveState } from "../lib/saver";
import { noteButton, tree } from "./sidebar";
import { Tabs } from "../lib/tabs";
import logo from "../../assets/logo.svg";
import "./style.css";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = $("status"), list = $("list"), query = $<HTMLInputElement>("query");
const switcher = $<HTMLDialogElement>("switcher"), nameInput = $<HTMLInputElement>("name");

let notes: string[] = [];
let view: EditorView | null = null;
const tabs = new Tabs();
/** Editor state of each visited note, to come back to the same cursor and undo history. */
const states = new Map<string, EditorState>();
const read = (path: string) => invoke<string>("read_note", { path });
const saver = new Saver(
  { save: (path, text, base) => invoke<string>("save_note", { path, text, base }) },
  showState,
);

function showState(state: SaveState, detail?: string) {
  const labels: Record<SaveState, string> = {
    saved: "guardado", dirty: "sin guardar", conflict: "en conflicto", error: "sin guardar",
  };
  $("dot").textContent = saver.path ? labels[state] : "";
  $("dot").dataset.state = saver.path ? state : "";
  status.textContent = state === "error" ? `No se pudo guardar: ${detail}` : "";
  status.dataset.state = state;
  $("conflict").hidden = state !== "conflict";
}

function count(state: EditorState) {
  const text = state.doc.toString();
  $("words").textContent = `${text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0} palabras`;
  $("chars").textContent = `${text.length} caracteres`;
}

const stateFor = (path: string, text: string) =>
  noteState(noteName(path), text, (state, edited) => {
    states.set(path, state);
    count(state);
    // Every edit counts, also one that goes back to what is on disk: an older text may be pending.
    if (edited && saver.path === path) saver.edit(state.doc.toString());
  }, followLink);

function show(path: string, text: string) {
  saver.load(path, text);
  const kept = states.get(path);
  const state = kept && kept.doc.toString() === text.replace(/\r\n/g, "\n") ? kept : stateFor(path, text);
  states.set(path, state);
  if (!view) {
    $("editor").replaceChildren();
    view = new EditorView({ parent: $("editor"), state });
  } else view.setState(state);
  count(state);
  render();
}

function showEmpty(message: string) {
  saver.load("", "");
  view?.destroy();
  view = null;
  const box = document.createElement("div");
  box.className = "empty";
  box.innerHTML = `<img src="${logo}" alt="" width="132" height="132"><h1>Aether</h1><p></p><p><kbd>Ctrl</kbd> + <kbd>P</kbd> para abrir una nota</p>`;
  box.querySelector("p")!.textContent = message;
  $("editor").replaceChildren(box);
  $("words").textContent = $("chars").textContent = "";
  showState("saved");
  render();
}

function render() {
  $("tabs").replaceChildren(...tabs.paths.map((path) => {
    const tab = document.createElement("div");
    tab.className = path === tabs.active ? "tab active" : "tab";
    tab.title = path;
    const label = document.createElement("span");
    label.textContent = noteName(path);
    const close = document.createElement("button");
    close.textContent = "×";
    close.title = "Cerrar (Ctrl+W)";
    close.onclick = (event) => { event.stopPropagation(); void closeTab(path); };
    tab.append(label, close);
    tab.onclick = () => void openNote(path);
    tab.onauxclick = (event) => { if (event.button === 1) void closeTab(path); };
    return tab;
  }));
  const parts = tabs.active?.replace(/\.md$/i, "").split("/") ?? [];
  $("path").replaceChildren(...parts.flatMap((part, i) => {
    const node = document.createElement(i === parts.length - 1 ? "b" : "span");
    node.textContent = part;
    const slash = document.createElement("i");
    slash.textContent = "/";
    return i ? [slash, node] : [node];
  }));
  $<HTMLButtonElement>("back").disabled = !tabs.canBack;
  $<HTMLButtonElement>("forward").disabled = !tabs.canForward;
  markActive();
}

/** Highlights the open note in the tree and opens the folders that hold it. */
function markActive() {
  for (const button of list.querySelectorAll<HTMLElement>("button")) {
    const active = button.dataset.path === tabs.active;
    button.classList.toggle("active", active);
    if (!active) continue;
    for (let node = button.parentElement; node && node !== list; node = node.parentElement)
      if (node instanceof HTMLDetailsElement) node.open = true;
    button.scrollIntoView({ block: "nearest" });
  }
}

/** Runs one navigation at a time, and never leaves a note with unsaved changes. */
let queue = Promise.resolve();
function navigate(move: () => string | null, gone = "Elige una nota") {
  queue = queue.then(async () => {
    if (!(await saver.flush())) return;
    const path = move();
    if (!path) return showEmpty(gone);
    if (path === saver.path) return render();
    try {
      show(path, await read(path));
    } catch (error) {
      tabs.close(path);
      showEmpty(`No se pudo abrir ${path}: ${error}`);
    }
  });
  return queue;
}

const openNote = (path: string, newTab = false) => navigate(() => (tabs.visit(path, newTab), path));
const closeTab = (path: string) => navigate(() => (states.delete(path), tabs.close(path)));
const back = () => navigate(() => tabs.back() ?? tabs.active);
const forward = () => navigate(() => tabs.forward() ?? tabs.active);

function followLink(target: string) {
  const path = resolveLink(target, notes, saver.path ?? "");
  if (path) void openNote(path);
  else status.textContent = `No existe la nota «${target}»`;
}

function renderTree() {
  if (query.value.trim()) return;
  const opened = new Set([...list.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.dataset.folder!));
  list.replaceChildren(tree(notes, (path) => void openNote(path), opened));
  markActive();
}

async function openVault(path?: string): Promise<boolean> {
  try {
    const opened = await invoke<{ root: string; notes: string[] } | null>("open_vault", { path });
    if (!opened) return false;
    const changed = path !== undefined || opened.notes.join("\n") !== notes.join("\n");
    notes = opened.notes;
    $("pick").textContent = opened.root.split(/[\\/]/).filter(Boolean).at(-1)!;
    if (changed) renderTree();
    return true;
  } catch (error) {
    status.textContent = String(error);
    return false;
  }
}

/** Picks up changes made by other programs while we were away. */
async function refresh() {
  if (!(await openVault())) return;
  const path = saver.path;
  if (!path || saver.dirty || !notes.includes(path)) return;
  const text = await read(path);
  if (saver.path === path && !saver.dirty && text !== saver.base) show(path, text);
}

$("pick").onclick = async () => {
  const folder = await pickFolder({ directory: true });
  if (typeof folder !== "string" || !(await saver.flush())) return;
  query.value = "";
  list.replaceChildren();
  if (!(await openVault(folder))) return renderTree();
  tabs.clear();
  states.clear();
  showEmpty("Elige una nota");
};

$("reload").onclick = async () => {
  const path = saver.path!;
  states.delete(path);
  try {
    show(path, await read(path));
  } catch {
    tabs.close(path);
    showEmpty(`${path} ya no existe en el disco`);
  }
};
$("overwrite").onclick = async () => {
  try {
    await saver.overwrite(await read(saver.path!));
  } catch {
    status.textContent = "La nota ya no existe: copia tu texto antes de recargar";
  }
};

let searchRun = 0;
query.oninput = async () => {
  const run = ++searchRun;
  const text = query.value.trim();
  if (!text) return renderTree();
  const hits = await invoke<string[]>("search_notes", { query: text });
  if (run !== searchRun) return;
  const none = document.createElement("div");
  none.className = "hint";
  none.textContent = "Sin resultados";
  list.replaceChildren(...(hits.length ? hits.map((p) => noteButton(p, noteName(p), (path) => void openNote(path))) : [none]));
  markActive();
};
query.onkeydown = (event) => {
  if (event.key !== "Escape") return;
  query.value = "";
  renderTree();
};

let selected = 0;
function showMatches() {
  const words = nameInput.value.toLowerCase().split(/\s+/);
  const found = notes.filter((p) => words.every((w) => p.toLowerCase().includes(w))).slice(0, 30);
  $("matches").replaceChildren(...found.map((path) => {
    const button = noteButton(path, noteName(path), pick);
    const where = document.createElement("small");
    where.textContent = path.slice(0, path.lastIndexOf("/") + 1);
    button.append(where);
    return button;
  }));
  select(0);
}
function select(index: number) {
  const items = [...$("matches").querySelectorAll("button")];
  selected = items.length ? (index + items.length) % items.length : 0;
  items.forEach((item, i) => item.classList.toggle("active", i === selected));
  items[selected]?.scrollIntoView({ block: "nearest" });
}
function pick(path: string) {
  switcher.close();
  void openNote(path, true);
}
function quickOpen() {
  if (switcher.open) return;
  nameInput.value = "";
  showMatches();
  switcher.showModal();
}
nameInput.oninput = showMatches;
nameInput.onkeydown = (event) => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    select(selected + (event.key === "ArrowDown" ? 1 : -1));
  }
  const item = $("matches").querySelectorAll<HTMLButtonElement>("button")[selected];
  if (event.key === "Enter" && item) pick(item.dataset.path!);
};

const flag = (key: string, on?: boolean) => {
  if (on !== undefined) localStorage.setItem(key, on ? "1" : "");
  return !!localStorage.getItem(key);
};
function layout() {
  document.body.classList.toggle("no-sidebar", flag("noSidebar"));
  document.documentElement.style.setProperty("--note-width", flag("narrow") ? "780px" : "none");
  $("width").classList.toggle("active", flag("narrow"));
  view?.requestMeasure();
}
const toggle = (key: string) => (flag(key, !flag(key)), layout());

$("quick").onclick = quickOpen;
$("toggle").onclick = () => toggle("noSidebar");
$("width").onclick = () => toggle("narrow");
$("back").onclick = () => void back();
$("forward").onclick = () => void forward();
$("collapse").onclick = () => list.querySelectorAll("details").forEach((d) => (d.open = false));

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (event.altKey && key === "arrowleft") void back();
  else if (event.altKey && key === "arrowright") void forward();
  else if (!event.ctrlKey) return;
  else if (key === "p") quickOpen();
  else if (key === "w" && tabs.active) void closeTab(tabs.active);
  else if (key === "\\") toggle("noSidebar");
  else if (key === "f" && event.shiftKey) { flag("noSidebar", false); layout(); query.focus(); }
  else return;
  event.preventDefault();
}, true);

window.addEventListener("focus", () => void refresh());
await getCurrentWindow().onCloseRequested(async (event) => {
  if (!(await saver.flush())) event.preventDefault();
});

layout();
showEmpty((await openVault()) ? "Elige una nota" : "Abre una carpeta para empezar");
