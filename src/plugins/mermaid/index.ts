import type { ActivatePlugin, BlockContext } from "../../core/plugins/api";
import "./style.css";

let count = 0;
/** Drawn once: the editor builds a block again every time it scrolls back. */
const drawn = new Map<string, string>();

function render({ source }: BlockContext): HTMLElement {
  const box = document.createElement("div");
  box.className = "mm";
  const theme = document.documentElement.dataset.theme === "papel" ? "neutral" : "dark";
  const key = `${theme}\n${source}`;
  const done = drawn.get(key);
  if (done) {
    box.innerHTML = done;
    return box;
  }
  box.textContent = "Dibujando diagrama…";
  void (async () => {
    const { default: library } = await import("mermaid");
    library.initialize({ startOnLoad: false, theme, securityLevel: "strict", fontFamily: "Inter Variable, sans-serif" });
    const id = `mm-${++count}`;
    try {
      const { svg } = await library.render(id, source);
      drawn.set(key, svg);
      box.innerHTML = svg;
    } catch (error) {
      document.getElementById(`d${id}`)?.remove();
      box.classList.add("error");
      box.textContent = `El diagrama tiene un error:\n${error instanceof Error ? error.message : error}`;
    }
  })();
  return box;
}

export const activate: ActivatePlugin = () => ({ blocks: { mermaid: render } });
