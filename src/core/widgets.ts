import { EditorView, WidgetType } from "@codemirror/view";
import { cells, properties, spans } from "../lib/markdown";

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
            strong: "cm-strong", em: "cm-em", code: "cm-inline-code", link: "cm-link-text",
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

export class TitleWidget extends WidgetType {
  constructor(readonly title: string) { super(); }
  eq(other: TitleWidget) { return other.title === this.title; }
  toDOM() { return element("div", "cm-title", this.title); }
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
