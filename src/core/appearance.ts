// Settings to CSS variables; `styles/theme.css` holds the same values as defaults.
import type { Appearance } from "../lib/settings";

export function applyAppearance(look: Appearance) {
  const set = (name: string, value: string) => document.documentElement.style.setProperty(name, value);
  document.documentElement.dataset.theme = look.theme;
  document.documentElement.dataset.headings = look.coloredHeadings ? "color" : "plain";
  set("--bg", look.background);
  set("--sidebar", look.sidebar);
  set("--reading", look.text);
  set("--link", look.link);
  set("--code", look.code);
  set("--font", `"${look.textFont}", "Segoe UI", sans-serif`);
  set("--mono", `"${look.monoFont}", Consolas, monospace`);
  set("--text-size", `${look.textSize}px`);
  set("--line", String(look.lineHeight));
  set("--note-width", look.readableWidth ? "780px" : "none");
}
