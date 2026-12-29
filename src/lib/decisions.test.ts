import { describe, expect, it } from "vitest";
import { decisionOf, isDecision, withStatus } from "./decisions";

describe("decisions", () => {
  it("reads a note", () => {
    const text = "---\r\nid: DEC-049\r\nfecha: 2026-09-22\r\nestado: aceptada\r\nresumen: \"Uno, dos\"\r\n---\r\ncuerpo";
    expect(isDecision("a/DEC-049 - Título.md")).toBe(true);
    expect(isDecision("a/Decisiones.md")).toBe(false);
    expect(decisionOf("a/DEC-049 - Título.md", text)).toEqual({ path: "a/DEC-049 - Título.md", id: "DEC-049", title: "Título", status: "aceptada", date: "2026-09-22", summary: "Uno, dos" });
    expect(withStatus(text, "descartada")).toContain("estado: descartada");
  });
});
