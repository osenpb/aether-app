/** Open tabs and the back/forward history. Holds no DOM. */
export class Tabs {
  paths: string[] = [];
  active: string | null = null;
  private past: string[] = [];
  private future: string[] = [];

  get canBack() { return this.past.length > 0; }
  get canForward() { return this.future.length > 0; }

  /** Shows `path`, in a new tab or in place of the active one. */
  visit(path: string, newTab = false) {
    if (path === this.active) return;
    if (this.active) this.past.push(this.active);
    this.future = [];
    this.show(path, newTab);
  }

  /** No tab on screen: the start page. */
  leave() {
    if (!this.active) return;
    this.past.push(this.active);
    this.future = [];
    this.active = null;
  }

  back() { return this.step(this.past, this.future); }
  forward() { return this.step(this.future, this.past); }

  /** Closes a tab and returns the note to show, or null if none is left. */
  close(path: string): string | null {
    const at = this.paths.indexOf(path);
    if (at < 0) return this.active;
    this.paths.splice(at, 1);
    if (path === this.active) this.active = this.paths[Math.min(at, this.paths.length - 1)] ?? null;
    return this.active;
  }

  /** Follows files that were renamed or moved. */
  rename(moved: Map<string, string>) {
    const next = (path: string) => moved.get(path) ?? path;
    this.paths = this.paths.map(next);
    this.past = this.past.map(next);
    this.future = this.future.map(next);
    if (this.active) this.active = next(this.active);
  }

  /** Forgets files that no longer exist. */
  remove(gone: Set<string>) {
    for (const path of [...this.paths]) if (gone.has(path)) this.close(path);
    this.past = this.past.filter((path) => !gone.has(path));
    this.future = this.future.filter((path) => !gone.has(path));
  }

  clear() {
    this.paths = [];
    this.past = [];
    this.future = [];
    this.active = null;
  }

  private step(from: string[], to: string[]) {
    const path = from.pop();
    if (path && this.active) to.push(this.active);
    if (path) this.show(path, false);
    return path ?? null;
  }

  private show(path: string, newTab: boolean) {
    if (!this.paths.includes(path)) {
      const at = this.active ? this.paths.indexOf(this.active) : -1;
      if (at >= 0 && !newTab) this.paths[at] = path;
      else this.paths.splice(at + 1 || this.paths.length, 0, path);
    }
    this.active = path;
  }
}
