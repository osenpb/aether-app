// The only file that knows the names of the Rust commands.
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";

export interface Entries { notes: string[]; folders: string[]; assets: string[] }
export type Opened = Entries & { root: string };

export const backend = {
  openVault: (path?: string) => invoke<Opened | null>("open_vault", { path }),
  read: (path: string) => invoke<string>("read_note", { path }),
  save: (path: string, text: string, base: string) => invoke<string>("save_note", { path, text, base }),
  search: (query: string) => invoke<string[]>("search_notes", { query }),
  containing: (needle: string) => invoke<string[]>("notes_containing", { needle }),
  createNote: (path: string) => invoke<void>("create_note", { path }),
  createFolder: (path: string) => invoke<void>("create_folder", { path }),
  rename: (from: string, to: string) => invoke<void>("rename_entry", { from, to }),
  remove: (path: string) => invoke<void>("delete_entry", { path }),
  readAsset: (path: string) => invoke<ArrayBuffer>("read_asset", { path }),

  setZoom: (factor: number) => getCurrentWebview().setZoom(factor),
  openUrl: (url: string) => openUrl(url),
  addAsset: (path: string, bytes: ArrayBuffer) =>
    invoke<void>("add_asset", bytes, {
      headers: { path: Array.from(new TextEncoder().encode(path), (b) => b.toString(16).padStart(2, "0")).join("") },
    }),
  minimize: () => getCurrentWindow().minimize(),
  maximize: () => getCurrentWindow().toggleMaximize(),
  closeWindow: () => getCurrentWindow().close(),
  readSettings: () => invoke<string | null>("read_settings"),
  writeSettings: (text: string) => invoke<void>("write_settings", { text }),

  async pickFolder(): Promise<string | null> {
    const folder = await open({ directory: true });
    return typeof folder === "string" ? folder : null;
  },
  /** `canClose` returning false keeps the window open. */
  onClose: (canClose: () => Promise<boolean>) =>
    getCurrentWindow().onCloseRequested(async (event) => {
      if (!(await canClose())) event.preventDefault();
    }),
};

export type Backend = typeof backend;
