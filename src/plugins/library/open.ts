// Opens a book next to its note; the reader and PDF.js arrive on the first one.
import type { AppAccess } from "../../core/plugins/api";
import { noteOf } from "../../lib/library";
import { prepare } from "./shelf";

let current: { pdf: string; element: HTMLElement; goTo(page: number): void } | null = null;

export async function openBook(app: AppAccess, pdf: string, page?: number) {
  if (current?.pdf === pdf && current.element.isConnected) return current.goTo(page ?? 1);
  try {
    await prepare(app, pdf);
    const { createReader } = await import("./reader");
    const reader = createReader(app, pdf, page);
    await app.beside(noteOf(pdf), reader.element, () => {
      reader.destroy();
      if (current?.element === reader.element) current = null;
    });
    current = { pdf, element: reader.element, goTo: reader.goTo };
  } catch (error) {
    app.error(`No se pudo abrir el libro: ${error}`);
  }
}
