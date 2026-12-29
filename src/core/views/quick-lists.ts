// Above the tree: the pinned notes and the last ones opened.
import { noteName } from "../../lib/links";
import { byId, el } from "../dom";

export function renderQuickLists(
  pinned: string[],
  recent: string[],
  active: string | null,
  open: (path: string, newTab: boolean) => void,
  unpin: (path: string) => void,
) {
  const section = (title: string, paths: string[], pin: boolean) => {
    if (!paths.length) return [];
    const box = el("details");
    box.open = localStorage.getItem(`closed:${title}`) !== "1";
    box.ontoggle = () => localStorage.setItem(`closed:${title}`, box.open ? "" : "1");
    box.append(el("summary", "", title), ...paths.map((path) => {
      const button = el("button", path === active ? "active" : "", noteName(path));
      button.title = pin ? `${path}\nClic derecho para quitarla de fijadas` : path;
      button.onclick = (event) => open(path, event.ctrlKey);
      if (pin) button.oncontextmenu = (event) => { event.preventDefault(); unpin(path); };
      return button;
    }));
    return [box];
  };
  byId("quicklists").replaceChildren(
    ...section("Fijadas", pinned, true),
    ...section("Recientes", recent.filter((path) => !pinned.includes(path)).slice(0, 4), false),
  );
}
