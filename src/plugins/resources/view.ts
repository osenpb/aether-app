// A box to add a link and one card per link. Every change rewrites the block.
import type { BlockContext } from "../../core/plugins/api";
import { hostOf, Line, parseResources, Resource, webUrl, writeResources } from "../../lib/resources";

/** The note whose box should get the cursor back once the block is drawn again. */
let refocus = "";

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function field(placeholder: string) {
  const input = el("input");
  input.placeholder = placeholder;
  input.spellcheck = false;
  return input;
}

export function renderResources(context: BlockContext): HTMLElement {
  return linkList(context, parseResources(context.source), () => true);
}

/** `shown` tells which lines that are not links are written out as text. */
export function linkList({ note, update, app }: BlockContext, lines: Line[], shown: (line: string) => boolean): HTMLElement {
  const url = field("Pega un enlace"), title = field("Título (opcional)"), description = field("Para qué sirve (opcional)");
  const submit = el("button", "add", "Añadir");
  let editing = -1;

  const save = () => update(writeResources(lines));

  function add() {
    const address = webUrl(url.value);
    if (!address) return app.error("Escribe un enlace web, como https://ejemplo.com");
    const entry: Resource = { url: address, title: title.value, description: description.value };
    if (editing < 0) lines.push(entry);
    else lines[editing] = entry;
    refocus = note;
    save();
  }

  const form = el("div", "res-form");
  form.append(url, title, description, submit);
  submit.onclick = add;
  form.onkeydown = (event) => { if (event.key === "Enter") add(); };

  const cards = el("div", "res-cards");
  lines.forEach((line, index) => {
    if (typeof line === "string") {
      if (shown(line)) cards.append(el("p", "res-text", line));
      return;
    }
    const card = el("div", "res-card");
    const open = el("button", "res-open");
    open.title = line.url;
    open.append(el("strong", "", line.title), el("span", "", line.description), el("small", "", hostOf(line.url)));
    open.onclick = () => app.openUrl(line.url);
    const edit = el("button", "res-tool", "✎");
    edit.title = "Editar";
    edit.onclick = () => {
      editing = index;
      url.value = line.url;
      title.value = line.title;
      description.value = line.description;
      submit.textContent = "Guardar";
      url.focus();
    };
    const remove = el("button", "res-tool", "×");
    remove.title = "Quitar";
    remove.onclick = () => {
      lines.splice(index, 1);
      save();
    };
    card.append(open, edit, remove);
    cards.append(card);
  });

  if (refocus === note) {
    refocus = "";
    requestAnimationFrame(() => url.focus());
  }
  const root = el("div", "res");
  root.append(form, cards);
  return root;
}
