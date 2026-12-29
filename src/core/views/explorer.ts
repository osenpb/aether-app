// The sidebar: file tree or search results.
import { matchingFolders, matchingNotes } from "../../lib/find";
import { noteName } from "../../lib/links";
import { snippet } from "../../lib/snippet";
import type { Entries } from "../backend";
import { byId, el } from "../dom";
import { bindTree, editName, Entry, folderLabel, Looks, noteButton, tree, TreeActions } from "./tree";

export interface ExplorerHost extends Omit<TreeActions, "startRename"> {
  entries(): Entries;
  looks(): Looks;
  active(): string | null;
  search(query: string): Promise<string[]>;
  read(path: string): Promise<string>;
  /** Notes that hold the gallery of their folder. */
  galleries(): Promise<string[]>;
  /** Notes that hold a list of resources. */
  resources(): Promise<string[]>;
  rename(path: string, name: string, isNote: boolean): void;
  /** Puts the file tree back in the sidebar. */
  showTree(): void;
}

export function createExplorer(host: ExplorerHost) {
  const list = byId("list"), query = byId<HTMLInputElement>("query");
  let searchRun = 0;

  /** Highlights the open note and opens the folders that hold it. */
  function markActive() {
    const current = host.active();
    for (const button of list.querySelectorAll<HTMLElement>("button")) {
      const active = button.dataset.path === current;
      button.classList.toggle("active", active);
      if (!active) continue;
      for (let node = button.parentElement; node && node !== list; node = node.parentElement)
        if (node instanceof HTMLDetailsElement) node.open = true;
      button.scrollIntoView({ block: "nearest" });
    }
  }

  function render() {
    if (query.value.trim()) return;
    const opened = new Set([...list.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.dataset.folder!));
    const { notes, folders } = host.entries();
    list.replaceChildren(tree(notes, folders, (path, newTab) => host.open(path, newTab), opened, host.looks()));
    markActive();
    void markGalleries();
    void markResources();
  }

  async function markGalleries() {
    for (const note of await host.galleries()) {
      const folder = note.slice(0, Math.max(note.lastIndexOf("/"), 0));
      list.querySelector(`details[data-folder="${CSS.escape(folder)}"]`)?.classList.add("gallery");
    }
  }

  async function markResources() {
    for (const note of await host.resources())
      list.querySelector(`button[data-path="${CSS.escape(note)}"]`)?.classList.add("resources");
  }

  async function search() {
    const run = ++searchRun;
    const text = query.value.trim();
    if (!text) return render();
    const { notes, folders } = host.entries();
    // Names first: what is called like that matters more than what mentions it.
    const inside = await host.search(text);
    if (run !== searchRun) return;
    const named = matchingNotes(notes, text);
    const hits = [...named, ...inside.filter((path) => !named.includes(path))];
    // Context for the first ones; reading hundreds of notes would slow typing down.
    const texts = await Promise.all(hits.slice(0, 40).map((path) => host.read(path).catch(() => "")));
    if (run !== searchRun) return;
    const buttons = hits.map((path, i) => {
      const button = noteButton(path, noteName(path), (p, newTab) => host.open(p, newTab));
      button.classList.add("hit");
      const folder = path.split("/").slice(0, -1).map(folderLabel).join(" / ");
      const found = snippet(texts[i] ?? "", text);
      if (found) {
        const line = el("span", "", found[0]);
        line.append(el("mark", "", found[1]), found[2]);
        button.append(line);
      }
      if (folder) button.append(el("small", "", folder));
      return button;
    });
    const places = matchingFolders(folders, text).slice(0, 12).map((path) => {
      const button = el("button", "hit place", folderLabel(path.slice(path.lastIndexOf("/") + 1)));
      const above = path.split("/").slice(0, -1).map(folderLabel).join(" / ");
      button.append(el("small", "", above ? `Carpeta en ${above}` : "Carpeta"));
      button.onclick = () => reveal(path);
      return button;
    });
    const found = [...places, ...buttons];
    list.replaceChildren(...(found.length ? found : [el("div", "hint", "Sin resultados")]));
    list.scrollTop = 0;
    markActive();
  }

  function clearSearch() {
    searchRun++;
    query.value = "";
    render();
  }

  /** Leaves the search and opens the tree at a folder. */
  function reveal(path: string) {
    searchRun++;
    query.value = "";
    host.showTree();
    render();
    const node = list.querySelector<HTMLDetailsElement>(`details[data-folder="${CSS.escape(path)}"]`);
    if (!node) return;
    for (let up: HTMLElement | null = node; up && up !== list; up = up.parentElement)
      if (up instanceof HTMLDetailsElement) up.open = true;
    node.querySelector("summary")!.focus();
    node.scrollIntoView({ block: "start" });
  }

  const startRename = (entry: Entry) => editName(entry, (name) => host.rename(entry.path, name, entry.isNote));

  query.oninput = () => void search();
  query.onkeydown = (event) => { if (event.key === "Escape") clearSearch(); };
  bindTree(list, { ...host, startRename });

  return {
    render,
    markActive,
    reveal,
    clearSearch,
    /** Forgets the tree of the previous vault, so no folder stays open by name. */
    reset() {
      query.value = "";
      list.replaceChildren();
      render();
    },
    searchFor(text: string) {
      query.value = text;
      void search();
    },
    focusSearch() {
      query.focus();
      query.select();
    },
    collapse() {
      list.querySelectorAll("details").forEach((folder) => (folder.open = false));
    },
    /** Opens the way to a folder just created and lets the user name it. */
    renameFolder(path: string) {
      clearSearch();
      const node = list.querySelector<HTMLDetailsElement>(`details[data-folder="${CSS.escape(path)}"]`);
      if (!node) return;
      for (let up = node.parentElement; up && up !== list; up = up.parentElement)
        if (up instanceof HTMLDetailsElement) up.open = true;
      node.scrollIntoView({ block: "nearest" });
      startRename({ path, isNote: false, node: node.querySelector("summary")! });
    },
    renaming: () => list.querySelector(".rename") !== null,
    contains: (node: Node) => list.contains(node),
  };
}
