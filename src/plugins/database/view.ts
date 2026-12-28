// The table and the board. Each change is written to the note it belongs to.
import type { BlockContext } from "../../core/plugins/api";
import { setProperty } from "../../lib/frontmatter";
import { freeName, invalidName, parent } from "../../lib/names";
import {
  Color, COLORS, colorOf, columns, Config, filterRows, labelOf, parseConfig, Row, rowOf, rowPaths, writeConfig,
} from "./config";
import { ask, el } from "./dom";
import { editor, FieldHost, summary } from "./fields";

export function renderDatabase(context: BlockContext): HTMLElement {
  const { app, note } = context;
  const config = parseConfig(context.source);
  const folder = config.folder ?? parent(note);
  const root = el("div", "db");
  const content = el("div");
  let rows: Row[] = [];
  let query = "";
  const checked = new Set<string>();
  /** The column (or table) where the "new" box is open, to keep typing names. */
  let adding: string | null = null;

  /** Changes the block itself; the view is then built again from it. */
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

  async function write(row: Row, key: string, value: string | string[] | boolean) {
    const text = setProperty(row.text, key, value);
    await app.write(row.path, text, row.text);
    Object.assign(row, rowOf(row.path, text));
  }

  async function set(row: Row, key: string, value: string | string[] | boolean) {
    try {
      await write(row, key, value);
      draw();
    } catch (error) {
      app.error(String(error) === "conflict" ? `«${row.name}» cambió por fuera; se vuelve a leer` : String(error));
      await load();
    }
  }

  async function create(name: string, state: string) {
    const problem = invalidName(name);
    if (problem) return app.error(problem);
    const path = freeName(folder, name, ".md", app.notes());
    const text = state ? setProperty("", "estado", state) : "";
    try {
      await app.create(path, text);
      rows.push(rowOf(path, text));
    } catch (error) {
      app.error(String(error));
    }
    draw();
  }

  /** "+ Nueva" turns into a box: Enter adds the note and the box stays for the next one. */
  function newRow(where: string, state: string) {
    if (adding !== where) {
      const button = el("button", "new", "+ Nueva");
      button.onclick = () => {
        adding = where;
        draw();
      };
      return button;
    }
    return ask("", "Nombre y Enter", (name) => void create(name, state), () => {
      adding = null;
      draw();
    });
  }

  function pill(value: string) {
    return el("span", `pill ${colorOf(value, config)}`, value);
  }

  const colorItems = (value: string) => {
    const current = colorOf(value, config);
    return COLORS.map((color: Color) => ({
      label: `Color ${color}`,
      hint: color === current ? "✓" : "",
      run: () => save((c) => (c.colors[value] = color)),
    }));
  };

  const host: FieldHost = {
    set: (row, key, value) => void set(row, key, value),
    pill,
    colorMenu(event, value) {
      event.preventDefault();
      event.stopPropagation();
      app.menu(event.clientX, event.clientY, colorItems(value));
    },
  };

  /** Notes change first: if one fails, the column keeps its old name for the rest. */
  async function renameState(from: string, to: string) {
    if (config.states.includes(to)) return app.error("Ya hay una columna con ese nombre");
    try {
      for (const row of rows.filter((r) => r.state === from)) await write(row, "estado", to);
    } catch (error) {
      app.error(`No se pudo renombrar en todas las notas: ${error}`);
      return load();
    }
    save((c) => {
      c.states = c.states.includes(from) ? c.states.map((s) => (s === from ? to : s)) : [...c.states, to];
      c.colors[to] = colorOf(from, c);
      delete c.colors[from];
    });
  }

  function moveState(state: string, step: number) {
    save((c) => {
      const at = c.states.indexOf(state);
      const to = at + step;
      if (at < 0 || to < 0 || to >= c.states.length) return;
      c.states.splice(to, 0, ...c.states.splice(at, 1));
    });
  }

  function columnMenu(event: MouseEvent, state: string, title: HTMLElement) {
    event.preventDefault();
    const empty = !rows.some((row) => row.state === state);
    app.menu(event.clientX, event.clientY, [
      { label: "Renombrar columna", run: () => title.replaceWith(ask(state, "", (name) => void renameState(state, name), draw)) },
      { label: "Mover a la izquierda", run: () => moveState(state, -1) },
      { label: "Mover a la derecha", run: () => moveState(state, 1) },
      {
        label: "Quitar columna", danger: true,
        run: () => {
          if (!empty) return app.error("Mueve antes sus tarjetas a otra columna");
          save((c) => (c.states = c.states.filter((s) => s !== state)));
        },
      },
      null,
      ...colorItems(state),
    ]);
  }

  function addColumn() {
    const button = el("button", "add-column", "+ Columna");
    button.onclick = () => button.replaceWith(ask("", "Nombre y Enter", (name) => {
      if (config.states.includes(name)) return app.error("Ya hay una columna con ese nombre");
      save((c) => c.states.push(name));
    }, draw));
    return button;
  }

  function nameButton(row: Row) {
    const button = el("button", "name", row.name);
    button.onclick = () => app.open(row.path);
    return button;
  }

  function stateCell(row: Row) {
    const button = el("button", "cell");
    button.append(row.state ? pill(row.state) : el("span", "empty-cell", "Vacío"));
    button.onclick = (event) => app.menu(event.clientX, event.clientY, [
      ...config.states.map((state) => ({ label: state, run: () => void set(row, "estado", state) })),
      null,
      { label: "Sin estado", run: () => void set(row, "estado", "") },
    ]);
    button.oncontextmenu = (event) => { if (row.state) host.colorMenu(event, row.state); };
    return button;
  }

  function table(shown: Row[]) {
    const node = el("table");
    const head = node.createTHead().insertRow();
    head.append(...["Nombre", "Estado", ...config.fields.map((f) => labelOf(f.key))].map((title) => el("th", "", title)));
    const body = node.createTBody();
    for (const row of shown) {
      const tr = body.insertRow();
      for (const cell of [nameButton(row), stateCell(row), ...config.fields.map((f) => editor(f, row, host))])
        tr.insertCell().append(cell);
    }
    const wrap = el("div", "table-wrap");
    wrap.append(node);
    return [wrap, newRow("tabla", "")];
  }

  function card(row: Row) {
    const node = el("div", "card");
    node.draggable = true;
    node.dataset.path = row.path;
    node.append(el("strong", "", row.name));
    for (const field of config.fields) {
      const line = summary(field, row, host);
      if (line) node.append(line);
    }
    node.onclick = () => app.open(row.path);
    node.oncontextmenu = (event) => {
      event.preventDefault();
      app.menu(event.clientX, event.clientY, [
        { label: "Abrir", run: () => app.open(row.path) },
        ...config.fields.filter((f) => f.kind === "casilla").map((f) => {
          const on = summary(f, row, host) !== null;
          return { label: labelOf(f.key), hint: on ? "✓" : "", run: () => void set(row, f.key, !on) };
        }),
      ]);
    };
    node.ondragstart = (event) => event.dataTransfer!.setData("text/aether-card", row.path);
    return node;
  }

  function board(shown: Row[]) {
    const node = el("div", "board");
    for (const state of columns(rows, config)) {
      const column = el("div", `column ${state ? colorOf(state, config) : "gris"}`);
      column.dataset.state = state;
      const mine = shown.filter((row) => row.state === state);
      const header = el("header");
      if (state) {
        const title = el("button", `pill ${colorOf(state, config)}`, state);
        title.title = "Opciones de la columna";
        title.onclick = (event) => columnMenu(event, state, title);
        header.append(title);
      } else header.append(el("span", "empty-cell", "Sin estado"));
      header.append(el("small", "", String(mine.length)));
      column.append(header, ...mine.map(card), newRow(`columna:${state}`, state));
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
    node.append(addColumn());
    return [node];
  }

  function draw() {
    const shown = filterRows(rows, query, checked);
    // Redrawing must not send the board back to its first column.
    const scrolled = content.querySelector(".board")?.scrollLeft ?? 0;
    content.replaceChildren(...(config.view === "tablero" ? board(shown) : table(shown)));
    const next = content.querySelector(".board");
    if (next) next.scrollLeft = scrolled;
  }

  function toolbar() {
    const bar = el("div", "db-bar");
    for (const [view, label] of [["tabla", "Tabla"], ["tablero", "Tablero"]] as const) {
      const button = el("button", view === config.view ? "active" : "", label);
      button.onclick = () => save((c) => (c.view = view));
      bar.append(button);
    }
    const tools = el("div", "tools");
    for (const field of config.fields.filter((f) => f.kind === "casilla")) {
      const only = el("button", "filter", `Solo: ${labelOf(field.key).toLowerCase()}`);
      only.onclick = () => {
        if (!checked.delete(field.key)) checked.add(field.key);
        only.classList.toggle("active", checked.has(field.key));
        draw();
      };
      tools.append(only);
    }
    const search = el("input", "search-rows");
    search.placeholder = "Filtrar…";
    search.spellcheck = false;
    search.oninput = () => {
      query = search.value;
      draw();
    };
    tools.append(search);
    bar.append(tools);
    return bar;
  }

  root.append(toolbar(), content);
  draw();
  void load();
  return root;
}
