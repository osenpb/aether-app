import { describe, expect, it } from "vitest";
import { fillTemplate, isTemplate, templateFolder, decisionText, nextDecision } from "./templates";

const notes = ["p/Decisiones/DEC-094 - a.md", "p/Decisiones/DEC-095 - b.md", "otro/DEC-200 - c.md"];

describe("decisions", () => {
  it("continues the numbering of the project, inside its folder of decisions", () => {
    expect(nextDecision("p", notes, ["p", "p/Decisiones"])).toEqual({ folder: "p/Decisiones", id: "DEC-096" });
    expect(nextDecision("p/Decisiones", notes, [])).toEqual({ folder: "p/Decisiones", id: "DEC-096" });
  });
  it("starts at one without borrowing from other projects", () => {
    expect(nextDecision("nuevo", notes, ["nuevo"]).id).toBe("DEC-001");
    expect(nextDecision("x/nuevo", notes, []).id).toBe("DEC-001");
  });
  it("writes its properties", () => {
    expect(decisionText("DEC-001", "2026-12-29")).toContain("id: DEC-001\nfecha: 2026-12-29\nestado: propuesta");
  });
});

describe("own templates", () => {
  it("finds them and fills them in", () => {
    expect(templateFolder(["a", "90 - Templates"])).toBe("90 - Templates");
    expect(templateFolder(["x/Plantillas"])).toBe("Plantillas");
    expect([isTemplate("Plantillas/acta.md"), isTemplate("a/Plantillas/acta.md")]).toEqual([true, false]);
    expect(fillTemplate("# {{titulo}} {{ date }} {{Título}} {{otro}}", "Acta", new Date(2026, 11, 29))).toBe("# Acta 2026-12-29 Acta {{otro}}");
  });
});
