import { resolveLink } from "../../lib/links";
import { join, parent } from "../../lib/names";
import { backend } from "../backend";

const TYPES: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", svg: "image/svg+xml", bmp: "image/bmp", avif: "image/avif",
};

/** Blob URLs for the images of the vault, read once and freed when they go. */
export class ImageCache {
  private files: string[] = [];
  private urls = new Map<string, Promise<string>>();

  /** Call with the current attachments; `reset` when the vault changed. */
  update(files: string[], reset = false) {
    this.files = files;
    for (const [path, url] of this.urls) {
      if (!reset && files.includes(path)) continue;
      void url.then(URL.revokeObjectURL, () => {});
      this.urls.delete(path);
    }
  }

  /** The image a note refers to, or null if the vault has no such file. */
  url(target: string, note: string): Promise<string> | null {
    const relative = join(parent(note), target);
    const path = this.files.includes(relative) ? relative : resolveLink(target, this.files, note);
    if (!path) return null;
    let url = this.urls.get(path);
    if (!url) {
      const type = TYPES[path.slice(path.lastIndexOf(".") + 1).toLowerCase()] ?? "";
      url = backend.readAsset(path).then((data) => URL.createObjectURL(new Blob([data], { type })));
      this.urls.set(path, url);
    }
    return url;
  }
}
