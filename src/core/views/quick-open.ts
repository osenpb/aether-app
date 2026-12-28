// Ctrl+P: open a note by typing parts of its path.
import { noteName } from "../../lib/links";
import { byId, el } from "../dom";
import { noteButton } from "./tree";

export function createQuickOpen(notes: () => string[], open: (path: string) => void) {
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

  function filter() {
    const words = input.value.toLowerCase().split(/\s+/);
    const found = notes().filter((path) => words.every((w) => path.toLowerCase().includes(w))).slice(0, 30);
    matches.replaceChildren(...found.map((path) => {
      const button = noteButton(path, noteName(path), pick);
      button.append(el("small", "", path.slice(0, path.lastIndexOf("/") + 1)));
      return button;
    }));
    select(0);
  }

  input.oninput = filter;
  input.onkeydown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      select(selected + (event.key === "ArrowDown" ? 1 : -1));
    }
    const item = items()[selected];
    if (event.key === "Enter" && item) pick(item.dataset.path!);
  };

  return () => {
    if (dialog.open) return;
    input.value = "";
    filter();
    dialog.showModal();
  };
}
