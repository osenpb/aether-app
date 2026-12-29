// A PDF to read and highlight. Pages are drawn as they come near and dropped when far.
import * as pdfjs from "pdfjs-dist";
import type { AppAccess } from "../../core/plugins/api";
import { addHighlight, highlightsOf, locate } from "../../lib/highlights";
import { noteOf } from "../../lib/library";
import { baseName } from "../../lib/names";
import { openDocument } from "./pdf";
import "./reader.css";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
const button = (text: string, title: string, run: () => void) => {
  const node = el("button", "", text);
  node.title = title;
  node.onclick = run;
  return node;
};

/** One set of ranges for every page on screen, painted by CSS without touching the text. */
const marks = new Highlight();
CSS.highlights.set("pdf-mark", marks);

export function createReader(app: AppAccess, pdf: string, start?: number) {
  const name = baseName(pdf), note = noteOf(pdf);
  const element = el("div", "rd"), bar = el("div", "rd-bar"), pages = el("div", "rd-pages"), grip = el("div", "rd-grip");
  element.append(bar, pages, grip);
  element.dataset.pdf = name;
  const place = `page:${pdf}`;
  let wanted = start ?? (Number(localStorage.getItem(place)) || 1);
  let zoom = 1, scale = 1, size = { width: 600, height: 800 };
  let task: ReturnType<typeof openDocument> | null = null;
  let book: pdfjs.PDFDocumentProxy | null = null;
  let quotes: { page: number; quote: string }[] = [];
  let boxes: HTMLElement[] = [];
  const drawn = new Map<number, Range[]>();
  let gone = false;

  const number = el("input", "rd-page");
  const total = el("span", "", "…");
  number.onchange = () => goTo(Number(number.value));
  const split = button("Dividir", "Ver el PDF y la nota a la vez", () => {
    const on = document.body.classList.toggle("reading-split");
    split.textContent = on ? "Solo PDF" : "Dividir";
    split.classList.toggle("on", on);
  });
  bar.append(
    button("‹ Biblioteca", "Cerrar el libro", () => { app.closeBeside(); }),
    el("strong", "", name.replace(/\.pdf$/i, "")),
    number, total,
    button("−", "Alejar", () => resize(zoom / 1.2)),
    button("Ajustar", "Ancho de la ventana", () => resize(1)),
    button("+", "Acercar", () => resize(zoom * 1.2)),
    split,
  );

  const current = () => {
    // Before the pages have a size (the panel not yet on screen) the answer is where we are going.
    if (!boxes[0]?.offsetHeight) return wanted;
    const middle = pages.scrollTop + pages.clientHeight / 3;
    const found = boxes.findIndex((box) => box.offsetTop + box.offsetHeight > middle);
    return found < 0 ? boxes.length || 1 : found + 1;
  };
  function goTo(page: number) {
    wanted = Math.min(Math.max(1, page || 1), boxes.length || page || 1);
    const box = boxes[wanted - 1];
    if (box) pages.scrollTop = box.offsetTop - 8;
  }

  function clear(box: HTMLElement) {
    const n = Number(box.dataset.page);
    for (const range of drawn.get(n) ?? []) marks.delete(range);
    drawn.delete(n);
    box.replaceChildren();
    delete box.dataset.state;
  }

  function paint(n: number, texts: HTMLElement[]) {
    const nodes = texts.map((span) => span.firstChild).filter((node): node is Text => node?.nodeType === Node.TEXT_NODE);
    const ranges: Range[] = drawn.get(n) ?? [];
    for (const range of ranges) marks.delete(range);
    ranges.length = 0;
    for (const { quote } of quotes.filter((q) => q.page === n)) {
      const at = locate(nodes.map((node) => node.data), quote);
      if (!at) continue;
      const range = document.createRange();
      range.setStart(nodes[at[0]], at[1]);
      range.setEnd(nodes[at[2]], at[3]);
      marks.add(range);
      ranges.push(range);
    }
    drawn.set(n, ranges);
  }

  async function draw(box: HTMLElement) {
    if (!book || box.dataset.state) return;
    box.dataset.state = "drawing";
    const n = Number(box.dataset.page), at = scale;
    const page = await book.getPage(n);
    const viewport = page.getViewport({ scale: at });
    box.style.width = `${viewport.width}px`;
    box.style.height = `${viewport.height}px`;
    const canvas = el("canvas");
    canvas.width = Math.round(viewport.width * devicePixelRatio);
    canvas.height = Math.round(viewport.height * devicePixelRatio);
    const layer = el("div", "textLayer");
    layer.style.setProperty("--total-scale-factor", String(at));
    await page.render({ canvas, viewport: page.getViewport({ scale: at * devicePixelRatio }) }).promise;
    const text = new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport });
    await text.render();
    // Zoomed or scrolled away while it was being drawn.
    if (gone || at !== scale || box.dataset.state !== "drawing") return;
    box.replaceChildren(canvas, layer);
    box.dataset.state = "done";
    paint(n, text.textDivs as HTMLElement[]);
  }

  const near = new Set<HTMLElement>();
  const watcher = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const box = entry.target as HTMLElement;
      if (entry.isIntersecting) {
        near.add(box);
        void draw(box).catch((error) => app.error(`Página ${box.dataset.page}: ${error}`));
      } else {
        near.delete(box);
        clear(box);
      }
    }
  }, { root: pages, rootMargin: "800px 0px" });

  function layout() {
    if (!book || !pages.clientWidth) return;
    const at = current();
    scale = Math.max(0.3, (pages.clientWidth - 40) / size.width) * zoom;
    for (const box of boxes) {
      clear(box);
      box.style.width = `${size.width * scale}px`;
      box.style.height = `${size.height * scale}px`;
    }
    goTo(at);
    for (const box of near) void draw(box);
  }
  function resize(to: number) {
    zoom = Math.min(4, Math.max(0.4, to));
    layout();
  }
  let width = 0, pending = 0;
  const sized = new ResizeObserver(() => {
    if (Math.abs(pages.clientWidth - width) < 8) return;
    width = pages.clientWidth;
    clearTimeout(pending);
    pending = window.setTimeout(layout, 120);
  });

  pages.onscroll = () => {
    closePopup();
    const n = current();
    if (document.activeElement !== number) number.value = String(n);
    localStorage.setItem(place, String(n));
  };

  // --- Highlighting ---
  let popup: HTMLElement | null = null;
  function closePopup() {
    if (popup?.contains(document.activeElement)) return;
    popup?.remove();
    popup = null;
  }
  function save(page: number, quote: string, comment: string) {
    const done = app.editNote(note, (text) => addHighlight(text, name, page, quote, comment));
    if (!done) return app.error("Abre la nota del libro para guardar el resaltado");
    quotes.push({ page, quote: quote.replace(/\s+/g, " ").trim() });
    popup?.remove();
    popup = null;
    getSelection()?.removeAllRanges();
    const box = boxes[page - 1];
    paint(page, [...box.querySelectorAll<HTMLElement>(".textLayer span:not(.markedContent)")]);
  }
  pages.onmouseup = (event) => {
    if (popup?.contains(event.target as Node)) return;
    popup?.remove();
    popup = null;
    const selection = getSelection();
    const quote = selection?.toString().trim() ?? "";
    if (!quote || !selection!.rangeCount) return;
    const range = selection!.getRangeAt(0);
    const box = (range.startContainer.parentElement)?.closest<HTMLElement>("[data-page]");
    if (!box || !pages.contains(box)) return;
    const page = Number(box.dataset.page);
    const spot = range.getBoundingClientRect(), frame = element.getBoundingClientRect();
    popup = el("div", "rd-popup");
    popup.style.left = `${Math.min(Math.max(8, spot.left - frame.left), Math.max(8, frame.width - 300))}px`;
    popup.style.top = `${Math.min(spot.bottom - frame.top + 6, Math.max(8, frame.height - 150))}px`;
    popup.append(button("✎ Resaltar", "Guardar en la nota del libro", () => {
      const comment = el("textarea");
      comment.placeholder = "Comentario (opcional). Ctrl+Enter para guardar";
      comment.onkeydown = (key) => {
        if (key.key === "Enter" && key.ctrlKey) save(page, quote, comment.value);
        if (key.key === "Escape") { comment.blur(); closePopup(); }
      };
      popup!.replaceChildren(comment, button("Guardar", "Ctrl+Enter", () => save(page, quote, comment.value)));
      comment.focus();
    }));
    for (const action of app.selectionActions()) {
      popup.append(button(action.label, action.label, () => {
        action.run();
        popup?.remove();
        popup = null;
      }));
    }
    // Pressing a button must not lose the selection it is about.
    popup.onmousedown = (press) => { if ((press.target as HTMLElement).closest("button")) press.preventDefault(); };
    element.append(popup);
  };

  grip.onpointerdown = (event) => { event.preventDefault(); grip.setPointerCapture(event.pointerId); };
  grip.onpointermove = (event) => {
    if (!grip.hasPointerCapture(event.pointerId)) return;
    const columns = element.parentElement!.parentElement!.getBoundingClientRect();
    const part = Math.min(75, Math.max(30, ((event.clientX - columns.left) / columns.width) * 100));
    document.body.style.setProperty("--reader-width", `${part}%`);
  };

  async function load() {
    pages.append(el("p", "rd-empty", "Abriendo…"));
    quotes = highlightsOf(await app.read(note), name);
    task = openDocument(await app.bytes(pdf));
    book = await task.promise;
    if (gone) return;
    const first = (await book.getPage(1)).getViewport({ scale: 1 });
    size = { width: first.width, height: first.height };
    boxes = Array.from({ length: book.numPages }, (_, i) => {
      const box = el("div", "rd-sheet");
      box.dataset.page = String(i + 1);
      return box;
    });
    pages.replaceChildren(...boxes);
    total.textContent = `/ ${book.numPages}`;
    width = pages.clientWidth;
    layout();
    number.value = String(current());
    for (const box of boxes) watcher.observe(box);
    sized.observe(pages);
  }
  void load().catch((error) => pages.replaceChildren(el("p", "rd-empty", `No se pudo abrir: ${error}`)));

  return {
    element,
    goTo,
    destroy() {
      gone = true;
      watcher.disconnect();
      sized.disconnect();
      for (const box of boxes) clear(box);
      void task?.destroy();
    },
  };
}
