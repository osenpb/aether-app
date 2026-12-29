// A review session in its own window: question, answer, how it went.
import type { AppAccess } from "../../core/plugins/api";
import { Card, cardsOf, Grade, isDue, schedule } from "../../lib/cards";
import { noteName } from "../../lib/links";
import { isTemplate } from "../../lib/templates";
import { isRight, mask } from "../../lib/vocabulary";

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

export async function review(app: AppAccess) {
  if (document.querySelector("dialog.study")) return;
  const dialog = el("dialog", "study");
  dialog.append(el("p", "study-empty", "Buscando tarjetas…"));
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();

  const paths = app.notes().filter((path) => !isTemplate(path));
  const texts = await Promise.all(paths.map((path) => app.read(path).catch(() => "")));
  const all = paths.flatMap((path, i) => cardsOf(path, texts[i]));
  const folders = [...new Set(all.map((card) => card.path.split("/").slice(0, -1).join("/")))].sort();
  let queue: Card[] = [], done = 0, shown = false, folder = "", typed = "";

  const start = () => {
    const today = new Date(), history = app.reviews();
    queue = all.filter((card) => (!folder || card.path === folder || card.path.startsWith(`${folder}/`)) && isDue(history[card.id], today));
    done = 0;
    shown = false;
    typed = "";
    draw();
  };
  const grade = (value: Grade) => {
    const card = queue.shift()!;
    app.saveReview(card.id, schedule(app.reviews()[card.id], value, new Date()));
    // A card that was not known comes back before the session ends.
    if (value === "again") queue.push(card);
    else done++;
    shown = false;
    typed = "";
    draw();
  };
  const reveal = () => { shown = true; draw(); };

  function draw() {
    const head = el("div", "study-head");
    const select = el("select");
    select.append(new Option("Todas las carpetas", ""), ...folders.filter(Boolean).map((f) => new Option(f, f)));
    select.value = folder;
    select.onchange = () => { folder = select.value; start(); };
    head.append(select, el("span", "", `${done} hechas · ${queue.length} pendientes`), button("study-close", "Cerrar", () => dialog.close()));

    const card = queue[0];
    if (!card) {
      const message = !all.length ? "No hay tarjetas todavía. Escribe en una nota:  Pregunta :: Respuesta"
        : done ? "Repaso terminado. Las tarjetas volverán cuando toque." : "No hay tarjetas pendientes por hoy.";
      dialog.replaceChildren(head, el("p", "study-empty", message));
      return;
    }
    const body = el("div", "study-card");
    if (card.type) body.append(el("small", "study-kind", "¿Qué palabra es?"));
    // A definition may use the word it defines.
    const question = card.type && !shown ? mask(card.question, card.answer) || card.question : card.question;
    body.append(el("p", "study-question", question));
    // The example helps recall, as long as it does not give the word away.
    const hint = card.example && (card.type ? mask(card.example, card.answer) : card.example);
    const example = shown ? card.example : card.type ? hint : "";
    if (example) body.append(el("p", "study-example", example));
    let input: HTMLInputElement | null = null;
    if (card.type && !shown) {
      input = el("input", "study-input");
      input.placeholder = "Escríbela en inglés";
      input.spellcheck = false;
      input.autocomplete = "off";
      input.oninput = () => (typed = input!.value);
      input.onkeydown = (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        reveal();
      };
      body.append(input);
    }
    const actions = el("div", "study-actions");
    if (shown) {
      body.append(el("p", "study-answer", card.answer));
      if (card.type) {
        const right = isRight(typed, card.answer);
        body.append(el("p", `study-verdict ${right ? "right" : "wrong"}`, right ? "✓ Correcto" : typed.trim() ? `✗ Escribiste «${typed.trim()}»` : "No la escribiste"));
      }
      actions.append(
        button("again", "1 · Otra vez", () => grade("again")),
        button("good", "2 · Bien", () => grade("good")),
        button("easy", "3 · Fácil", () => grade("easy")),
      );
    } else actions.append(button("reveal", card.type ? "Comprobar  (Enter)" : "Mostrar respuesta  (Espacio)", reveal));
    const source = button("study-source", noteName(card.path), () => { dialog.close(); app.open(card.path); });
    dialog.replaceChildren(head, body, source, actions);
    const suggested = card.type && !isRight(typed, card.answer) ? ".again" : ".good";
    (input ?? actions.querySelector<HTMLElement>(shown ? suggested : ".reveal")!).focus();
  }

  dialog.onkeydown = (event) => {
    const value = ({ "1": "again", "2": "good", "3": "easy" } as const)[event.key as "1"];
    if (shown && value && queue.length) grade(value);
  };
  start();
}
