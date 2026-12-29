// A month in its own window; the chosen day lists what it holds.
import type { AppAccess } from "../../core/plugins/api";
import { datedItems, DayItem, monthDays } from "../../lib/calendar";
import { isTemplate } from "../../lib/templates";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
const button = (className: string, text: string, run: () => void) => {
  const node = el("button", className, text);
  node.onclick = run;
  return node;
};
const key = (date: Date) => date.toLocaleDateString("sv");

export async function showCalendar(app: AppAccess) {
  if (document.querySelector("dialog.cal")) return;
  const dialog = el("dialog", "cal");
  dialog.append(el("p", "cal-loading", "Leyendo tus notas…"));
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();

  const paths = app.notes().filter((path) => !isTemplate(path));
  const texts = await Promise.all(paths.map((path) => app.read(path).catch(() => "")));
  const days = new Map<string, DayItem[]>();
  paths.forEach((path, i) => datedItems(path, texts[i], days));

  const today = new Date();
  let chosen = today, month = new Date(today.getFullYear(), today.getMonth(), 1);
  const move = (by: number) => {
    month = new Date(month.getFullYear(), month.getMonth() + by, 1);
    draw();
  };
  const go = (run: () => void) => {
    dialog.close();
    run();
  };

  function draw() {
    const head = el("div", "cal-head");
    const title = month.toLocaleDateString("es", { month: "long", year: "numeric" });
    head.append(
      el("h3", "", title),
      button("", "‹", () => move(-1)),
      button("", "Hoy", () => { chosen = today; month = new Date(today.getFullYear(), today.getMonth(), 1); draw(); }),
      button("", "›", () => move(1)),
      button("cal-close", "Cerrar", () => dialog.close()),
    );
    const grid = el("div", "cal-grid");
    grid.append(...["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((name) => el("span", "cal-name", name)));
    for (const date of monthDays(month.getFullYear(), month.getMonth())) {
      const items = days.get(key(date)) ?? [];
      const cell = button("cal-day", "", () => { chosen = date; draw(); });
      cell.classList.toggle("other", date.getMonth() !== month.getMonth());
      cell.classList.toggle("today", key(date) === key(today));
      cell.classList.toggle("chosen", key(date) === key(chosen));
      cell.dataset.date = key(date);
      cell.append(el("b", "", String(date.getDate())), ...items.slice(0, 2).map((item) => el("span", item.kind, item.label)));
      if (items.length > 2) cell.append(el("small", "", `+${items.length - 2} más`));
      grid.append(cell);
    }
    const list = el("div", "cal-list");
    const items = days.get(key(chosen)) ?? [];
    list.append(el("h4", "", chosen.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })));
    list.append(...items.map((item) => {
      const row = button(`cal-item ${item.kind}`, item.label, () => go(() => app.open(item.path)));
      row.append(el("small", "", item.kind === "note" ? "nota" : item.kind === "done" ? "hecha" : "tarea"));
      return row;
    }));
    if (!items.length) list.append(el("p", "", "Nada para este día."));
    list.append(button("cal-log", "Abrir la bitácora de este día", () => go(() => app.openDay(chosen))));
    dialog.replaceChildren(head, grid, list);
  }
  draw();
}
