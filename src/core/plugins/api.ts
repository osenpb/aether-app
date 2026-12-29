// Everything a plugin may use from the app. Plugins import from here, from
// CodeMirror and from `lib`, never from the rest of `core`.
import type { LanguageDescription } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import type { Review } from "../../lib/cards";
import type { Definition } from "../../lib/dictionary";

export interface PluginOption {
  key: string;
  label: string;
  description: string;
  default: boolean;
}

export interface MenuItem { label: string; hint?: string; danger?: boolean; run: () => void }

/** A card of a chooser, such as a template. */
export interface Choice { id: string; label: string; description: string; chips: string[] }

/** Notes and the interface, as far as a plugin may touch them. */
export interface AppAccess {
  /** Relative paths of every note. */
  notes(): string[];
  read(path: string): Promise<string>;
  /** Fails if the file no longer holds `base`. */
  write(path: string, text: string, base: string): Promise<void>;
  create(path: string, text: string): Promise<void>;
  createFolder(path: string): Promise<void>;
  open(path: string): void;
  /** Relative paths of every folder. */
  folders(): string[];
  /** Relative paths of everything that is not a note. */
  assets(): string[];
  /** Fails with "exists" rather than replacing a file. In a pictures folder it may be compressed and renamed. */
  addFile(path: string, bytes: ArrayBuffer): Promise<void>;
  /** Asks first, then sends the file to the recycle bin. */
  removeFile(path: string): Promise<void>;
  /** Opens the note with `panel` next to it, until another note takes its place. */
  beside(note: string, panel: HTMLElement, closed: () => void): Promise<void>;
  closeBeside(): void;
  /** Meanings of a word; null if no plugin offers a dictionary. */
  define(word: string): Promise<Definition[] | null>;
  /** The path of the open note, or nothing. */
  current(): string;
  /** A short notice that something was done. */
  notify(message: string): void;
  /** What plugins offer to do with a selected text. */
  selectionActions(): { label: string; run: () => void }[];
  /** Changes the open note as typing would, so it can be undone; false if it is not the open one. */
  editNote(note: string, change: (text: string) => string): boolean;
  /** The contents of a file that is not a note. */
  bytes(path: string): Promise<ArrayBuffer>;
  /** A URL to show an image of the vault. */
  image(path: string): Promise<string> | null;
  /** Opens a web address in the browser. */
  openUrl(url: string): void;
  menu(x: number, y: number, items: (MenuItem | null)[]): void;
  error(message: string): void;
  /** Asks to pick one card; null if the user closes it. */
  choose(title: string, choices: Choice[]): Promise<string | null>;
  /** Opens the log of a day, making it if needed. */
  openDay(date: Date): void;
  /** The study history of each card, kept with the settings. */
  reviews(): Record<string, Review>;
  saveReview(id: string, review: Review): void;
}

/** An action plugins add to the palette, the start page and, with `keys`, the keyboard. */
export interface PluginCommand {
  label: string;
  keys?: string;
  /** Path of a 24×24 line drawing: the command also gets a button in the side bar. */
  icon?: string;
  /** A short label: the command is also offered next to text selected in a PDF. */
  onSelection?: string;
  /** Whether the open note is this command's place, to mark its button. */
  shows?(path: string, app: AppAccess): boolean;
  run(app: AppAccess): void;
}

export interface BlockContext {
  /** What is written between the fences. */
  source: string;
  /** The note that holds the block. */
  note: string;
  /** Rewrites what is between the fences. */
  update(source: string): void;
  app: AppAccess;
}

export type RenderBlock = (context: BlockContext) => HTMLElement;

/** An entry plugins add to the "new" menu of the file tree. */
export interface NewItem {
  label: string;
  run(folder: string, app: AppAccess): void;
}

/** What an active plugin adds to the app. */
export interface PluginParts {
  /** Grammars for fenced code blocks. */
  codeLanguages?: LanguageDescription[];
  editor?: Extension;
  /** Fenced blocks drawn by the plugin, by the language written after the fence. */
  blocks?: Record<string, RenderBlock>;
  newItems?: NewItem[];
  commands?: PluginCommand[];
  /** The meanings of a word, the most usual first. */
  define?(word: string): Promise<Definition[]>;
  /** Follows a link to a file the app does not show itself; true if taken care of. */
  opens?(path: string, anchor: string, app: AppAccess): boolean;
}

export type ActivatePlugin = (options: Record<string, boolean>) => PluginParts;

export interface PluginManifest {
  id: string;
  name: string;
  description: string;
  enabledByDefault: boolean;
  options: PluginOption[];
  /** The code is fetched only when the plugin is on. */
  load: () => Promise<{ activate: ActivatePlugin }>;
}
