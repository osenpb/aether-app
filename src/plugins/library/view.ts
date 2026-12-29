// The books as cards, with their covers.
import type { BlockContext } from "../../core/plugins/api";
import { Book, bookOf, isPdf, noteOf, Order, rated, shelf } from "../../lib/library";
import { parent } from "../../lib/names";
import { openBook } from "./open";
import { addBooks, prepare } from "./shelf";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** Kept while the editor builds the block again. */
let query = "";
let order: Order = "titulo";

export function renderLibrary({ app, note }: BlockContext): HTMLElement {
  const folder = parent(note);
  const root = el("div", "lib");
  const grid = el("div", "lib-grid");
  const status = el("span", "lib-count");
  let books: Book[] = [];

  async function rate(book: Book, rating: number) {
    try {
      const text = await app.read(book.note);
      await app.write(book.note, rated(text, rating), text);
      book.rating = rating;
      draw();
    } catch (error) {
      app.error(`No se pudo guardar la valoración: ${error}`);
    }
  }

  function card(book: Book) {
    const box = el("div", "lib-card");
    const cover = el("button", "lib-cover");
    cover.title = `Leer «${book.title}»`;
    cover.onclick = () => void openBook(app, book.pdf);
    const url = book.cover ? app.image(book.cover) : null;
    const plain = () => cover.replaceChildren(el("span", "", book.title));
    if (url) {
      const image = el("img");
      image.alt = book.title;
      void url.then((src) => (image.src = src), plain);
      cover.append(image);
    } else plain();
    const stars = el("div", "lib-stars");
    for (let n = 1; n <= 5; n++) {
      const star = el("button", n <= book.rating ? "on" : "", "★");
      star.title = `${n} de 5`;
      // Pressing the last star again clears it.
      star.onclick = () => void rate(book, book.rating === n ? 0 : n);
      stars.append(star);
    }
    const title = el("strong", "", book.title);
    title.title = book.title;
    const detail = el("small", "", [book.author, book.pages ? `${book.pages} págs.` : ""].filter(Boolean).join(" · ") || "Sin datos");
    detail.title = detail.textContent!;
    const notes = el("button", "lib-notes", "Apuntes");
    notes.title = "Abrir la nota del libro";
    notes.onclick = () => app.open(book.note);
    const foot = el("div", "lib-foot");
    foot.append(stars, notes);
    box.append(cover, title, detail, foot);
    return box;
  }

  function draw() {
    const shown = shelf(books, query, order);
    status.textContent = `${shown.length} ${shown.length === 1 ? "libro" : "libros"}`;
    grid.replaceChildren(...(shown.length ? shown.map(card)
      : [el("p", "lib-empty", books.length ? "Ningún libro coincide." : "Añade tu primer PDF o arrástralo aquí.")]));
  }

  async function load() {
    const pdfs = app.assets().filter((path) => isPdf(path) && path.startsWith(`${folder}/`));
    // PDFs copied into the folder from outside are prepared here.
    for (const [i, pdf] of pdfs.entries()) {
      if (app.notes().includes(noteOf(pdf))) continue;
      status.textContent = `Preparando ${i + 1} de ${pdfs.length}…`;
      await prepare(app, pdf).catch((error) => app.error(String(error)));
    }
    books = await Promise.all(pdfs.map(async (pdf) => bookOf(pdf, await app.read(noteOf(pdf)).catch(() => ""))));
    draw();
  }

  async function add(files: Iterable<File>) {
    status.textContent = "Añadiendo…";
    await addBooks(app, [...files]);
    await load();
  }

  const search = el("input");
  search.placeholder = "Filtrar por título o autor…";
  search.value = query;
  search.oninput = () => { query = search.value; draw(); };
  const sort = el("select");
  sort.append(new Option("Por título", "titulo"), new Option("Por autor", "autor"), new Option("Mejor valorados", "valoracion"));
  sort.value = order;
  sort.onchange = () => { order = sort.value as Order; draw(); };
  const picker = el("input");
  picker.type = "file";
  picker.accept = ".pdf,application/pdf";
  picker.multiple = true;
  picker.hidden = true;
  picker.onchange = () => void add(picker.files ?? []);
  const button = el("button", "lib-add", "＋ Añadir PDF");
  button.onclick = () => picker.click();
  const bar = el("div", "lib-bar");
  bar.append(search, sort, status, button, picker);
  root.ondragover = (event) => { event.preventDefault(); root.classList.add("over"); };
  root.ondragleave = () => root.classList.remove("over");
  root.ondrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    root.classList.remove("over");
    void add(event.dataTransfer?.files ?? []);
  };
  root.append(bar, grid);
  void load();
  return root;
}
