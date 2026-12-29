import { describe, expect, it } from "vitest";
import { datedItems, monthDays } from "./calendar";

describe("calendar", () => {
  it("dates notes and tasks", () => {
    const days = datedItems("a/Acta.md", "---\nfecha: 2026-12-01\n---\n- [ ] Entregar 📅 2026-12-30\n- [x] Hecho @2026-12-30\n```\n- [ ] no @2026-12-30\n```");
    datedItems("b/2026-12-01.md", "", days);
    expect(days.get("2026-12-30")!.map((i) => `${i.kind} ${i.label}`)).toEqual(["task Entregar", "done Hecho"]);
    expect(days.get("2026-12-01")!.map((i) => i.label)).toEqual(["Acta", "2026-12-01"]);
  });
  it("lays out six weeks from Monday", () => {
    const days = monthDays(2026, 11);
    expect(days.length).toBe(42);
    expect([days[0].getDay(), days[0].getDate()]).toEqual([1, 30]);
  });
});
