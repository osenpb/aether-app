// Ctrl+P: open a note by typing parts of its path.
import { matchingFolders } from "../../lib/find";
import { noteName } from "../../lib/links";
import { byId, el } from "../dom";
import { folderLabel, noteButton } from "./tree";

export interface Command { label: string; hint?: string; run(): void }

export function createQuickOpen(
  notes: () => string[], open: (path: string) => void,
  folders: () => string[], openFolder: (path: string) => void,
  commands: () => Command[], recent: () => string[],
) {
  const dialog = byId<HTMLDialogElement>("switcher"), input = byId<HTMLInputElement>("name");
  const matches = byId("matches");
  let selected = 0;

  const items = () => [...matches.querySelectorAll("button")];
  const pick = (path: string) => {
    dialog.close();
    open(path);
  };

  function select(index: number) {
    const all = items();
    selected = all.length ? (index + all.length) % all.length : 0;
    all.forEach((item, i) => item.classList.toggle("active", i === selected));
    all[selected]?.scrollIntoView({ block: "nearest" });
  }

  const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

  /** Notes first and actions below; `>` shows actions only. */
  function filter() {
    const only = input.value.startsWith(">");
    const words = plain(input.value.replace(/^>/, "")).split(/\s+/).filter(Boolean);
    const fits = (text: string) => words.every((w) => plain(text).includes(w));
    const all = words.length ? notes() : [...recent(), ...notes().filter((path) => !recent().includes(path))];
    const found = only ? [] : all.filter(fits).slice(0, words.length ? 30 : 6);
    const actions = commands().filter((command) => fits(command.label));
    const places = only || !words.length ? [] : matchingFolders(folders(), input.value).slice(0, 6);
    matches.replaceChildren(
      ...found.map((path) => {
        const button = noteButton(path, noteName(path), pick);
        button.append(el("small", "", path.slice(0, path.lastIndexOf("/") + 1)));
        return button;
      }),
      ...(places.length ? [el("h4", "", "Carpetas")] : []),
      ...places.map((path) => {
        const button = el("button", "", folderLabel(path.slice(path.lastIndexOf("/") + 1)));
        button.append(el("small", "", path.slice(0, path.lastIndexOf("/") + 1)));
        button.onclick = () => {
          dialog.close();
          openFolder(path);
        };
        return button;
      }),
      ...(actions.length ? [el("h4", "", "Acciones")] : []),
      ...actions.map((command) => {
        const button = el("button", "", command.label);
        button.append(el("small", "", command.hint ?? ""));
        button.onclick = () => {
          dialog.close();
          command.run();
        };
        return button;
      }),
    );
    select(0);
  }

  input.oninput = filter;
  input.onkeydown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      select(selected + (event.key === "ArrowDown" ? 1 : -1));
    }
    const item = items()[selected];
    if (event.key === "Enter" && item) {
      event.preventDefault();
      item.click();
    }
  };

  return () => {
    if (dialog.open) return;
    input.value = "";
    filter();
    dialog.showModal();
  };
}
