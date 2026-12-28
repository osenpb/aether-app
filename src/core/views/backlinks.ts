// "Mencionada en": the notes that link to the one on screen.
import { mentions, noteName } from "../../lib/links";
import { el } from "../dom";

export interface BacklinkSource {
  /** Notes whose text contains `needle`; a cheap first pass before reading them. */
  containing(needle: string): Promise<string[]>;
  read(path: string): Promise<string>;
  files(): string[];
  open(path: string): void;
}

/** A line of Markdown as it reads, without link brackets or leading marks. */
const plain = (line: string) => line.trim()
  .replace(/^([#>\-*+]|\d+\.)\s+(\[.\]\s+)?/, "")
  .replace(/!?\[\[(?:[^\]|]*\\?\|)?([^\]]+)\]\]/g, "$1")
  .replace(/\*\*|==/g, "");

export function createBacklinks(source: BacklinkSource) {
  return (path: string, resized: () => void): HTMLElement => {
    const box = el("div", "backlinks");

    async function fill() {
      const files = source.files();
      const candidates = (await source.containing(noteName(path))).filter((note) => note !== path);
      const found = await Promise.all(candidates.map(async (note) =>
        ({ note, lines: mentions(await source.read(note), note, path, files) })));
      const linking = found.filter((f) => f.lines.length);
      if (!linking.length) return;

      const details = el("details");
      details.open = true;
      details.ontoggle = resized;
      details.append(el("summary", "", `Mencionada en ${linking.length} ${linking.length === 1 ? "nota" : "notas"}`));
      for (const { note, lines } of linking) {
        const item = el("button", "backlink");
        item.dataset.path = note;
        item.append(el("strong", "", noteName(note)), ...lines.slice(0, 3).map((line) => el("span", "", plain(line))));
        item.onclick = () => source.open(note);
        details.append(item);
      }
      box.append(details);
      resized();
    }

    // A note that cannot be read just does not show up.
    void fill().catch(() => {});
    return box;
  };
}
