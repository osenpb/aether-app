import { describe, expect, it } from "vitest";
import { colorOf, columns, filterRows, labelOf, parseConfig, rowOf, rowPaths, writeConfig } from "./config";
import { templates } from "./templates";

describe("database block", () => {
  it("reads and writes back its settings", () => {
    const source = "vista: tablero\ncarpeta: Tareas\nestados:\n  - Idea\n  - Hecho\npropiedades:\n  autor: texto\n  en-casa: casilla\ncolores:\n  urgente: rosa\n  Idea: morado";
    expect(writeConfig(parseConfig(source))).toBe(source);
  });
  it("keeps blocks without properties as they were", () => {
    expect(parseConfig("").fields.map((f) => f.key)).toEqual(["fecha", "tags"]);
    expect(parseConfig("").states).toEqual(["Sin empezar", "En curso", "Listo"]);
    expect(writeConfig(parseConfig(""))).toBe("vista: tabla");
  });
  it("writes every template so that it reads back the same", () => {
    for (const { id, config } of templates)
      expect(parseConfig(writeConfig({ ...config, folder: null })), id).toEqual({ ...config, folder: null });
  });
  it("names properties for people", () => {
    expect(["en-casa", "autor", "tags"].map(labelOf)).toEqual(["En casa", "Autor", "Etiquetas"]);
  });
  it("gives a text the same colour unless one was chosen", () => {
    const config = parseConfig("colores:\n  x: rojo\n  y: fucsia");
    expect(colorOf("x", config)).toBe("rojo");
    expect(colorOf("y", config)).toBe(colorOf("y", parseConfig("")));
  });
  it("takes the notes of the folder, without the host", () => {
    const notes = ["T/T.md", "T/a.md", "T/sub/b.md", "c.md"];
    expect(rowPaths(notes, parseConfig(""), "T/T.md")).toEqual(["T/a.md"]);
  });
  it("adds columns for states in use and for notes without one", () => {
    const rows = [rowOf("a.md", "---\nestado: Pausado\n---"), rowOf("b.md", "")];
    expect(columns(rows, parseConfig(""))).toEqual(["", "Sin empezar", "En curso", "Listo", "Pausado"]);
  });
  it("filters by any value and by ticked boxes", () => {
    const rows = [rowOf("Ficciones.md", "---\nautor: Borges\nen-casa: true\n---"), rowOf("Rayuela.md", "---\nautor: Cortázar\n---")];
    const names = (text: string, boxes: string[] = []) => filterRows(rows, text, boxes).map((r) => r.name);
    expect(names("borg")).toEqual(["Ficciones"]);
    expect(names("", ["en-casa"])).toEqual(["Ficciones"]);
    expect(names("rayu", ["en-casa"])).toEqual([]);
  });
});
