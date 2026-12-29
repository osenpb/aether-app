import type { ActivatePlugin, AppAccess } from "../../core/plugins/api";
import { isPdf, libraryFolder } from "../../lib/library";
import { openBook } from "./open";
import { renderLibrary } from "./view";
import "./style.css";

/** The library is a note of its folder, made the first time. */
async function open(app: AppAccess) {
  const folder = libraryFolder(app.folders());
  const path = `${folder}/Biblioteca.md`;
  try {
    if (!app.folders().includes(folder)) await app.createFolder(folder);
    if (!app.notes().includes(path)) await app.create(path, "```aether-library\n```\n");
    app.open(path);
  } catch (error) {
    app.error(String(error));
  }
}

export const activate: ActivatePlugin = () => ({
  blocks: { "aether-library": renderLibrary },
  commands: [{ label: "Biblioteca", keys: "Ctrl+Shift+B", shows: (path, app) => path.startsWith(`${libraryFolder(app.folders())}/`), icon: "M4 4h4v16H4zM8 4h4v16H8zM13.5 5l3.8-1 3.7 15-3.8 1z", run: (app) => void open(app) }],
  // `[[book.pdf#page=12]]` opens the book on that page.
  opens(path, anchor, app) {
    if (!isPdf(path)) return false;
    void openBook(app, path, Number(/page=(\d+)/.exec(anchor)?.[1]) || undefined);
    return true;
  },
});
