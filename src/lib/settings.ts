// The user's settings: defaults, and reading a file that may be old or hand-edited.
import type { Review } from "./cards";
import { QUALITIES, Quality } from "./pictures";
import { themes } from "./themes";

export interface Appearance {
  theme: string;
  /** Size of the whole interface; 1 is normal. */
  zoom: number;
  background: string;
  sidebar: string;
  text: string;
  link: string;
  code: string;
  textFont: string;
  monoFont: string;
  textSize: number;
  lineHeight: number;
  readableWidth: boolean;
  /** Headings take the colour of the theme. */
  coloredHeadings: boolean;
}
export interface EditorSettings { spellcheck: boolean; showTitle: boolean; images: Quality }
export interface PluginSettings { enabled?: boolean; options: Record<string, boolean> }
export interface FolderLook { icon?: string; color?: string; images?: boolean }
export interface Settings {
  appearance: Appearance;
  editor: EditorSettings;
  plugins: Record<string, PluginSettings>;
  /** Notes kept at the top of the sidebar. */
  pinned: string[];
  /** The icon and colour chosen for some folders, by path. */
  folders: Record<string, FolderLook>;
  /** When to see each study card again. */
  reviews: Record<string, Review>;
}

export const TEXT_FONTS = ["Outfit", "Inter Variable", "IBM Plex Sans", "Source Serif 4 Variable", "Segoe UI", "Georgia", "Verdana"];
export const MONO_FONTS = ["Consolas", "Cascadia Code", "IBM Plex Mono", "Courier New"];
export const RANGES = { textSize: [12, 24, 1], lineHeight: [1.2, 2, 0.05], zoom: [0.6, 2, 0.1] } as const;

export const defaults = (): Settings => ({
  appearance: {
    theme: "aether", zoom: 1, background: "#15171f", sidebar: "#0d0e13", text: "#cfd2dc", link: "#a49cf5", code: "#8bd5ca",
    textFont: "Outfit", monoFont: "Consolas", textSize: 16, lineHeight: 1.65, readableWidth: false, coloredHeadings: true,
  },
  editor: { spellcheck: false, showTitle: true, images: "equilibrada" },
  plugins: {},
  pinned: [],
  folders: {},
  reviews: {},
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Copies over `target` the values of `source` that have the right type. */
function merge<T extends object>(target: T, source: unknown): T {
  if (!isObject(source)) return target;
  const out = target as Record<string, unknown>;
  for (const [key, fallback] of Object.entries(out)) {
    const value = source[key];
    if (typeof value === typeof fallback) out[key] = value;
  }
  return target;
}

/** `broken` means the text is not JSON, so it must not be written over. */
export function parseSettings(text: string | null): { settings: Settings; broken: boolean } {
  const settings = defaults();
  if (text === null) return { settings, broken: false };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { settings, broken: true };
  }
  if (!isObject(data)) return { settings, broken: true };
  merge(settings.appearance, data.appearance);
  merge(settings.editor, data.editor);
  if (!QUALITIES.includes(settings.editor.images)) settings.editor.images = "equilibrada";
  if (Array.isArray(data.pinned)) settings.pinned = data.pinned.filter((path): path is string => typeof path === "string");
  if (isObject(data.folders)) {
    for (const [path, value] of Object.entries(data.folders)) {
      if (!isObject(value)) continue;
      const look: FolderLook = {};
      // An icon is one emoji or letter; a colour ends up in CSS, so only plain ones.
      if (typeof value.icon === "string" && value.icon && value.icon.length <= 8) look.icon = value.icon;
      if (typeof value.color === "string" && /^#[0-9a-f]{6}$/i.test(value.color)) look.color = value.color;
      if (value.images === true) look.images = true;
      if (look.icon || look.color || look.images) settings.folders[path] = look;
    }
  }
  if (isObject(data.reviews)) {
    for (const [id, value] of Object.entries(data.reviews)) {
      if (!isObject(value)) continue;
      const { due, interval, ease } = value;
      if (typeof due === "string" && typeof interval === "number" && typeof ease === "number") settings.reviews[id] = { due, interval, ease };
    }
  }
  const look = settings.appearance, base = defaults().appearance;
  // These end up in CSS: only plain colours and known ranges.
  for (const key of ["background", "sidebar", "text", "link", "code"] as const)
    if (!/^#[0-9a-f]{6}$/i.test(look[key])) look[key] = base[key];
  if (!themes.some((theme) => theme.id === look.theme)) look.theme = base.theme;
  for (const key of ["textSize", "lineHeight", "zoom"] as const)
    look[key] = Math.min(RANGES[key][1], Math.max(RANGES[key][0], look[key]));
  if (!TEXT_FONTS.includes(look.textFont)) look.textFont = base.textFont;
  if (!MONO_FONTS.includes(look.monoFont)) look.monoFont = base.monoFont;
  if (isObject(data.plugins)) {
    for (const [id, entry] of Object.entries(data.plugins)) {
      if (!isObject(entry)) continue;
      const options = Object.entries(isObject(entry.options) ? entry.options : {})
        .filter((pair): pair is [string, boolean] => typeof pair[1] === "boolean");
      settings.plugins[id] = {
        enabled: typeof entry.enabled === "boolean" ? entry.enabled : undefined,
        options: Object.fromEntries(options),
      };
    }
  }
  return { settings, broken: false };
}
