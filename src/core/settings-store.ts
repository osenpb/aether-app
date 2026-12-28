// The settings of the open vault: loads them, applies changes and saves them.
import { defaults, parseSettings, Settings } from "../lib/settings";
import type { Backend } from "./backend";

export class SettingsStore {
  current: Settings = defaults();
  private broken = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pending = false;

  constructor(
    private backend: Pick<Backend, "readSettings" | "writeSettings">,
    private changed: (settings: Settings) => void,
    private error: (message: string) => void,
    private delay = 300,
  ) {}

  async load() {
    try {
      const { settings, broken } = parseSettings(await this.backend.readSettings());
      this.current = settings;
      this.broken = broken;
      if (broken) this.error("Los ajustes guardados en .aether no se pueden leer: se usan los de fábrica y no se sobrescriben");
    } catch (error) {
      this.current = defaults();
      this.broken = true;
      this.error(String(error));
    }
    this.changed(this.current);
  }

  update(change: (settings: Settings) => void) {
    change(this.current);
    this.changed(this.current);
    if (this.broken) return;
    this.pending = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.delay);
  }

  /** Writes what is pending; call before leaving the vault or closing. */
  async flush() {
    clearTimeout(this.timer);
    if (!this.pending) return;
    this.pending = false;
    try {
      await this.backend.writeSettings(JSON.stringify(this.current, null, 2));
    } catch (error) {
      this.error(`No se pudieron guardar los ajustes: ${error}`);
    }
  }
}
