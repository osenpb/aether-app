// Tabs, path and back/forward.
import { noteName } from "../../lib/links";
import type { Tabs } from "../../lib/tabs";
import { byId, el } from "../dom";

export function renderTabs(tabs: Tabs, open: (path: string) => void, close: (path: string) => void) {
  byId("tabs").replaceChildren(...tabs.paths.map((path) => {
    const tab = el("div", path === tabs.active ? "tab active" : "tab");
    tab.title = path;
    const button = el("button", "", "×");
    button.title = "Cerrar (Ctrl+W)";
    button.onclick = (event) => { event.stopPropagation(); close(path); };
    tab.append(el("span", "", noteName(path)), button);
    tab.onclick = () => open(path);
    tab.onauxclick = (event) => { if (event.button === 1) close(path); };
    return tab;
  }));
  const parts = tabs.active?.replace(/\.md$/i, "").split("/") ?? [];
  byId("path").replaceChildren(...parts.flatMap((part, i) => {
    const node = el(i === parts.length - 1 ? "b" : "span", "", part);
    return i ? [el("i", "", "/"), node] : [node];
  }));
  byId<HTMLButtonElement>("back").disabled = !tabs.canBack;
  byId<HTMLButtonElement>("forward").disabled = !tabs.canForward;
}
