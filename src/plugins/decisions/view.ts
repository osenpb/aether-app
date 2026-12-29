// One row per decision note under the folder of this note.
import type { BlockContext } from "../../core/plugins/api";
import { Decision, decisionOf, isDecision, STATES, withStatus } from "../../lib/decisions";
import { parent } from "../../lib/names";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function renderDecisions({ app, note }: BlockContext): HTMLElement {
  const folder = parent(note);
  const root = el("div", "dec", "Leyendo decisiones…");
  let rows: Decision[] = [];
  let query = "", status = "";

  const body = el("tbody");
  const count = el("span", "dec-count");

  async function change(row: Decision, event: MouseEvent) {
    app.menu(event.clientX, event.clientY, STATES.map((next) => ({
      label: next,
      hint: next === row.status ? "✓" : "",
      run: async () => {
        try {
          const text = await app.read(row.path);
          await app.write(row.path, withStatus(text, next), text);
          row.status = next;
          draw();
        } catch (error) {
          app.error(`No se pudo cambiar el estado: ${error}`);
        }
      },
    })));
  }

  function draw() {
    const wanted = query.toLowerCase();
    const shown = rows.filter((r) => (!status || r.status === status) && `${r.id} ${r.title} ${r.summary}`.toLowerCase().includes(wanted));
    count.textContent = `${shown.length} de ${rows.length}`;
    body.replaceChildren(...shown.map((row) => {
      const tr = el("tr");
      const open = el("button", "dec-open");
      open.append(el("strong", "", row.title));
      if (row.summary) open.append(el("span", "", row.summary));
      open.onclick = () => app.open(row.path);
      const state = el("button", `dec-state ${row.status}`, row.status || "—");
      state.onclick = (event) => void change(row, event);
      const cells = [el("td", "dec-id", row.id), el("td"), el("td"), el("td", "dec-date", row.date)];
      cells[1].append(open);
      cells[2].append(state);
      tr.append(...cells);
      return tr;
    }));
  }

  async function load() {
    const paths = app.notes().filter((path) => isDecision(path) && (!folder || path.startsWith(`${folder}/`)));
    const texts = await Promise.all(paths.map((path) => app.read(path).catch(() => null)));
    rows = paths.flatMap((path, i) => (texts[i] === null ? [] : [decisionOf(path, texts[i]!)]))
      .sort((a, b) => b.id.localeCompare(a.id, "es", { numeric: true }));
    const search = el("input");
    search.placeholder = "Filtrar por número, título o resumen…";
    search.oninput = () => { query = search.value; draw(); };
    const filter = el("select");
    filter.append(new Option("Todos los estados", ""), ...[...new Set(rows.map((r) => r.status).filter(Boolean))].map((s) => new Option(s, s)));
    filter.onchange = () => { status = filter.value; draw(); };
    const bar = el("div", "dec-bar");
    bar.append(search, filter, count);
    const table = el("table");
    const head = el("tr");
    head.append(...["Id", "Decisión", "Estado", "Fecha"].map((t) => el("th", "", t)));
    const thead = el("thead");
    thead.append(head);
    table.append(thead, body);
    root.replaceChildren(bar, table);
    draw();
  }
  void load();
  return root;
}
