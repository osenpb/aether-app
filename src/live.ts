// Live formatting: markup is hidden except where the cursor is.
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { EditorState, Range, StateEffect, StateField } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, WidgetType } from "@codemirror/view";

/** Splits a table row into cells; `\|` is a literal pipe. */
export function cells(row: string): string[] {
  const inner = row.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  return inner.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

const plain = (cell: string) =>
  cell.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\*\*|`/g, "");

class TableWidget extends WidgetType {
  constructor(readonly source: string) { super(); }
  eq(other: TableWidget) { return other.source === this.source; }
  toDOM(view: EditorView) {
    const table = document.createElement("table");
    table.className = "cm-table";
    const [head, , ...body] = this.source.split("\n");
    for (const [index, row] of [head, ...body].entries()) {
      const tr = table.insertRow();
      for (const cell of cells(row)) {
        const td = document.createElement(index === 0 ? "th" : "td");
        td.textContent = plain(cell);
        tr.append(td);
      }
    }
    table.onmousedown = (event) => {
      event.preventDefault();
      view.dispatch({ selection: { anchor: view.posAtDOM(table) } });
      view.focus();
    };
    return table;
  }
}

const hide = Decoration.replace({});

export function liveDecorations(state: EditorState, focused: boolean): DecorationSet {
  const out: Range<Decoration>[] = [];
  const tables: [number, number][] = [];
  const touches = (from: number, to: number) =>
    focused && state.selection.ranges.some((r) => r.from <= to && r.to >= from);
  const lineTouched = (pos: number) => {
    const line = state.doc.lineAt(pos);
    return touches(line.from, line.to);
  };
  const tree = ensureSyntaxTree(state, state.doc.length, 100) ?? syntaxTree(state);

  tree.iterate({
    enter(node) {
      const { name, from, to } = node;
      if (name === "Table") {
        const start = state.doc.lineAt(from).from;
        const end = state.doc.lineAt(to).to;
        // Tables inside quotes or lists keep their source: the prefix is part of each line.
        if (start !== from || touches(start, end)) return;
        const widget = new TableWidget(state.doc.sliceString(start, end));
        out.push(Decoration.replace({ widget, block: true }).range(start, end));
        tables.push([start, end]);
        return false;
      }
      if (name === "HeaderMark") {
        if (node.node.parent?.name.startsWith("ATX") && !lineTouched(from)) {
          const end = state.doc.sliceString(to, to + 1) === " " ? to + 1 : to;
          out.push(hide.range(from, end));
        }
        return;
      }
      if (name === "EmphasisMark" || name === "StrikethroughMark" ||
          (name === "CodeMark" && node.node.parent?.name === "InlineCode")) {
        const parent = node.node.parent!;
        if (!touches(parent.from, parent.to)) out.push(hide.range(from, to));
        return;
      }
      if (name === "Link" && !touches(from, to)) {
        const link = node.node;
        const marks = link.getChildren("LinkMark");
        // Without a URL this is plain brackets, such as the inside of a [[wikilink]].
        if (!link.getChild("URL") || marks.length < 2) return;
        out.push(hide.range(marks[0].from, marks[0].to));
        out.push(hide.range(marks[1].from, to));
      }
    },
  });

  const text = state.doc.toString();
  for (const match of text.matchAll(/\[\[([^\[\]\n]+)\]\]/g)) {
    const from = match.index;
    const to = from + match[0].length;
    if (tables.some(([a, b]) => from >= a && to <= b)) continue;
    if (/Code/.test(tree.resolveInner(from, 1).name)) continue;
    const target = match[1];
    const attributes = { "data-target": target };
    if (touches(from, to)) {
      out.push(Decoration.mark({ class: "cm-wikilink-source" }).range(from, to));
      continue;
    }
    const bar = target.indexOf("|");
    const label = from + 2 + (bar >= 0 && bar < target.length - 1 ? bar + 1 : 0);
    out.push(hide.range(from, label));
    out.push(Decoration.mark({ class: "cm-wikilink", attributes }).range(label, to - 2));
    out.push(hide.range(to - 2, to));
  }
  return Decoration.set(out, true);
}

const setFocus = StateEffect.define<boolean>();

const liveField = StateField.define<{ focused: boolean; set: DecorationSet }>({
  create: (state) => ({ focused: false, set: liveDecorations(state, false) }),
  update(value, tr) {
    let focused = value.focused;
    for (const effect of tr.effects) if (effect.is(setFocus)) focused = effect.value;
    const same = !tr.docChanged && !tr.selection && focused === value.focused &&
      syntaxTree(tr.startState) === syntaxTree(tr.state);
    return same ? value : { focused, set: liveDecorations(tr.state, focused) };
  },
  provide: (field) => EditorView.decorations.from(field, (value) => value.set),
});

export function livePreview(openLink: (target: string) => void) {
  return [
    liveField,
    EditorView.focusChangeEffect.of((_, focusing) => setFocus.of(focusing)),
    EditorView.domEventHandlers({
      mousedown(event) {
        const link = (event.target as HTMLElement).closest<HTMLElement>(".cm-wikilink");
        if (!link || event.button !== 0) return false;
        event.preventDefault();
        openLink(link.dataset.target!);
        return true;
      },
    }),
  ];
}
