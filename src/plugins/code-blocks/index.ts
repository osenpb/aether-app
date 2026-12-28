import { HighlightStyle, syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { EditorState, Range } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import type { ActivatePlugin } from "../../core/plugins/api";
import { languages } from "./languages";
import "./style.css";

const colors = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword], color: "var(--syntax-keyword)" },
  { tag: [t.string, t.special(t.string)], color: "var(--syntax-string)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--syntax-number)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--syntax-comment)", fontStyle: "italic" },
  { tag: [t.typeName, t.className, t.namespace], color: "var(--syntax-type)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.variableName)], color: "var(--syntax-function)" },
  { tag: [t.propertyName, t.attributeName, t.tagName], color: "var(--syntax-property)" },
  { tag: [t.variableName, t.operator, t.punctuation], color: "var(--reading)" },
]);

/** Numbers each line of code, leaving out the two fences. */
export function lineNumbers(state: EditorState): DecorationSet {
  const out: Range<Decoration>[] = [];
  syntaxTree(state).iterate({
    enter(node) {
      if (node.name !== "FencedCode") return;
      const first = state.doc.lineAt(node.from).number;
      let last = state.doc.lineAt(node.to).number;
      if (last > first && /^\s*(```|~~~)\s*$/.test(state.doc.line(last).text)) last--;
      for (let n = first + 1; n <= last; n++)
        out.push(Decoration.line({ attributes: { "data-line": String(n - first) } }).range(state.doc.line(n).from));
      return false;
    },
  });
  return Decoration.set(out);
}

const numbering = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) { this.decorations = lineNumbers(view.state); }
    update(u: ViewUpdate) {
      if (u.docChanged || syntaxTree(u.startState) !== syntaxTree(u.state)) this.decorations = lineNumbers(u.state);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

export const activate: ActivatePlugin = (options) => ({
  codeLanguages: languages,
  editor: [syntaxHighlighting(colors), options.numbers ? numbering : []],
});
