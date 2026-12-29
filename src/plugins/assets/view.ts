// The files of the folder that holds the note, and below them its links.
import type { BlockContext } from "../../core/plugins/api";
import { describeFile, descriptionOf, fileOf, safeName } from "../../lib/assets";
import { freeName, parent } from "../../lib/names";
import { parseResources, writeResources } from "../../lib/resources";
import { el, linkList } from "../resources/view";

const IMAGE = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i;
const MAX_BYTES = 25 * 1024 * 1024;

export function renderAssets(context: BlockContext): HTMLElement {
  const { app, note, update } = context;
  const folder = parent(note);
  const lines = parseResources(context.source);
  const grid = el("div", "as-grid");

  async function add(files: Iterable<File>) {
    for (const file of files) {
      if (file.size > MAX_BYTES) {
        app.error(`«${file.name}» pesa más de 25 MB: cópialo a la carpeta desde el explorador`);
        continue;
      }
      const clean = safeName(file.name);
      const dot = clean.lastIndexOf(".");
      const [name, extension] = dot > 0 ? [clean.slice(0, dot), clean.slice(dot)] : [clean, ""];
      if (extension.toLowerCase() === ".md") {
        app.error("Las notas no se añaden como archivos");
        continue;
      }
      try {
        await app.addFile(freeName(folder, name, extension, app.assets()), await file.arrayBuffer());
      } catch (error) {
        app.error(`No se pudo añadir «${file.name}»: ${error}`);
      }
    }
    draw();
  }

  function card(path: string) {
    const name = path.slice(path.lastIndexOf("/") + 1);
    const box = el("div", "as-card");
    const preview = el("div", "as-preview");
    const url = IMAGE.test(name) ? app.image(path) : null;
    if (url) {
      const image = el("img");
      image.alt = name;
      void url.then((src) => (image.src = src), () => preview.replaceChildren("?"));
      preview.append(image);
    } else preview.textContent = name.slice(name.lastIndexOf(".") + 1).toUpperCase().slice(0, 4);

    const description = el("input");
    description.placeholder = "Descripción";
    description.spellcheck = false;
    description.value = descriptionOf(lines, name);
    description.onchange = () => {
      describeFile(lines, name, description.value);
      update(writeResources(lines));
    };
    description.onkeydown = (event) => { if (event.key === "Enter") description.blur(); };

    const copy = el("button", "as-tool", "Copiar");
    copy.title = "Copia ![[archivo]] para pegarlo en una nota";
    copy.onclick = async () => {
      await navigator.clipboard.writeText(`![[${name}]]`);
      copy.textContent = "Copiado";
    };
    const remove = el("button", "as-tool", "Eliminar");
    remove.onclick = async () => {
      await app.removeFile(path);
      draw();
    };
    const foot = el("div", "as-foot");
    foot.append(el("span", "", name), copy, remove);
    foot.firstElementChild!.setAttribute("title", name);
    box.append(preview, description, foot);
    return box;
  }

  function draw() {
    grid.replaceChildren(...app.assets().filter((path) => parent(path) === folder).sort().map(card));
  }

  const picker = el("input");
  picker.type = "file";
  picker.multiple = true;
  picker.hidden = true;
  picker.onchange = () => void add(picker.files ?? []);
  const drop = el("button", "as-drop", "Arrastra archivos aquí, pega una captura con Ctrl+V o haz clic para elegir");
  drop.onclick = () => picker.click();
  drop.onpaste = (event) => {
    const files = [...(event.clipboardData?.files ?? [])];
    if (!files.length) return;
    event.preventDefault();
    // A pasted capture is always called "image.png": the time tells them apart.
    const stamp = new Date().toLocaleString("sv").replace(/:/g, "-");
    void add(files.map((f) => (f.name === "image.png" ? new File([f], `captura ${stamp}.png`, { type: f.type }) : f)));
  };

  const root = el("div", "res as");
  root.ondragover = (event) => {
    event.preventDefault();
    drop.classList.add("over");
  };
  root.ondragleave = () => drop.classList.remove("over");
  root.ondrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    drop.classList.remove("over");
    void add(event.dataTransfer?.files ?? []);
  };
  draw();
  // File lines are shown on their cards, not as text.
  const links = linkList(context, lines, (line) => fileOf(line) === null);
  root.append(drop, picker, grid, el("h4", "", "Enlaces"), links);
  return root;
}
