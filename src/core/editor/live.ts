// Live formatting: markup is hidden or drawn except where the cursor is.
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { EditorState, Facet, Range, StateEffect, StateField } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { indexLists } from "../../lib/toc";
import { IndexCard } from "./index-card";
import {
  BulletWidget, CalloutLabel, CheckWidget, ImageWidget, PropertiesWidget, RuleWidget, TableWidget,
} from "./widgets";

const hide = Decoration.replace({});
const FRONTMATTER = /^---\n([\s\S]*?)\n---(?=\n|$)/;
const WIKILINK = /(!?)\[\[([^\[\]\n]+)\]\]/g;
const MARKDOWN_IMAGE = /!\[([^\]\n]*)\]\(<?([^)\n>]+?)>?\)/g;
const HIGHLIGHT = /==(?=[^\s=])([^\n]*?[^\s=])==/g;
const TAG = /(?<=^|\s)#([\p{L}\p{N}_\/-]*[\p{L}_\/-][\p{L}\p{N}_\/-]*)/gmu;

/** Draws a fenced block for a plugin; `update` rewrites what is between its fences. */
export type DrawBlock = (source: string, update: (source: string) => void) => HTMLElement;
export const blockRenderers = Facet.define<Record<string, DrawBlock>, Record<string, DrawBlock>>({
  combine: (values) => Object.assign({}, ...values),
});

class PluginBlock extends WidgetType {
  constructor(readonly language: string, readonly source: string, readonly draw: DrawBlock) { super(); }
  eq(other: PluginBlock) {
    return other.language === this.language && other.source === this.source && other.draw === this.draw;
  }
  toDOM(view: EditorView) {
    const wrap = document.createElement("div");
    wrap.className = "cm-plugin-block";
    const update = (source: string) => {
      // Found again at the time of writing: the block may have moved.
      const first = view.state.doc.lineAt(view.posAtDOM(wrap)).number;
      for (let n = first + 1; n <= view.state.doc.lines; n++) {
        const line = view.state.doc.line(n);
        if (!/^\s*(```|~~~)\s*$/.test(line.text)) continue;
        const from = view.state.doc.line(first).to + 1;
        view.dispatch({ changes: { from: Math.min(from, line.from), to: line.from, insert: `${source}\n` } });
        return;
      }
    };
    wrap.append(this.draw(this.source, update));
    if (this.language === "mermaid" || this.language === "d2") {
      const button = document.createElement("button");
      button.className = "cm-source";
      button.textContent = "Editar";
      button.onclick = () => {
        const first = view.state.doc.lineAt(view.posAtDOM(wrap));
        view.dispatch({ selection: { anchor: Math.min(first.to + 1, view.state.doc.length) } });
        view.focus();
      };
      wrap.append(button);
    }
    // A diagram arrives later than the block: the editor has to measure it again.
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => view.requestMeasure()).observe(wrap);
    return wrap;
  }
  ignoreEvent() { return true; }
}

/** Where the image of an embed comes from; null if the vault does not have it. */
export const images = Facet.define<(target: string) => Promise<string> | null, (target: string) => Promise<string> | null>({
  combine: (values) => values[0] ?? (() => null),
});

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
  const block = (from: number, to: number, widget: WidgetType) => {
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

  for (const list of indexLists(text)) {
    const start = doc.line(list.first).from, end = doc.line(list.last).to;
    // As with plugin blocks, only a cursor strictly inside shows the source.
    if (focused && state.selection.ranges.some((r) => r.from < end && r.to > start)) continue;
    if (!inside(start)) block(start, end, new IndexCard(list.items));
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
        const info = node.node.getChild("CodeInfo");
        const language = info ? doc.sliceString(info.from, info.to).trim() : "";
        const draw = state.facet(blockRenderers)[language];
        const start = doc.lineAt(from).from, end = doc.lineAt(to).to;
        const closed = doc.lineAt(to).number > doc.lineAt(from).number && /^\s*(```|~~~)\s*$/.test(doc.lineAt(to).text);
        // Only a cursor inside shows the source: it rests on the edge when a note opens.
        const within = focused && state.selection.ranges.some((r) => r.from < end && r.to > start);
        if (draw && closed && start === from && !within) {
          const first = doc.lineAt(from).number + 1, last = doc.lineAt(to).number - 1;
          const source = first <= last ? doc.sliceString(doc.line(first).from, doc.line(last).to) : "";
          block(start, end, new PluginBlock(language, source, draw));
          return false;
        }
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
      // An address written on its own, or between angle brackets.
      if (name === "URL" && !/^(Link|Image|LinkReference)$/.test(node.node.parent?.name ?? "")) {
        const attributes = touches(from, to) ? undefined : { "data-url": doc.sliceString(from, to) };
        out.push(Decoration.mark({ class: "cm-link-text", attributes }).range(from, to));
        return;
      }
      if (name === "Link") {
        const link = node.node;
        const marks = link.getChildren("LinkMark");
        // Without a URL this is plain brackets, such as the inside of a [[wikilink]].
        if (!link.getChild("URL") || marks.length < 2 || marks[0].to >= marks[1].from) return;
        const editing = touches(from, to);
        const url = link.getChild("URL")!;
        // While its markup is on screen a click places the cursor; otherwise it follows.
        const attributes = editing ? undefined : { "data-url": doc.sliceString(url.from, url.to) };
        out.push(Decoration.mark({ class: "cm-link-text", attributes }).range(marks[0].to, marks[1].from));
        if (editing) return;
        out.push(hide.range(marks[0].from, marks[0].to));
        out.push(hide.range(marks[1].from, to));
      }
    },
  });

  // With a grammar inside a fence the node at `pos` is Java, say: look upwards too.
  const inCode = (pos: number) => {
    for (let node: SyntaxNode | null = tree.resolveInner(pos, 1); node; node = node.parent)
      if (/Code/.test(node.name)) return true;
    return false;
  };
  const image = (from: number, to: number, target: string, size: string | undefined) => {
    const url = state.facet(images)(target);
    if (!url) return false;
    const widget = new ImageWidget(target, url, /^\d+/.test(size ?? "") ? parseInt(size!) : null);
    if (touches(from, to)) out.push(Decoration.widget({ widget, side: 1 }).range(to));
    else out.push(Decoration.replace({ widget }).range(from, to));
    return true;
  };

  for (const match of text.matchAll(WIKILINK)) {
    const from = match.index, to = from + match[0].length;
    if (inside(from) || inCode(from)) continue;
    const embed = match[1].length;
    const target = match[2];
    const [file, size] = target.split(/\\?\|/);
    if (embed && image(from, to, file.trim(), size)) continue;
    if (touches(from, to)) {
      out.push(Decoration.mark({ class: "cm-wikilink-source" }).range(from, to));
      continue;
    }
    const bar = target.indexOf("|");
    const label = from + embed + 2 + (bar >= 0 && bar < target.length - 1 ? bar + 1 : 0);
    out.push(hide.range(from, label));
    out.push(Decoration.mark({ class: "cm-wikilink", attributes: { "data-target": target } }).range(label, to - 2));
    out.push(hide.range(to - 2, to));
  }

  for (const match of text.matchAll(MARKDOWN_IMAGE)) {
    const from = match.index;
    if (inside(from) || inCode(from)) continue;
    let target = match[2];
    try { target = decodeURIComponent(target); } catch { /* a literal % in the name */ }
    image(from, from + match[0].length, target, match[1].split("|")[1]);
  }

  for (const match of text.matchAll(HIGHLIGHT)) {
    const from = match.index, to = from + match[0].length;
    if (inside(from) || inCode(from)) continue;
    out.push(Decoration.mark({ class: "cm-highlight" }).range(from + 2, to - 2));
    if (!touches(from, to)) out.push(hide.range(from, from + 2), hide.range(to - 2, to));
  }

  for (const match of text.matchAll(TAG)) {
    const from = match.index;
    if (inside(from) || inCode(from)) continue;
    out.push(Decoration.mark({ class: "cm-tag", attributes: { "data-tag": match[0] } }).range(from, from + match[0].length));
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

export function livePreview(openLink: (target: string) => void, openTag: (tag: string) => void) {
  return [
    liveField,
    EditorView.focusChangeEffect.of((_, focusing) => setFocus.of(focusing)),
    EditorView.domEventHandlers({
      mousedown(event) {
        const link = (event.target as HTMLElement).closest<HTMLElement>(".cm-wikilink, .cm-tag, [data-url]");
        if (!link || event.button !== 0) return false;
        event.preventDefault();
        if (link.dataset.tag) openTag(link.dataset.tag);
        else openLink(link.dataset.url ?? link.dataset.target!);
        return true;
      },
    }),
  ];
}
