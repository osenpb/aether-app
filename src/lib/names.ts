export const parent = (path: string) => path.slice(0, Math.max(path.lastIndexOf("/"), 0));
export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export const join = (folder: string, name: string) => (folder ? `${folder}/${name}` : name);

/** Why a note or folder cannot be called `name`, or null if it can. */
export function invalidName(name: string): string | null {
  if (!name.trim()) return "Escribe un nombre";
  if (/[\\/:*?"<>|#^\[\]]/.test(name)) return 'El nombre no puede llevar \\ / : * ? " < > | # ^ [ ]';
  if (name.startsWith(".")) return "El nombre no puede empezar con un punto";
  if (name.endsWith(".")) return "El nombre no puede terminar en punto";
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name)) return "Windows reserva ese nombre";
  return null;
}

/** `Sin título.md`, then `Sin título 1.md`, ignoring case as Windows does. */
export function freeName(folder: string, name: string, extension: string, taken: string[]): string {
  const used = new Set(taken.map((path) => path.toLowerCase()));
  let path = join(folder, name + extension);
  for (let n = 1; used.has(path.toLowerCase()); n++) path = join(folder, `${name} ${n}${extension}`);
  return path;
}

/** Where every file ends up when `from` (a file or folder) becomes `to`. */
export function movedFiles(files: string[], from: string, to: string): Map<string, string> {
  const moved = new Map<string, string>();
  for (const path of files)
    if (path === from || path.startsWith(`${from}/`)) moved.set(path, to + path.slice(from.length));
  return moved;
}
