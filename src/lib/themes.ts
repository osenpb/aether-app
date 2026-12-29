// Ready-made looks. Each one sets the values the user can then change one by one;
// the rest of its colours live in `core/styles/themes.css`.

export interface Theme {
  id: string;
  name: string;
  description: string;
  values: {
    background: string; sidebar: string; text: string; link: string; code: string;
    textFont: string; monoFont: string; lineHeight: number;
  };
}

export const themes: Theme[] = [
  {
    id: "aether", name: "Aether", description: "Tinta y violeta del logo.",
    values: { background: "#15171f", sidebar: "#0d0e13", text: "#cfd2dc", link: "#a49cf5", code: "#8bd5ca", textFont: "Outfit", monoFont: "Consolas", lineHeight: 1.65 },
  },
  {
    id: "noto", name: "Noto", description: "El de tu Obsidian.",
    values: { background: "#141715", sidebar: "#0f1210", text: "#d3d7da", link: "#8ab4f8", code: "#6cc7c9", textFont: "Outfit", monoFont: "Consolas", lineHeight: 1.55 },
  },
  {
    id: "grafito", name: "Grafito", description: "Gris neutro y preciso.",
    values: { background: "#191a1c", sidebar: "#141517", text: "#d0d2d6", link: "#9db4d6", code: "#b5c4d8", textFont: "Inter Variable", monoFont: "Cascadia Code", lineHeight: 1.6 },
  },
  {
    id: "tinta", name: "Tinta", description: "Azul profundo, de documentación técnica.",
    values: { background: "#121821", sidebar: "#0d121a", text: "#cbd4df", link: "#82b1e8", code: "#8fc7bd", textFont: "IBM Plex Sans", monoFont: "IBM Plex Mono", lineHeight: 1.6 },
  },
  {
    id: "papel", name: "Papel", description: "Claro y cálido, con letra de libro.",
    values: { background: "#faf8f4", sidebar: "#f0ede6", text: "#2b2a27", link: "#2b5c9e", code: "#1f6f6b", textFont: "Source Serif 4 Variable", monoFont: "IBM Plex Mono", lineHeight: 1.65 },
  },
];

export const themeOf = (id: string) => themes.find((theme) => theme.id === id) ?? themes[0];
