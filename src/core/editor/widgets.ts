import { EditorView, WidgetType } from "@codemirror/view";
import { cells, properties, spans } from "../../lib/markdown";

const element = (tag: string, className: string, text = "") => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

/** Clicking a drawn block puts the cursor in it, which shows its source. */
function editOnClick(node: HTMLElement, view: EditorView) {
  node.onmousedown = (event) => {
    event.preventDefault();
    view.dispatch({ selection: { anchor: view.posAtDOM(node) } });
    view.focus();
  };
}

export class TableWidget extends WidgetType {
  constructor(readonly source: string) { super(); }
  eq(other: TableWidget) { return other.source === this.source; }
  toDOM(view: EditorView) {
    const wrap = element("div", "cm-table-wrap");
    const table = document.createElement("table");
    table.className = "cm-table";
    const [head, , ...body] = this.source.split("\n");
    for (const [index, row] of [head, ...body].entries()) {
      const tr = table.insertRow();
      for (const cell of cells(row)) {
        const td = document.createElement(index === 0 ? "th" : "td");
        for (const span of spans(cell)) {
          if (span.kind === "text") td.append(span.text);
          else td.append(element("span", {
            strong: "cm-strong", em: "cm-em", code: "cm-inline-code", link: "cm-link-text", mark: "cm-highlight",
          }[span.kind], span.text));
        }
        tr.append(td);
      }
    }
    wrap.append(table);
    editOnClick(wrap, view);
    return wrap;
  }
}

export class PropertiesWidget extends WidgetType {
  constructor(readonly yaml: string) { super(); }
  eq(other: PropertiesWidget) { return other.yaml === this.yaml; }
  toDOM(view: EditorView) {
    const box = element("dl", "cm-props");
    box.append(element("h4", "", "Propiedades"));
    for (const { key, values, list } of properties(this.yaml)) {
      const row = element("div", "");
      const value = element("dd", "");
      for (const item of values) value.append(element("span", list ? "chip" : "", item));
      row.append(element("dt", "", key), value);
      box.append(row);
    }
    const wrap = element("div", "");
    wrap.append(box);
    editOnClick(wrap, view);
    return wrap;
  }
}

/** The note name above the text; editing it renames the note. */
export class TitleWidget extends WidgetType {
  constructor(readonly title: string, readonly rename: (name: string) => void) { super(); }
  eq(other: TitleWidget) { return other.title === this.title; }
  toDOM(view: EditorView) {
    // CodeMirror marks the widget itself as not editable, so the text box goes inside.
    const wrap = element("div", "");
    const box = element("div", "cm-title", this.title);
    wrap.append(box);
    box.contentEditable = "plaintext-only";
    box.spellcheck = false;
    box.onkeydown = (event) => {
      if (event.key === "Escape") box.textContent = this.title;
      if (event.key !== "Enter" && event.key !== "Escape") return;
      event.preventDefault();
      view.focus();
    };
    box.onblur = () => {
      const name = (box.textContent ?? "").trim();
      box.textContent = this.title; // the new name comes back with the renamed note
      if (name && name !== this.title) this.rename(name);
    };
    return wrap;
  }
  ignoreEvent() { return true; }
}

export class ImageWidget extends WidgetType {
  constructor(readonly target: string, readonly url: Promise<string>, readonly width: number | null) { super(); }
  eq(other: ImageWidget) { return other.target === this.target && other.url === this.url && other.width === this.width; }
  toDOM(view: EditorView) {
    const image = document.createElement("img");
    image.className = "cm-image";
    image.alt = this.target;
    if (this.width) image.width = this.width;
    image.onload = () => view.requestMeasure();
    this.url.then((url) => (image.src = url), () => (image.alt = `No se pudo leer ${this.target}`));
    return image;
  }
}

export class BulletWidget extends WidgetType {
  eq() { return true; }
  toDOM() { return element("span", "cm-bullet", "•"); }
}

export class RuleWidget extends WidgetType {
  eq() { return true; }
  toDOM() { return element("span", "cm-hr"); }
}

export class CalloutLabel extends WidgetType {
  constructor(readonly kind: string) { super(); }
  eq(other: CalloutLabel) { return other.kind === this.kind; }
  toDOM() { return element("span", "cm-callout-label", this.kind); }
}

export class CheckWidget extends WidgetType {
  constructor(readonly done: boolean) { super(); }
  eq(other: CheckWidget) { return other.done === this.done; }
  toDOM(view: EditorView) {
    const box = document.createElement("input");
    box.type = "checkbox";
    box.className = "cm-check";
    box.checked = this.done;
    box.onmousedown = (event) => {
      event.preventDefault();
      const at = view.posAtDOM(box);
      view.dispatch({ changes: { from: at + 1, to: at + 2, insert: this.done ? " " : "x" } });
    };
    return box;
  }
  ignoreEvent() { return true; }
}
