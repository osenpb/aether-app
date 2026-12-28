export interface Disk {
  save(path: string, text: string, base: string): Promise<string>;
}

export type SaveState = "saved" | "dirty" | "conflict" | "error";

interface Doc {
  path: string;
  base: string; // exactly what the file held the last time we saw it
  text: string;
  dirty: boolean;
}

/** Autosave for the open note. Writes are serialised and a conflict stops them. */
export class Saver {
  private doc: Doc | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<boolean> = Promise.resolve(true);
  private conflicted = false;

  constructor(
    private disk: Disk,
    private onState: (state: SaveState, detail?: string) => void,
    private delay = 600,
  ) {}

  get path() { return this.doc?.path ?? null; }
  get base() { return this.doc?.base ?? null; }
  get dirty() { return this.doc?.dirty ?? false; }

  /** Call only after `flush()` returned true, or to discard on purpose. */
  load(path: string, base: string) {
    clearTimeout(this.timer);
    this.conflicted = false;
    this.doc = { path, base, text: base, dirty: false };
    this.onState("saved");
  }

  edit(text: string) {
    if (!this.doc) return;
    this.doc.text = text;
    this.doc.dirty = true;
    if (this.conflicted) return;
    this.onState("dirty");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.delay);
  }

  /** Saves pending changes. Resolves to false if something is left unsaved. */
  flush(): Promise<boolean> {
    clearTimeout(this.timer);
    this.running = this.running.then(() => this.write());
    return this.running;
  }

  /** The user chose to keep their text over what is on disk now. */
  overwrite(diskContent: string) {
    if (!this.doc) return Promise.resolve(true);
    this.doc.base = diskContent;
    this.doc.dirty = true;
    this.conflicted = false;
    return this.flush();
  }

  private async write(): Promise<boolean> {
    const doc = this.doc;
    while (doc && doc.dirty) {
      if (this.conflicted) return false;
      const text = doc.text;
      try {
        doc.base = await this.disk.save(doc.path, text, doc.base);
      } catch (error) {
        this.conflicted = String(error) === "conflict";
        this.onState(this.conflicted ? "conflict" : "error", String(error));
        return false;
      }
      doc.dirty = doc.text !== text;
      if (!doc.dirty) this.onState("saved");
    }
    return true;
  }
}
