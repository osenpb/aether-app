import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open as pickFolder } from "@tauri-apps/plugin-dialog";
import { EditorView } from "@codemirror/view";
import { noteState } from "./editor";
import { noteName, resolveLink } from "./links";
import { Saver, SaveState } from "./saver";
import { noteButton, tree } from "./sidebar";
import "./style.css";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = $("status"), list = $("list"), query = $<HTMLInputElement>("query");
const switcher = $<HTMLDialogElement>("switcher"), nameInput = $<HTMLInputElement>("name");

let notes: string[] = [];
const view = new EditorView({ parent: $("editor") });
const read = (path: string) => invoke<string>("read_note", { path });
const saver = new Saver(
  { save: (path, text, base) => invoke<string>("save_note", { path, text, base }) },
  showState,
);

function showState(state: SaveState, detail?: string) {
  const labels: Record<SaveState, string> = {
    saved: "guardado",
    dirty: "sin guardar",
    conflict: "el archivo cambió fuera de Aether: elige qué conservar",
    error: `no se pudo guardar: ${detail}`,
  };
  status.textContent = `${saver.path} — ${labels[state]}`;
  status.dataset.state = state;
  $("conflict").hidden = state !== "conflict";
}

function show(path: string, text: string) {
  saver.load(path, text);
  view.setState(noteState(text, (t) => saver.edit(t), followLink));
}

let openRun = 0;
async function openNote(path: string) {
  const run = ++openRun;
  if (path === saver.path) return;
  try {
    const text = await read(path);
    // Flush after reading, so nothing typed meanwhile is lost; a newer click wins.
    if ((await saver.flush()) && run === openRun) show(path, text);
  } catch (error) {
    status.textContent = `no se pudo abrir ${path}: ${error}`;
  }
}

function followLink(target: string) {
  const path = resolveLink(target, notes, saver.path ?? "");
  if (path) void openNote(path);
  else status.textContent = `no existe la nota «${target}»`;
}

/** Picks up changes made by other programs while we were away. */
async function refresh() {
  if (!(await openVault())) return;
  const path = saver.path;
  if (!path || saver.dirty || !notes.includes(path)) return;
  const text = await read(path);
  if (saver.path === path && !saver.dirty && text !== saver.base) show(path, text);
}

async function openVault(path?: string): Promise<boolean> {
  try {
    const opened = await invoke<{ root: string; notes: string[] } | null>("open_vault", { path });
    if (!opened) return false;
    const changed = path !== undefined || opened.notes.join("\n") !== notes.join("\n");
    notes = opened.notes;
    $("pick").textContent = opened.root.split(/[\\/]/).at(-1)!;
    if (changed && !query.value) list.replaceChildren(tree(notes, openNote));
    return true;
  } catch (error) {
    status.textContent = String(error);
    return false;
  }
}

$("pick").onclick = async () => {
  const folder = await pickFolder({ directory: true });
  if (typeof folder !== "string" || !(await saver.flush())) return;
  if (await openVault(folder)) closeNote("Elige una nota, o pulsa Ctrl+P");
};

function closeNote(message: string) {
  saver.load("", "");
  view.setState(noteState("", () => {}, followLink));
  $("conflict").hidden = true;
  delete status.dataset.state;
  status.textContent = message;
}

$("reload").onclick = async () => {
  const path = saver.path!;
  try {
    show(path, await read(path));
  } catch {
    closeNote(`${path} ya no existe en el disco`);
  }
};
$("overwrite").onclick = async () => {
  try {
    await saver.overwrite(await read(saver.path!));
  } catch {
    status.textContent = "la nota ya no existe: copia tu texto antes de recargar";
  }
};

let searchRun = 0;
query.oninput = async () => {
  const run = ++searchRun;
  const text = query.value.trim();
  if (!text) return list.replaceChildren(tree(notes, openNote));
  const hits = await invoke<string[]>("search_notes", { query: text });
  if (run === searchRun) list.replaceChildren(...hits.map((p) => noteButton(p, p, openNote)));
};

function showMatches() {
  const words = nameInput.value.toLowerCase().split(/\s+/);
  const found = notes.filter((p) => words.every((w) => p.toLowerCase().includes(w))).slice(0, 30);
  $("matches").replaceChildren(...found.map((p) => noteButton(p, noteName(p), pick)));
}

function pick(path: string) {
  switcher.close();
  void openNote(path);
}

nameInput.oninput = showMatches;
nameInput.onkeydown = (event) => {
  const first = $("matches").querySelector<HTMLButtonElement>("button");
  if (event.key === "Enter" && first) pick(first.dataset.path!);
};

window.addEventListener("keydown", (event) => {
  if (!event.ctrlKey || event.key.toLowerCase() !== "p") return;
  event.preventDefault();
  if (switcher.open) return;
  nameInput.value = "";
  showMatches();
  switcher.showModal();
});

window.addEventListener("focus", () => void refresh());

await getCurrentWindow().onCloseRequested(async (event) => {
  if (!(await saver.flush())) event.preventDefault();
});

if (await openVault()) status.textContent = "Elige una nota, o pulsa Ctrl+P";
