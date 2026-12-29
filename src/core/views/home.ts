// The start page: where you left off, what changed lately and what is left to do.
import { noteName } from "../../lib/links";
import { parent } from "../../lib/names";
import { excerpt, openTasks } from "../../lib/recent";
import logo from "../../../assets/logo.svg";
import { el } from "../dom";

export interface HomeHost {
  recent(): string[];
  read(path: string): Promise<string>;
  open(path: string): void;
  actions(): { label: string; run(): void }[];
}

const folderOf = (path: string) => parent(path).split("/").map((p) => p.replace(/^\d{1,3}\s*[-.]\s+/, "")).join(" / ") || "Vault";

export function createHome(host: HomeHost) {
  return function home(message: string): HTMLElement {
    const root = el("div", "home");
    const inner = el("div", "home-inner");
    const head = el("header");
    const image = el("img");
    image.src = logo;
    image.alt = "";
    const now = new Date();
    const greeting = now.getHours() < 12 ? "Buenos días" : now.getHours() < 19 ? "Buenas tardes" : "Buenas noches";
    const title = el("div");
    title.append(el("h1", "", greeting), el("p", "", now.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })));
    head.append(image, title);
    const actions = el("div", "home-actions");
    for (const action of host.actions()) {
      const button = el("button", "", action.label);
      button.onclick = action.run;
      actions.append(button);
    }
    const body = el("div", "home-body");
    inner.append(head, actions, body);
    if (message !== "Elige una nota") inner.append(el("p", "home-message", message));
    root.append(inner);
    void fill(body);
    return root;
  };

  async function fill(body: HTMLElement) {
    const paths = host.recent().slice(0, 7);
    const texts = await Promise.all(paths.map((path) => host.read(path).catch(() => null)));
    const notes = paths.flatMap((path, i) => (texts[i] === null ? [] : [{ path, text: texts[i]! }]));
    if (!notes.length) {
      body.append(el("p", "home-message", "Abre una nota con Ctrl+K y aparecerá aquí."));
      return;
    }
    const card = (note: { path: string; text: string }, className: string, label = "") => {
      const button = el("button", className);
      if (label) button.append(el("em", "", label));
      button.append(el("strong", "", noteName(note.path)), el("span", "", excerpt(note.text)), el("small", "", folderOf(note.path)));
      button.onclick = () => host.open(note.path);
      return button;
    };
    const [last, ...rest] = notes;
    const columns = el("div", "home-columns");
    const recent = el("section");
    const grid = el("div", "home-grid");
    grid.append(...rest.map((note) => card(note, "home-card")));
    recent.append(el("h4", "", "Recientes"), grid);
    columns.append(recent);
    const tasks = notes.flatMap((note) => openTasks(note.text).map((task) => ({ task, path: note.path }))).slice(0, 8);
    if (tasks.length) {
      const pending = el("section");
      pending.append(el("h4", "", "Pendiente en tus notas recientes"), ...tasks.map(({ task, path }) => {
        const row = el("button", "home-task");
        row.append(el("i"), el("span", "", task.replace(/[*_`]|\[\[|\]\]/g, "")));
        row.title = noteName(path);
        row.onclick = () => host.open(path);
        return row;
      }));
      columns.append(pending);
    }
    body.append(card(last, "home-resume", "Seguir donde lo dejaste"), columns);
  }
}
