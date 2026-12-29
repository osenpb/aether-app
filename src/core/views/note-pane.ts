// The middle of the window: the editor or the start screen, plus save state and counters.
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { isDrawing } from "../../lib/excalidraw";
import { noteName } from "../../lib/links";
import { format, samePlace } from "../../lib/format";
import { headings } from "../../lib/outline";
import { headingLine } from "../../lib/toc";
import { drawingViewer } from "../drawing/viewer";
import { SaveState } from "../../lib/saver";
import { byId, el } from "../dom";
import { Features, NO_FEATURES, NoteHooks, noteState } from "../editor/editor";
import type { DrawBlock } from "../editor/live";
import type { AppAccess, RenderBlock } from "../plugins/api";

export type PaneFeatures = Omit<Features, "blocks"> & { blocks: Record<string, RenderBlock> };

export interface PaneActions {
  app: AppAccess;
  edit(path: string, text: string): void;
  openLink(target: string): void;
  openTag(tag: string): void;
  image(target: string, note: string): Promise<string> | null;
  rename(path: string, name: string): void;
  attach(file: File, note: string): Promise<string | null>;
  home(message: string): HTMLElement;
  drawing(text: string, note: string): Promise<SVGSVGElement>;
  backlinks(path: string, resized: () => void): HTMLElement;
}

const LABELS: Record<SaveState, string> = {
  saved: "guardado", dirty: "sin guardar", conflict: "en conflicto", error: "sin guardar",
};

export class NotePane {
  private view: EditorView | null = null;
  private path = "";
  /** Editor state of each visited note, to come back to the same cursor and undo history. */
  private states = new Map<string, EditorState>();
  private features: PaneFeatures = { ...NO_FEATURES, blocks: {} };

  /** What is shown next to the note, if anything. */
  private side: { note: string; closed: () => void } | null = null;

  constructor(private actions: PaneActions) {}

  get current() {
    return this.path;
  }

  showPanel(note: string, panel: HTMLElement, closed: () => void) {
    this.closePanel();
    if (this.path !== note) return closed();
    this.side = { note, closed };
    byId("reader").replaceChildren(panel);
    document.body.classList.add("reading");
  }

  closePanel() {
    if (!this.side) return;
    const { closed } = this.side;
    this.side = null;
    byId("reader").replaceChildren();
    document.body.classList.remove("reading", "reading-split");
    closed();
    this.measure();
  }

  show(path: string, text: string) {
    this.path = path;
    if (this.side && this.side.note !== path) this.closePanel();
    if (isDrawing(text)) return this.showDrawing(text);
    const kept = this.states.get(path);
    const state = kept && kept.doc.toString() === text.replace(/\r\n/g, "\n") ? kept : this.stateFor(path, text);
    this.states.set(path, state);
    if (!this.view) {
      byId("editor").replaceChildren();
      this.view = new EditorView({ parent: byId("editor"), state });
    } else this.view.setState(state);
    // The saver reported "saved" before this pane knew which note it was.
    this.saveState("saved");
    this.count(state);
  }

  /** A drawing is shown, never edited: nothing here writes to its note. */
  private showDrawing(text: string) {
    this.view?.destroy();
    this.view = null;
    byId("outline").replaceChildren();
    byId("editor").replaceChildren(drawingViewer(() => this.actions.drawing(text, this.path)));
    byId("words").textContent = byId("chars").textContent = "";
    this.saveState("saved");
  }

  empty(message: string) {
    this.path = "";
    this.view?.destroy();
    this.view = null;
    byId("outline").replaceChildren();
    this.closePanel();
    const box = this.actions.home(message);
    byId("editor").replaceChildren(box);
    byId("words").textContent = byId("chars").textContent = "";
    this.saveState("saved");
  }

  /** Rebuilds the editor with other settings or plugins, keeping text and cursor. */
  configure(features: PaneFeatures) {
    this.features = features;
    this.states.clear();
    if (!this.view) return;
    const { doc, selection } = this.view.state;
    const state = this.stateFor(this.path, doc.toString()).update({ selection }).state;
    this.states.set(this.path, state);
    this.view.setState(state);
  }

  forget(paths?: Iterable<string>) {
    if (!paths) return this.states.clear();
    for (const path of paths) this.states.delete(path);
  }

  saveState(state: SaveState, detail?: string) {
    const open = this.path !== "";
    byId("dot").textContent = open ? LABELS[state] : "";
    byId("dot").dataset.state = open ? state : "";
    byId("status").textContent = state === "error" ? `No se pudo guardar: ${detail}` : "";
    byId("status").dataset.state = state;
    byId("conflict").hidden = state !== "conflict";
  }

  /** Puts the cursor on the note name, ready to type over it. */
  focusTitle() {
    const title = byId("editor").querySelector<HTMLElement>(".cm-title");
    if (!title) return;
    title.focus();
    getSelection()?.selectAllChildren(title);
  }

  measure() {
    this.view?.requestMeasure();
  }

  /** Tidies the note as one change, so Ctrl+Z takes it back. False if there was nothing to do. */
  format(): boolean {
    return this.change(format, "input.format");
  }

  editNote(note: string, change: (text: string) => string) {
    if (this.path !== note || !this.view) return false;
    this.change(change, "input.plugin");
    return true;
  }

  private change(to: (text: string) => string, userEvent: string): boolean {
    if (!this.view) return false;
    const before = this.view.state.doc.toString();
    const after = to(before);
    if (after === before) return false;
    let from = 0, end = 0;
    while (from < before.length && before[from] === after[from]) from++;
    while (end < Math.min(before.length, after.length) - from && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
    this.view.dispatch({
      changes: { from, to: before.length - end, insert: after.slice(from, after.length - end) },
      selection: { anchor: samePlace(before, this.view.state.selection.main.head, after) },
      userEvent,
    });
    return true;
  }

  private scrollTo(line: number) {
    if (!this.view) return;
    const from = this.view.state.doc.line(line).from;
    this.view.dispatch({ effects: EditorView.scrollIntoView(from, { y: "start", yMargin: 12 }) });
  }

  /** Brings the heading a link names to the top. */
  goTo(anchor: string) {
    const line = this.view && headingLine(this.view.state.doc.toString(), anchor);
    if (line) this.scrollTo(line);
  }

  /** The headings of the note; a click brings one to the top. */
  private outline(text: string) {
    const found = headings(text);
    const items = found.map((heading) => {
      const button = el("button", "", heading.text);
      button.style.paddingLeft = `${8 + (heading.level - Math.min(...found.map((h) => h.level))) * 12}px`;
      button.onclick = () => this.scrollTo(heading.line);
      return button;
    });
    byId("outline").replaceChildren(...(found.length > 1 ? [el("h4", "", "En esta nota"), ...items] : []));
  }

  private count(state: EditorState) {
    const text = state.doc.toString();
    this.outline(text);
    byId("words").textContent = `${text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0} palabras`;
    byId("chars").textContent = `${text.length} caracteres`;
  }

  private stateFor(path: string, text: string) {
    const hooks: NoteHooks = {
      onChange: (state, edited) => {
        this.states.set(path, state);
        this.count(state);
        // Every edit counts, also one that goes back to what is on disk: an older text may be pending.
        if (edited) this.actions.edit(path, state.doc.toString());
      },
      openLink: (target) => this.actions.openLink(target),
      openTag: (tag) => this.actions.openTag(tag),
      image: (target) => this.actions.image(target, path),
      rename: (name) => this.actions.rename(path, name),
      attach: (file) => this.actions.attach(file, path),
      footer: (resized) => this.actions.backlinks(path, resized),
    };
    // A renderer is told which note it is in.
    const blocks = Object.fromEntries(Object.entries(this.features.blocks).map(([language, render]) => {
      const draw: DrawBlock = (source, update) => render({ source, update, note: path, app: this.actions.app });
      return [language, draw];
    }));
    return noteState(noteName(path), text, hooks, { ...this.features, blocks });
  }
}
