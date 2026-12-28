export const noteName = (path: string) => path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
const folder = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);
const bare = (path: string) => path.replace(/\.md$/i, "").toLowerCase();

/** The file part of what is written between `[[ ]]`. A table writes the alias bar as `\|`. */
const targetPath = (target: string) => target.split(/\\?\|/)[0].split("#")[0].trim();

/** Finds the file a `[[target]]` points to, preferring the folder of `from`. */
export function resolveLink(target: string, files: string[], from: string): string | null {
  const clean = bare(targetPath(target));
  if (!clean) return target.startsWith("#") ? from : null;
  const found = files.filter((path) => {
    const full = bare(path);
    return full === clean || full.endsWith(`/${clean}`);
  });
  found.sort((a, b) =>
    Number(folder(b) === folder(from)) - Number(folder(a) === folder(from)) || a.length - b.length);
  return found[0] ?? null;
}

/** Code is split off so that nothing inside it is rewritten. */
const CODE = /(^[ \t]*(?:```|~~~)[\s\S]*?(?:^[ \t]*(?:```|~~~)|(?![\s\S]))|`[^`\n]*`)/m;

/**
 * Updates the wikilinks of one note after files were renamed or moved.
 * `from` is where the note was before, and `before` every file as it was.
 */
export function rewriteLinks(text: string, from: string, moved: Map<string, string>, before: string[]) {
  const after = before.map((path) => moved.get(path) ?? path);
  const here = moved.get(from) ?? from;
  let count = 0;
  const parts = text.split(new RegExp(CODE.source, "gm"));
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(/\[\[([^\[\]\n]+)\]\]/g, (whole, inner: string) => {
      const written = targetPath(inner);
      const old = written ? resolveLink(written, before, from) : null;
      const now = old && moved.get(old);
      if (!now) return whole;
      const keepExtension = /\.md$/i.test(written);
      const strip = (path: string) => (keepExtension ? path : path.replace(/\.md$/i, ""));
      let next = strip(written.includes("/") ? now : now.slice(now.lastIndexOf("/") + 1));
      if (resolveLink(next, after, here) !== now) next = strip(now);
      if (next === written) return whole;
      count++;
      return `[[${inner.replace(written, () => next)}]]`;
    });
  }
  return { text: parts.join(""), count };
}

/** The lines of a note that link to `target`. Links written inside code do not count. */
export function mentions(text: string, from: string, target: string, files: string[]): string[] {
  const lines = text.split(/\r?\n/);
  // Code is blanked out but keeps its line breaks, so line numbers still match.
  const visible = lines.join("\n").split(new RegExp(CODE.source, "gm"))
    .map((part, i) => (i % 2 ? part.replace(/[^\n]/g, " ") : part)).join("").split("\n");
  return lines.filter((_, i) =>
    [...visible[i].matchAll(/\[\[([^\[\]\n]+)\]\]/g)].some(([, inner]) => resolveLink(inner, files, from) === target));
}
