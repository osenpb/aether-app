// The control that shows and edits one property of one row.
import { Field, labelOf, Row, valuesOf } from "./config";
import { el } from "./dom";

export interface FieldHost {
  set(row: Row, key: string, value: string | string[] | boolean): void;
  pill(value: string): HTMLElement;
  colorMenu(event: MouseEvent, value: string): void;
}

/** Saved on leaving the field, so half-typed values never reach the file. */
function textInput(type: string, value: string, save: (value: string) => void) {
  const input = el("input", `value ${type}`);
  input.type = type;
  input.value = value;
  input.onblur = () => { if (input.value.trim() !== value) save(input.value.trim()); };
  input.onkeydown = (event) => { if (event.key === "Enter") input.blur(); };
  return input;
}

export function editor(field: Field, row: Row, host: FieldHost): HTMLElement {
  const values = valuesOf(row, field.key);
  const first = values[0] ?? "";
  const save = (value: string | string[] | boolean) => host.set(row, field.key, value);

  switch (field.kind) {
    case "casilla": {
      const input = el("input", "box");
      input.type = "checkbox";
      input.checked = first === "true";
      input.onchange = () => save(input.checked);
      return input;
    }
    case "estrellas": {
      const box = el("div", "stars");
      const rating = Number(first) || 0;
      for (let n = 1; n <= 5; n++) {
        const star = el("button", n <= rating ? "on" : "", "★");
        star.title = `${n} de 5`;
        // Clicking the current rating clears it.
        star.onclick = () => save(n === rating ? "" : String(n));
        box.append(star);
      }
      return box;
    }
    case "etiquetas": {
      const box = el("div", "tags");
      for (const tag of values) {
        const chip = host.pill(tag);
        const remove = el("button", "remove", "×");
        remove.title = "Quitar";
        remove.onclick = () => save(values.filter((t) => t !== tag));
        chip.append(remove);
        chip.oncontextmenu = (event) => host.colorMenu(event, tag);
        box.append(chip);
      }
      const input = el("input", "add-tag");
      input.placeholder = "+";
      input.onkeydown = (event) => {
        if (event.key !== "Enter") return;
        // An Obsidian tag cannot hold spaces or start with #.
        const tag = input.value.trim().replace(/^#/, "").replace(/\s+/g, "-");
        if (tag && !values.includes(tag)) save([...values, tag]);
      };
      box.append(input);
      return box;
    }
    case "fecha":
      return textInput("date", /^\d{4}-\d{2}-\d{2}/.test(first) ? first.slice(0, 10) : "", save);
    case "número":
      return textInput("number", first, save);
    default:
      return textInput("text", first, save);
  }
}

/** How a property reads on a card; null when it has nothing to say. */
export function summary(field: Field, row: Row, host: FieldHost): HTMLElement | null {
  const values = valuesOf(row, field.key);
  const first = values[0] ?? "";
  if (!first) return null;
  if (field.kind === "casilla") return first === "true" ? el("small", "flag", `✓ ${labelOf(field.key)}`) : null;
  if (field.kind === "estrellas") return el("small", "rating", "★".repeat(Math.min(5, Number(first) || 0)));
  if (field.kind === "etiquetas") {
    const tags = el("div", "tags");
    tags.append(...values.map((tag) => host.pill(tag)));
    return tags;
  }
  return el("small", "", values.join(", "));
}
