export const noteName = (path: string) => path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
const folder = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);

/** Finds the note a `[[target]]` points to, preferring the folder of `from`. */
export function resolveLink(target: string, notes: string[], from: string): string | null {
  const clean = target.split("|")[0].split("#")[0].trim().replace(/\.md$/i, "").toLowerCase();
  if (!clean) return target.startsWith("#") ? from : null;
  const found = notes.filter((path) => {
    const full = path.replace(/\.md$/i, "").toLowerCase();
    return full === clean || full.endsWith(`/${clean}`);
  });
  found.sort((a, b) =>
    Number(folder(b) === folder(from)) - Number(folder(a) === folder(from)) || a.length - b.length);
  return found[0] ?? null;
}
