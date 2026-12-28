// The table and the board. Each change is written to the note it belongs to.
import { setProperty } from "../../lib/frontmatter";
import { freeName, parent } from "../../lib/names";
import type { BlockContext } from "../../core/plugins/api";
import { Color, COLORS, colorOf, columns, Config, parseConfig, Row, rowOf, rowPaths, writeConfig } from "./config";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function renderDatabase(context: BlockContext): HTMLElement {
  const { app, note } = context;
  const config = parseConfig(context.source);
  const root = el("div", "db");
  let rows: Row[] = [];

  const save = (change: (config: Config) => void) => {
    change(config);
    context.update(writeConfig(config));
  };

  async function load() {
    try {
      const paths = rowPaths(app.notes(), config, note);
      rows = await Promise.all(paths.map(async (path) => rowOf(path, await app.read(path))));
      draw();
    } catch (error) {
      app.error(`No se pudo leer la base de datos: ${error}`);
    }
  }

  async function set(row: Row, key: string, value: string | string[]) {
    try {
      const text = setProperty(row.text, key, value);
      await app.write(row.path, text, row.text);
      Object.assign(row, rowOf(row.path, text));
      draw();
    } catch (error) {
      app.error(String(error) === "conflict" ? `«${row.name}» cambió por fuera; se vuelve a leer` : String(error));
      await load();
    }
  }

  async function create(state: string) {
    const path = freeName(config.folder ?? parent(note), "Sin título", ".md", app.notes());
    try {
      await app.create(path, state ? setProperty("", "estado", state) : "");
      app.open(path);
    } catch (error) {
      app.error(String(error));
    }
  }

  function pill(value: string, onClick?: (event: MouseEvent) => void) {
    const node = el(onClick ? "button" : "span", `pill ${colorOf(value, config)}`, value);
    if (onClick) node.onclick = onClick;
    return node;
  }

  /** Picks the colour of a value; it is kept in the block, for this database. */
  function colorMenu(event: MouseEvent, value: string) {
    event.preventDefault();
    event.stopPropagation();
    const current = colorOf(value, config);
    app.menu(event.clientX, event.clientY, COLORS.map((color: Color) => ({
      label: `Color ${color}`,
      hint: color === current ? "✓" : "",
      run: () => save((c) => (c.colors[value] = color)),
    })));
  }

  function stateCell(row: Row) {
    const button = el("button", "cell");
    button.append(row.state ? pill(row.state) : el("span", "empty-cell", "Vacío"));
    button.onclick = (event) => app.menu(event.clientX, event.clientY, [
      ...config.states.map((state) => ({ label: state, run: () => void set(row, "estado", state) })),
      null,
      { label: "Sin estado", run: () => void set(row, "estado", "") },
    ]);
    button.oncontextmenu = (event) => { if (row.state) colorMenu(event, row.state); };
    return button;
  }

  function dateCell(row: Row) {
    const input = el("input", "date");
    input.type = "date";
    input.value = /^\d{4}-\d{2}-\d{2}/.test(row.date) ? row.date.slice(0, 10) : "";
    // Saved on leaving the field: typing a year passes through several dates.
    input.onblur = () => { if (input.value !== row.date.slice(0, 10)) void set(row, "fecha", input.value); };
    input.onkeydown = (event) => { if (event.key === "Enter") input.blur(); };
    return input;
  }

  function tagsCell(row: Row) {
    const box = el("div", "tags");
    for (const tag of row.tags) {
      const chip = pill(tag);
      const remove = el("button", "remove", "×");
      remove.title = "Quitar";
      remove.onclick = () => void set(row, "tags", row.tags.filter((t) => t !== tag));
      chip.append(remove);
      chip.oncontextmenu = (event) => colorMenu(event, tag);
      box.append(chip);
    }
    const input = el("input", "add-tag");
    input.placeholder = "+";
    input.onkeydown = (event) => {
      if (event.key !== "Enter") return;
      // An Obsidian tag cannot hold spaces or start with #.
      const tag = input.value.trim().replace(/^#/, "").replace(/\s+/g, "-");
      if (tag && !row.tags.includes(tag)) void set(row, "tags", [...row.tags, tag]);
    };
    box.append(input);
    return box;
  }

  function nameCell(row: Row) {
    const button = el("button", "name", row.name);
    button.onclick = () => app.open(row.path);
    return button;
  }

  function table() {
    const node = el("table");
    const head = node.createTHead().insertRow();
    head.append(...["Nombre", "Estado", "Fecha", "Etiquetas"].map((title) => el("th", "", title)));
    const body = node.createTBody();
    for (const row of rows) {
      const tr = body.insertRow();
      for (const cell of [nameCell(row), stateCell(row), dateCell(row), tagsCell(row)]) tr.insertCell().append(cell);
    }
    const add = el("button", "new", "+ Nueva");
    add.onclick = () => void create("");
    return [node, add];
  }

  function board() {
    const node = el("div", "board");
    for (const state of columns(rows, config)) {
      const column = el("div", `column ${state ? colorOf(state, config) : "gris"}`);
      column.dataset.state = state;
      const mine = rows.filter((row) => row.state === state);
      const title = state ? pill(state, (event) => colorMenu(event, state)) : el("span", "empty-cell", "Sin estado");
      title.title = state ? "Cambiar color" : "";
      const header = el("header");
      header.append(title, el("small", "", String(mine.length)));
      column.append(header);
      for (const row of mine) {
        const card = el("div", "card");
        card.draggable = true;
        card.dataset.path = row.path;
        card.append(el("strong", "", row.name));
        if (row.date) card.append(el("small", "", row.date));
        if (row.tags.length) {
          const tags = el("div", "tags");
          tags.append(...row.tags.map((tag) => pill(tag)));
          card.append(tags);
        }
        card.onclick = () => app.open(row.path);
        card.ondragstart = (event) => event.dataTransfer!.setData("text/aether-card", row.path);
        column.append(card);
      }
      const add = el("button", "new", "+ Nueva");
      add.onclick = () => void create(state);
      column.append(add);
      column.ondragover = (event) => {
        if (!event.dataTransfer!.types.includes("text/aether-card")) return;
        event.preventDefault();
        column.classList.add("drop");
      };
      column.ondragleave = (event) => {
        if (!column.contains(event.relatedTarget as Node)) column.classList.remove("drop");
      };
      column.ondrop = (event) => {
        event.preventDefault();
        column.classList.remove("drop");
        const row = rows.find((r) => r.path === event.dataTransfer!.getData("text/aether-card"));
        if (row && row.state !== state) void set(row, "estado", state);
      };
      node.append(column);
    }
    return [node];
  }

  function draw() {
    const bar = el("div", "db-bar");
    for (const [view, label] of [["tabla", "Tabla"], ["tablero", "Tablero"]] as const) {
      const button = el("button", view === config.view ? "active" : "", label);
      button.onclick = () => save((c) => (c.view = view));
      bar.append(button);
    }
    root.replaceChildren(bar, ...(config.view === "tablero" ? board() : table()));
  }

  draw();
  void load();
  return root;
}
