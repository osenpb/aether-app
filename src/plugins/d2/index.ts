import type { ActivatePlugin, BlockContext } from "../../core/plugins/api";
import type { D2 } from "@d2lang/d2";
import "./style.css";

let engine: Promise<D2> | null = null;
let count = 0;
/** Drawn once: the editor builds a block again every time it scrolls back. */
const drawn = new Map<string, Promise<string>>();

/** A picture, not inline markup: nothing in it can run or take the app elsewhere. */
function picture(source: string, light: boolean) {
  const key = `${light}\n${source}`;
  let url = drawn.get(key);
  if (!url) {
    engine ??= import("@d2lang/d2").then(({ D2 }) => new D2());
    const salt = String(++count);
    url = engine
      .then((d2) => d2.renderSVG(source, { themeID: light ? 0 : 200, layout: "elk", pad: 16, scale: 0.85, salt }))
      .then((svg) => URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
    drawn.set(key, url);
    url.catch(() => drawn.delete(key));
  }
  return url;
}

/** D2 reports its errors as a JSON list. */
function readable(message: string) {
  try {
    return (JSON.parse(message) as { errmsg: string }[]).map((e) => e.errmsg.replace(/^index:/, "línea ")).join("\n");
  } catch {
    return message;
  }
}

function render({ source }: BlockContext): HTMLElement {
  const box = document.createElement("div");
  box.className = "d2";
  box.textContent = "Dibujando diagrama…";
  void picture(source, document.documentElement.dataset.theme === "papel").then(
    (url) => {
      const image = new Image();
      image.src = url;
      image.alt = "Diagrama D2";
      box.replaceChildren(image);
    },
    (error) => {
      box.classList.add("error");
      box.textContent = `El diagrama tiene un error:\n${readable(error instanceof Error ? error.message : String(error))}`;
    },
  );
  return box;
}

export const activate: ActivatePlugin = () => ({ blocks: { d2: render } });
