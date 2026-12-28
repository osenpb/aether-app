import { describe, expect, it } from "vitest";
import { colorOf, columns, parseConfig, rowOf, rowPaths, writeConfig } from "./config";

describe("database block", () => {
  it("reads and writes back its settings", () => {
    const source = "vista: tablero\ncarpeta: Tareas\nestados:\n  - Idea\n  - Hecho\ncolores:\n  urgente: rosa\n  Idea: morado";
    expect(writeConfig(parseConfig(source))).toBe(source);
  });
  it("has Notion's starting states", () => {
    expect(parseConfig("").states).toEqual(["Sin empezar", "En curso", "Listo"]);
    expect(writeConfig(parseConfig(""))).toBe("vista: tabla");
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
});
