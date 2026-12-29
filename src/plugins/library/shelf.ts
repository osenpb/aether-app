// Adding books: the file, its cover and its note.
import type { AppAccess } from "../../core/plugins/api";
import { safeName } from "../../lib/assets";
import { bookNote, libraryFolder, noteOf } from "../../lib/library";
import { baseName, freeName, parent } from "../../lib/names";

/** Two drawings of the library must not prepare the same book twice. */
const preparing = new Map<string, Promise<void>>();

/** Gives a PDF already in the vault its cover and its note. */
export function prepare(app: AppAccess, pdf: string): Promise<void> {
  let task = preparing.get(pdf);
  if (!task) {
    task = describe(app, pdf).finally(() => preparing.delete(pdf));
    preparing.set(pdf, task);
  }
  return task;
}

async function describe(app: AppAccess, pdf: string) {
  if (app.notes().includes(noteOf(pdf))) return;
  const { readPdf } = await import("./pdf");
  // A damaged or locked PDF still gets its note, without cover or details.
  const info = await app.bytes(pdf).then(readPdf).catch(() => ({ title: "", author: "", pages: 0, cover: null }));
  const name = baseName(pdf).replace(/\.pdf$/i, "");
  let cover = "";
  if (info.cover) {
    const covers = parent(pdf) ? `${parent(pdf)}/portadas` : "portadas";
    if (!app.folders().includes(covers)) await app.createFolder(covers);
    const path = freeName(covers, name, ".webp", app.assets());
    await app.addFile(path, info.cover);
    cover = `portadas/${baseName(path)}`;
  }
  await app.create(noteOf(pdf), bookNote(pdf, { ...info, title: info.title || name }, cover));
}

export async function addBooks(app: AppAccess, files: Iterable<File>) {
  const folder = libraryFolder(app.folders());
  for (const file of files) {
    if (!/\.pdf$/i.test(file.name)) {
      app.error(`«${file.name}» no es un PDF`);
      continue;
    }
    try {
      const name = safeName(file.name).replace(/\.pdf$/i, "");
      // A note of that name would be taken for the one of this book.
      const taken = [...app.assets(), ...app.notes().map((path) => path.replace(/\.md$/i, ".pdf"))];
      const path = freeName(folder, name, ".pdf", taken);
      await app.addFile(path, await file.arrayBuffer());
      await prepare(app, path);
    } catch (error) {
      app.error(`No se pudo añadir «${file.name}»: ${error}`);
    }
  }
}
