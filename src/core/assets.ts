import { invoke } from "@tauri-apps/api/core";
import { resolveLink } from "../lib/links";
import { join, parent } from "../lib/names";

const TYPES: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", svg: "image/svg+xml", bmp: "image/bmp", avif: "image/avif",
};
export const isImage = (target: string) => /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(target.split(/\\?\|/)[0].trim());

let files: string[] = [];
const urls = new Map<string, Promise<string>>();

/** Call with the current attachments; drops the images that are gone. */
export function setAssets(next: string[], reset = false) {
  files = next;
  for (const [path, url] of urls) {
    if (!reset && next.includes(path)) continue;
    void url.then(URL.revokeObjectURL, () => {});
    urls.delete(path);
  }
}

/** A blob URL for the image a note refers to, or null if the vault has no such file. */
export function imageUrl(target: string, note: string): Promise<string> | null {
  const relative = join(parent(note), target);
  const path = files.includes(relative) ? relative : resolveLink(target, files, note);
  if (!path) return null;
  let url = urls.get(path);
  if (!url) {
    const type = TYPES[path.slice(path.lastIndexOf(".") + 1).toLowerCase()] ?? "";
    url = invoke<ArrayBuffer>("read_asset", { path }).then((data) => URL.createObjectURL(new Blob([data], { type })));
    urls.set(path, url);
  }
  return url;
}
