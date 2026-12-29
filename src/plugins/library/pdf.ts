// What a PDF says about itself, and a picture of its first page. Loaded only when a book is added.
import * as pdfjs from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = worker;

const COVER_WIDTH = 360;

export const openDocument = (bytes: ArrayBuffer) => pdfjs.getDocument({
  data: new Uint8Array(bytes),
  cMapUrl: "/pdf/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdf/standard_fonts/", wasmUrl: "/pdf/wasm/",
});

export async function readPdf(bytes: ArrayBuffer) {
  const task = openDocument(bytes);
  try {
    const document_ = await task.promise;
    const meta = await document_.getMetadata().catch(() => null);
    const info = (meta?.info ?? {}) as { Title?: string; Author?: string };
    const page = await document_.getPage(1);
    const viewport = page.getViewport({ scale: COVER_WIDTH / page.getViewport({ scale: 1 }).width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.85));
    return {
      title: info.Title?.trim() ?? "", author: info.Author?.trim() ?? "", pages: document_.numPages,
      cover: blob ? await blob.arrayBuffer() : null,
    };
  } finally {
    await task.destroy();
  }
}
