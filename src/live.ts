// Live formatting: markup is hidden or drawn except where the cursor is.
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { EditorState, Range, StateEffect, StateField } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView } from "@codemirror/view";
import {
  BulletWidget, CalloutLabel, CheckWidget, PropertiesWidget, RuleWidget, TableWidget,
} from "./widgets";

const hide = Decoration.replace({});
const FRONTMATTER = /^---\n([\s\S]*?)\n---(?=\n|$)/;
const WIKILINK = /\[\[([^\[\]\n]+)\]\]/g;

export function liveDecorations(state: EditorState, focused: boolean): DecorationSet {
  const out: Range<Decoration>[] = [];
  const replaced: [number, number][] = []; // blocks whose inner markup must be left alone
  const doc = state.doc;
  const text = doc.toString();
  const touches = (from: number, to: number) =>
    focused && state.selection.ranges.some((r) => r.from <= to && r.to >= from);
  const lineTouched = (pos: number) => touches(doc.lineAt(pos).from, doc.lineAt(pos).to);
  const inside = (from: number) => replaced.some(([a, b]) => from >= a && from <= b);
  const lineClass = (pos: number, name: string) =>
    out.push(Decoration.line({ class: name }).range(doc.lineAt(pos).from));
  const eachLine = (from: number, to: number, run: (pos: number, first: boolean, last: boolean) => void) => {
    const first = doc.lineAt(from).number, last = doc.lineAt(to).number;
    for (let n = first; n <= last; n++) run(doc.line(n).from, n === first, n === last);
  };
  const block = (from: number, to: number, widget: PropertiesWidget | TableWidget) => {
    out.push(Decoration.replace({ widget, block: true }).range(from, to));
    replaced.push([from, to]);
  };

  const front = FRONTMATTER.exec(text);
  if (front) {
    const end = front[0].length;
    if (touches(0, end)) {
      eachLine(0, end, (pos) => lineClass(pos, "cm-codeblock"));
      replaced.push([0, end]);
    } else block(0, end, new PropertiesWidget(front[1]));
  }

  const tree = ensureSyntaxTree(state, doc.length, 100) ?? syntaxTree(state);
  tree.iterate({
    enter(node) {
      const { name, from, to } = node;
      if (name !== "Document" && inside(from)) return false;

      if (name === "Table") {
        const start = doc.lineAt(from).from, end = doc.lineAt(to).to;
        // Tables inside quotes or lists keep their source: the prefix is part of each line.
        if (start !== from || touches(start, end)) return;
        block(start, end, new TableWidget(doc.sliceString(start, end)));
        return false;
      }
      const heading = /^(?:ATX|Setext)Heading(\d)$/.exec(name);
      if (heading) { lineClass(from, `cm-h${heading[1]}`); return; }

      if (name === "Blockquote") {
        const callout = /^>\s*\[!(\w+)\][+-]?[ \t]*/.exec(doc.lineAt(from).text);
        const kind = callout?.[1].toLowerCase();
        eachLine(from, to, (pos) => lineClass(pos, kind ? `cm-quote cm-callout cm-callout-${kind}` : "cm-quote"));
        if (callout && !lineTouched(from)) {
          const start = doc.lineAt(from).from + callout[0].indexOf("[");
          const end = doc.lineAt(from).from + callout[0].length;
          out.push(Decoration.replace({ widget: new CalloutLabel(kind!) }).range(start, end));
          replaced.push([start, end - 1]);
        }
        return;
      }
      if (name === "QuoteMark") {
        if (!lineTouched(from)) out.push(hide.range(from, doc.sliceString(to, to + 1) === " " ? to + 1 : to));
        return;
      }
      if (name === "FencedCode") {
        eachLine(from, to, (pos, first, last) => lineClass(pos,
          `cm-codeblock${first ? " cm-codeblock-first" : ""}${last ? " cm-codeblock-last" : ""}`));
        if (!touches(from, to)) {
          for (const part of [...node.node.getChildren("CodeMark"), ...node.node.getChildren("CodeInfo")])
            out.push(hide.range(part.from, part.to));
        }
        return false;
      }
      if (name === "HorizontalRule") {
        if (!lineTouched(from)) out.push(Decoration.replace({ widget: new RuleWidget() }).range(from, to));
        return;
      }
      if (name === "ListMark") {
        const item = node.node.parent;
        if (item?.parent?.name !== "BulletList" || touches(from, to)) return;
        const task = item.getChild("Task");
        out.push(task ? hide.range(from, task.from) : Decoration.replace({ widget: new BulletWidget() }).range(from, to));
        return;
      }
      if (name === "TaskMarker") {
        const done = doc.sliceString(from + 1, from + 2).toLowerCase() === "x";
        if (done && to < doc.lineAt(to).to) out.push(Decoration.mark({ class: "cm-done" }).range(to + 1, doc.lineAt(to).to));
        if (!touches(from, to)) out.push(Decoration.replace({ widget: new CheckWidget(done) }).range(from, to));
        return;
      }
      if (name === "StrongEmphasis") { out.push(Decoration.mark({ class: "cm-strong" }).range(from, to)); return; }
      if (name === "InlineCode") {
        const marks = node.node.getChildren("CodeMark");
        if (marks.length === 2 && marks[0].to < marks[1].from)
          out.push(Decoration.mark({ class: "cm-inline-code" }).range(marks[0].to, marks[1].from));
        return;
      }
      if (name === "HeaderMark") {
        if (node.node.parent?.name.startsWith("ATX") && !lineTouched(from))
          out.push(hide.range(from, doc.sliceString(to, to + 1) === " " ? to + 1 : to));
        return;
      }
      if (name === "EmphasisMark" || name === "StrikethroughMark" ||
          (name === "CodeMark" && node.node.parent?.name === "InlineCode")) {
        const parent = node.node.parent!;
        if (!touches(parent.from, parent.to)) out.push(hide.range(from, to));
        return;
      }
      if (name === "Link") {
        const link = node.node;
        const marks = link.getChildren("LinkMark");
        // Without a URL this is plain brackets, such as the inside of a [[wikilink]].
        if (!link.getChild("URL") || marks.length < 2 || marks[0].to >= marks[1].from) return;
        out.push(Decoration.mark({ class: "cm-link-text" }).range(marks[0].to, marks[1].from));
        if (touches(from, to)) return;
        out.push(hide.range(marks[0].from, marks[0].to));
        out.push(hide.range(marks[1].from, to));
      }
    },
  });

  for (const match of text.matchAll(WIKILINK)) {
    const from = match.index, to = from + match[0].length;
    if (inside(from) || /Code/.test(tree.resolveInner(from, 1).name)) continue;
    const target = match[1];
    if (touches(from, to)) {
      out.push(Decoration.mark({ class: "cm-wikilink-source" }).range(from, to));
      continue;
    }
    const bar = target.indexOf("|");
    const label = from + 2 + (bar >= 0 && bar < target.length - 1 ? bar + 1 : 0);
    out.push(hide.range(from, label));
    out.push(Decoration.mark({ class: "cm-wikilink", attributes: { "data-target": target } }).range(label, to - 2));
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
