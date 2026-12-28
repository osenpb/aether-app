import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { search, searchKeymap } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import { Decoration, EditorView, keymap } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { images, livePreview } from "./live";
import { TitleWidget } from "./widgets";

// Sizes and colours of blocks come from line classes; this only styles the text runs.
const style = HighlightStyle.define([
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: t.url, color: "var(--link)" },
  { tag: [t.processingInstruction, t.meta], color: "var(--faint)" },
]);

export interface NoteHooks {
  onChange(state: EditorState, edited: boolean): void;
  openLink(target: string): void;
  openTag(tag: string): void;
  image(target: string): Promise<string> | null;
  rename(name: string): void;
}

export function noteState(title: string, doc: string, hooks: NoteHooks) {
  const widget = new TitleWidget(title, hooks.rename);
  const heading = Decoration.set([Decoration.widget({ widget, block: true, side: -1 }).range(0)]);
  return EditorState.create({
    doc,
    extensions: [
      history(),
      search(),
      keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
      markdown({ base: markdownLanguage }),
      syntaxHighlighting(style),
      EditorView.decorations.of(heading),
      images.of(hooks.image),
      livePreview(hooks.openLink, hooks.openTag),
      EditorView.lineWrapping,
      EditorView.theme({}, { dark: true }),
      EditorView.updateListener.of((u) => {
        if (u.docChanged || u.selectionSet) hooks.onChange(u.state, u.docChanged);
      }),
    ],
  });
}
