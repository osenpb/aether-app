// What is written inside an ```aether-base block, and the rows it shows.
import { property, readProperties } from "../../lib/frontmatter";
import { noteName } from "../../lib/links";
import type { Property } from "../../lib/markdown";
import { parent } from "../../lib/names";

export const COLORS = ["gris", "marrón", "naranja", "amarillo", "verde", "azul", "morado", "rosa", "rojo"] as const;
export type Color = (typeof COLORS)[number];

export const KINDS = ["texto", "número", "fecha", "casilla", "estrellas", "etiquetas"] as const;
export type Kind = (typeof KINDS)[number];
export interface Field { key: string; kind: Kind }

export interface Config {
  view: "tabla" | "tablero";
  /** Null means the folder of the note that holds the block. */
  folder: string | null;
  states: string[];
  /** The properties shown, besides the name and the state. */
  fields: Field[];
  colors: Record<string, Color>;
}

const DEFAULT_STATES = ["Sin empezar", "En curso", "Listo"];
const DEFAULT_FIELDS: Field[] = [{ key: "fecha", kind: "fecha" }, { key: "tags", kind: "etiquetas" }];
const DEFAULT_COLORS: Record<string, Color> = { "Sin empezar": "gris", "En curso": "azul", Listo: "verde" };

const LABELS: Record<string, string> = { tags: "Etiquetas", "en-casa": "En casa", puntuacion: "Puntuación" };
export const labelOf = (key: string) => LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1).replace(/[-_]/g, " ");

const fieldList = (fields: Field[]) => fields.map((f) => `  ${f.key}: ${f.kind}`);

export function parseConfig(source: string): Config {
  const config: Config = { view: "tabla", folder: null, states: [], fields: [], colors: {} };
  let section = "";
  for (const line of source.split("\n")) {
    const entry = /^(\s*)([^:]+?)\s*:\s*(.*?)\s*$/.exec(line);
    const item = /^\s*-\s+(.*?)\s*$/.exec(line);
    if (item && section === "estados") config.states.push(item[1]);
    else if (entry && entry[1] && section === "colores") {
      if ((COLORS as readonly string[]).includes(entry[3])) config.colors[entry[2]] = entry[3] as Color;
    } else if (entry && entry[1] && section === "propiedades") {
      if ((KINDS as readonly string[]).includes(entry[3])) config.fields.push({ key: entry[2], kind: entry[3] as Kind });
    } else if (entry && !entry[1]) {
      section = entry[2];
      if (section === "vista" && entry[3] === "tablero") config.view = "tablero";
      if (section === "carpeta") config.folder = entry[3].replace(/^\/|\/$/g, "");
    }
  }
  if (!config.states.length) config.states = [...DEFAULT_STATES];
  if (!config.fields.length) config.fields = DEFAULT_FIELDS.map((f) => ({ ...f }));
  return config;
}

export function writeConfig(config: Config): string {
  const lines = [`vista: ${config.view}`];
  if (config.folder !== null) lines.push(`carpeta: ${config.folder}`);
  if (config.states.join() !== DEFAULT_STATES.join()) lines.push("estados:", ...config.states.map((s) => `  - ${s}`));
  if (fieldList(config.fields).join() !== fieldList(DEFAULT_FIELDS).join())
    lines.push("propiedades:", ...fieldList(config.fields));
  const colors = Object.entries(config.colors);
  if (colors.length) lines.push("colores:", ...colors.map(([value, color]) => `  ${value}: ${color}`));
  return lines.join("\n");
}

/** The chosen colour, else one that stays the same for the same text. */
export function colorOf(value: string, config: Config): Color {
  const chosen = config.colors[value] ?? DEFAULT_COLORS[value];
  if (chosen) return chosen;
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return COLORS[1 + (hash % (COLORS.length - 1))];
}

export interface Row {
  path: string;
  /** The text of the file when read, needed to save it safely. */
  text: string;
  name: string;
  state: string;
  properties: Property[];
}

export const valuesOf = (row: Row, key: string) => property(row.properties, key);

export function rowOf(path: string, text: string): Row {
  const properties = readProperties(text);
  return { path, text, name: noteName(path), state: property(properties, "estado")[0] ?? "", properties };
}

/** The notes directly inside the folder, without the one that shows them. */
export function rowPaths(notes: string[], config: Config, host: string): string[] {
  const folder = config.folder ?? parent(host);
  return notes.filter((path) => path !== host && parent(path) === folder);
}

/** The columns of the board: the states, plus any other the notes already use. */
export function columns(rows: Row[], config: Config): string[] {
  const extra = rows.map((row) => row.state).filter((state) => state && !config.states.includes(state));
  return [...(rows.some((row) => !row.state) ? [""] : []), ...config.states, ...new Set(extra)];
}

/** Rows whose name or any value contains `text`, and that have every box in `checked`. */
export function filterRows(rows: Row[], text: string, checked: Iterable<string>): Row[] {
  const wanted = text.trim().toLowerCase();
  const boxes = [...checked];
  return rows.filter((row) =>
    boxes.every((key) => valuesOf(row, key)[0] === "true") &&
    (!wanted || [row.name, ...row.properties.flatMap((p) => p.values)].some((v) => v.toLowerCase().includes(wanted))));
}
