import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { HighlightStyle, LanguageDescription, syntaxHighlighting } from "@codemirror/language";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { search, searchKeymap } from "@codemirror/search";
import { EditorState, Extension } from "@codemirror/state";
import { Decoration, EditorView, keymap } from "@codemirror/view";
import { slashMenu } from "./slash";
import { tags as t } from "@lezer/highlight";
import { DrawFooter, noteFooter } from "./footer";
import { blockRenderers, DrawBlock, images, livePreview } from "./live";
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
  footer: DrawFooter;
}

/** What settings and plugins change about the editor. */
export interface Features {
  spellcheck: boolean;
  showTitle: boolean;
  codeLanguages: LanguageDescription[];
  editor: Extension[];
  blocks: Record<string, DrawBlock>;
}
export const NO_FEATURES: Features = { spellcheck: false, showTitle: true, codeLanguages: [], editor: [], blocks: {} };

export function noteState(title: string, doc: string, hooks: NoteHooks, features: Features) {
  const widget = new TitleWidget(title, hooks.rename);
  const heading = Decoration.set([Decoration.widget({ widget, block: true, side: -1 }).range(0)]);
  return EditorState.create({
    doc,
    extensions: [
      history(),
      search(),
      slashMenu,
      keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
      markdown({ base: markdownLanguage, codeLanguages: features.codeLanguages }),
      syntaxHighlighting(style),
      features.showTitle ? EditorView.decorations.of(heading) : [],
      EditorView.contentAttributes.of({ spellcheck: String(features.spellcheck) }),
      features.editor,
      blockRenderers.of(features.blocks),
      noteFooter(hooks.footer),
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
