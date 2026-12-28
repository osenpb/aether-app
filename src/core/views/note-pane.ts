// The middle of the window: the editor or the start screen, plus save state and counters.
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import logo from "../../../assets/logo.svg";
import { noteName } from "../../lib/links";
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

  constructor(private actions: PaneActions) {}

  show(path: string, text: string) {
    this.path = path;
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

  empty(message: string) {
    this.path = "";
    this.view?.destroy();
    this.view = null;
    const box = el("div", "empty");
    const image = el("img");
    image.src = logo;
    image.width = image.height = 132;
    image.alt = "";
    const hint = el("p");
    hint.append(el("kbd", "", "Ctrl"), " + ", el("kbd", "", "P"), " para abrir una nota");
    box.append(image, el("h1", "", "Aether"), el("p", "", message), hint);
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

  private count(state: EditorState) {
    const text = state.doc.toString();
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
