// Matching names the way they are typed: without accents or capitals, words in any order.
import { noteName } from "./links";

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function fits(text: string, query: string) {
  const within = plain(text);
  return plain(query).split(/\s+/).filter(Boolean).every((word) => within.includes(word));
}

/** Folders whose own name matches, the shallowest first. */
export const matchingFolders = (folders: string[], query: string) =>
  folders.filter((path) => fits(path.slice(path.lastIndexOf("/") + 1), query))
    .sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b, "es", { numeric: true }));

export const matchingNotes = (notes: string[], query: string) => notes.filter((path) => fits(noteName(path), query));
