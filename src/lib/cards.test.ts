import { describe, expect, it } from "vitest";
import { cardSpans, cardsOf, isDue, schedule } from "./cards";

const today = new Date(2026, 11, 29);

describe("cards", () => {
  it("reads both forms and ignores code", () => {
    const text = "---\na :: b\n---\n- ¿Qué es X? :: Una `a :: b`\n`p :: q`\n```\nc :: d\n```\nString::valueOf\n\n## T\nPregunta larga\n?\nRespuesta\nen dos líneas\n";
    expect(cardsOf("n.md", text).map((c) => [c.question, c.answer])).toEqual([
      ["¿Qué es X?", "Una `a :: b`"],
      ["Pregunta larga", "Respuesta\nen dos líneas"],
    ]);
  });
  it("says which lines a card takes", () => {
    expect(cardSpans("a :: b\n\nP\n?\nR1\nR2\n").map((c) => [c.from, c.to])).toEqual([[0, 0], [2, 5]]);
  });
  it("spaces a card out, and brings a failed one back today", () => {
    const first = schedule(undefined, "good", today);
    expect([first.interval, first.due]).toEqual([1, "2026-12-30"]);
    const second = schedule(first, "good", today);
    expect(second.interval).toBe(2);
    expect(schedule(second, "good", today).interval).toBe(5);
    const failed = schedule(second, "again", today);
    expect([failed.due, failed.ease]).toEqual(["2026-12-29", 2.1]);
    expect(isDue(failed, today)).toBe(true);
    expect(isDue(first, today)).toBe(false);
  });
});
