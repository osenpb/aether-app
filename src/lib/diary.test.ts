import { describe, expect, it } from "vitest";
import { diaryPath } from "./diary";

describe("diary", () => {
  it("uses the folder that exists", () => {
    const day = new Date(2026, 11, 29);
    expect(diaryPath(["a", "Bitácora de desarrollador"], day).path).toBe("Bitácora de desarrollador/2026-12-29.md");
    expect(diaryPath(["x/Bitácora"], day)).toEqual({ folder: "Bitácora", path: "Bitácora/2026-12-29.md" });
  });
});
