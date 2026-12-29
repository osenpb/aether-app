// The bar of icons at the left edge: the places to go, always at hand.
import { byId, el } from "../dom";

export interface RailItem {
  label: string;
  keys?: string;
  icon: string;
  run(): void;
  /** Whether this is the place on screen; windows that open on top have none. */
  active?(): boolean;
}

let shown: RailItem[] = [];

export function markRail() {
  [...byId("rail-actions").children].forEach((button, i) => {
    const on = !!shown[i]?.active?.();
    button.classList.toggle("active", on);
    if (on) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

/** `icon` is the path of a 24×24 line drawing. */
export function renderRail(items: RailItem[]) {
  shown = items;
  byId("rail-actions").replaceChildren(...items.map((item) => {
    const button = el("button", "icon");
    button.title = item.keys ? `${item.label} (${item.keys})` : item.label;
    button.setAttribute("aria-label", item.label);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", item.icon);
    svg.append(path);
    button.append(svg);
    button.onclick = item.run;
    return button;
  }));
  markRail();
}
