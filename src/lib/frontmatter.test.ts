import { describe, expect, it } from "vitest";
import { property, readProperties, setProperty } from "./frontmatter";

const note = "---\r\ntipo: regla\r\ntags:\r\n  - a\r\n  - b\r\nfecha: 2026-12-28\r\n---\r\n# T\r\n\r\n---\r\nestado: no es propiedad\r\n";

describe("setProperty", () => {
  it("replaces one value and keeps everything else byte for byte", () => {
    const out = setProperty(note, "tags", ["c"]);
    expect(out).toBe(note.replace("  - a\r\n  - b", "  - c"));
  });
  it("adds a missing property at the end of the block", () => {
    expect(setProperty(note, "estado", "En curso")).toBe(note.replace("fecha: 2026-12-28\r\n", "fecha: 2026-12-28\r\nestado: En curso\r\n"));
  });
  it("removes a property with an empty value", () => {
    expect(setProperty(note, "tags", [])).toBe(note.replace("tags:\r\n  - a\r\n  - b\r\n", ""));
  });
  it("creates the block when there is none", () => {
    expect(setProperty("hola", "estado", "Listo")).toBe("---\nestado: Listo\n---\nhola");
    expect(setProperty("hola", "estado", "")).toBe("hola");
  });
  it("fills an empty block", () => {
    expect(setProperty("---\n---\nx", "estado", "Listo")).toBe("---\nestado: Listo\n---\nx");
  });
  it("quotes values YAML would misread", () => {
    const out = setProperty("", "estado", "a: b #c");
    expect(property(readProperties(out), "estado")).toEqual(["a: b #c"]);
  });
});

describe("boxes", () => {
  it("writes a real YAML boolean, and removes it when unticked", () => {
    const on = setProperty("x", "en-casa", true);
    expect(on).toBe("---\nen-casa: true\n---\nx");
    expect(setProperty(on, "en-casa", false)).toBe("---\n---\nx");
  });
});
