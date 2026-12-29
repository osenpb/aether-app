// The decision notes of a folder, read from their properties.
import { setProperty } from "./frontmatter";
import { properties } from "./markdown";
import { noteName } from "./links";

export interface Decision { path: string; id: string; title: string; status: string; date: string; summary: string }

export const isDecision = (path: string) => /(?:^|\/)DEC-\d+[^/]*\.md$/i.test(path);

export function decisionOf(path: string, text: string): Decision {
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const found = new Map(properties(front?.[1].replace(/\r/g, "") ?? "").map((p) => [p.key, p.values.join(", ")]));
  const name = noteName(path);
  const id = found.get("id") || /^DEC-\d+/i.exec(name)?.[0] || "";
  return {
    path, id,
    title: name.replace(/^DEC-\d+\s*[-·]?\s*/i, "") || name,
    status: found.get("estado") ?? "",
    date: found.get("fecha") ?? "",
    summary: found.get("resumen") ?? "",
  };
}

export const STATES = ["propuesta", "provisional", "aceptada", "decidida", "reemplazada", "descartada"];

export const withStatus = (text: string, status: string) => setProperty(text, "estado", status);
