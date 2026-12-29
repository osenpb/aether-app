// What is open: the vault, the tabs and the note being edited. Holds no DOM.
import { Saver, SaveState } from "../lib/saver";
import { Tabs } from "../lib/tabs";
import type { Backend, Entries } from "./backend";

export interface WorkspaceView {
  /** Puts a note on screen. */
  show(path: string, text: string): void;
  /** No note is open. */
  empty(message: string): void;
  /** Drops what was kept about these notes, or about all of them. */
  forget(paths?: Iterable<string>): void;
  saveState(state: SaveState, detail?: string): void;
  /** Tabs or the active note changed. */
  tabsChanged(): void;
  entriesChanged(): void;
  error(message: string): void;
}

type Files = Pick<Backend, "openVault" | "read" | "save">;

export class Workspace {
  entries: Entries = { notes: [], folders: [], assets: [] };
  root = "";
  readonly tabs = new Tabs();
  private readonly saver: Saver;
  private queue: Promise<void> = Promise.resolve();

  constructor(private backend: Files, private view: WorkspaceView) {
    this.saver = new Saver(
      { save: (path, text, base) => backend.save(path, text, base) },
      (state, detail) => view.saveState(state, detail),
    );
  }

  /** The note on screen, or null. */
  get path() { return this.saver.path || null; }

  edit(path: string, text: string) {
    if (this.saver.path === path) this.saver.edit(text);
  }

  flush() { return this.saver.flush(); }

  /** Navigation and file changes run one at a time, never over unsaved changes. */
  exclusive(task: () => Promise<void>): Promise<void> {
    this.queue = this.queue
      .then(async () => {
        if (!(await this.saver.flush())) return this.view.error("Primero resuelve la nota que no se pudo guardar");
        await task();
      })
      .catch((error) => this.view.error(String(error)));
    return this.queue;
  }

  open(path: string, newTab = false) { return this.navigate(() => this.tabs.visit(path, newTab)); }
  home() { return this.navigate(() => this.tabs.leave()); }
  back() { return this.navigate(() => this.tabs.back()); }
  forward() { return this.navigate(() => this.tabs.forward()); }
  close(path: string) {
    return this.navigate(() => {
      this.view.forget([path]);
      this.tabs.close(path);
    });
  }

  /** Reads the vault again; with a path, switches to that vault. */
  async load(path?: string): Promise<boolean> {
    try {
      const opened = await this.backend.openVault(path);
      if (!opened) return false;
      const { root, ...entries } = opened;
      const changed = root !== this.root || JSON.stringify(entries) !== JSON.stringify(this.entries);
      this.root = root;
      this.entries = entries;
      if (changed) this.view.entriesChanged();
      return true;
    } catch (error) {
      this.view.error(String(error));
      return false;
    }
  }

  switchVault(path: string) {
    return this.exclusive(async () => {
      if (!(await this.load(path))) return;
      this.tabs.clear();
      this.view.forget();
      this.clearScreen("Elige una nota");
    });
  }

  /** Picks up changes made by other programs while we were away. */
  async refresh() {
    if (!(await this.load())) return;
    const path = this.saver.path;
    if (!path || this.saver.dirty || !this.entries.notes.includes(path)) return;
    const text = await this.backend.read(path);
    if (this.saver.path === path && !this.saver.dirty && text !== this.saver.base) this.present(path, text);
  }

  /** Files were renamed or moved on disk. */
  async moved(moved: Map<string, string>) {
    // Links may have changed in any note, so nothing kept is trusted.
    this.view.forget();
    this.tabs.rename(moved);
    this.saver.load("", "");
    await this.sync();
  }

  /** Files were deleted from disk. */
  async removed(gone: Set<string>) {
    if (this.path && gone.has(this.path)) this.saver.load("", "");
    this.view.forget(gone);
    this.tabs.remove(gone);
    await this.sync();
  }

  /** Conflict: the user keeps what is on disk. */
  async reload() {
    const path = this.path;
    if (!path) return;
    this.view.forget([path]);
    try {
      this.present(path, await this.backend.read(path));
    } catch {
      this.tabs.close(path);
      this.clearScreen(`${path} ya no existe en el disco`);
    }
  }

  /** Conflict: the user keeps their own text. */
  async overwrite() {
    if (!this.path) return;
    try {
      await this.saver.overwrite(await this.backend.read(this.path));
    } catch {
      this.view.error("La nota ya no existe: copia tu texto antes de recargar");
    }
  }

  private navigate(move: () => void) {
    return this.exclusive(async () => {
      move();
      await this.sync();
    });
  }

  /** Shows the active tab, reading it from disk if it is not the note on screen. */
  private async sync() {
    const path = this.tabs.active;
    if (!path) return this.clearScreen("Elige una nota");
    if (path === this.saver.path) return this.view.tabsChanged();
    try {
      this.present(path, await this.backend.read(path));
    } catch (error) {
      this.tabs.close(path);
      this.clearScreen(`No se pudo abrir ${path}: ${error}`);
    }
  }

  private present(path: string, text: string) {
    this.saver.load(path, text);
    this.view.show(path, text);
    this.view.tabsChanged();
  }

  private clearScreen(message: string) {
    this.saver.load("", "");
    this.view.empty(message);
    this.view.tabsChanged();
  }
}
