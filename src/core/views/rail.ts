// The bar of icons at the left edge: the places to go, always at hand.
import { byId, el } from "../dom";

export interface RailItem { label: string; keys?: string; icon: string; run(): void }

/** `icon` is the path of a 24×24 line drawing. */
export function renderRail(items: RailItem[]) {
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
}
