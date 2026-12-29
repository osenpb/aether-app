import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { HighlightStyle, LanguageDescription, syntaxHighlighting } from "@codemirror/language";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { search, searchKeymap } from "@codemirror/search";
import { Facet, EditorState, Extension } from "@codemirror/state";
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
  /** Saves a picture and returns what to write for it, or null. */
  attach(file: File): Promise<string | null>;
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

function insertPictures(event: Event, data: DataTransfer | null, view: EditorView, hooks: NoteHooks, at: number) {
  const files = [...(data?.files ?? [])].filter((file) => file.type.startsWith("image/"));
  // Text copied from a document may bring a picture of itself along: then the text wins.
  if (!files.length || data?.getData("text/plain")) return false;
  event.preventDefault();
  // Positions follow what is typed while the picture is being saved.
  const marker = { at };
  void (async () => {
    for (const file of files) {
      const embed = await hooks.attach(file);
      if (!embed) continue;
      // Another note may be on screen by now: the file is saved, but nothing is written there.
      if (!view.dom.isConnected || view.state.facet(owner) !== hooks) return;
      const position = Math.min(marker.at, view.state.doc.length);
      const line = view.state.doc.lineAt(position);
      const insert = `${position > line.from ? "\n" : ""}${embed}\n`;
      view.dispatch({ changes: { from: position, insert }, selection: { anchor: position + insert.length }, userEvent: "input.paste" });
      marker.at = position + insert.length;
    }
  })();
  return true;
}

const owner = Facet.define<NoteHooks, NoteHooks | null>({ combine: (values) => values[0] ?? null });

export function noteState(title: string, doc: string, hooks: NoteHooks, features: Features) {
  const widget = new TitleWidget(title, hooks.rename);
  const heading = Decoration.set([Decoration.widget({ widget, block: true, side: -1 }).range(0)]);
  return EditorState.create({
    doc,
    extensions: [
      history(),
      owner.of(hooks),
      EditorView.domEventHandlers({
        paste: (event, view) => insertPictures(event, event.clipboardData, view, hooks, view.state.selection.main.head),
        drop: (event, view) => insertPictures(event, event.dataTransfer, view, hooks,
          view.posAtCoords({ x: event.clientX, y: event.clientY }) ?? view.state.selection.main.head),
      }),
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
