import { describe, expect, it } from "vitest";
import { snippet } from "./snippet";

describe("snippet", () => {
  it("cuts the matching line around the match", () => {
    expect(snippet("uno\r\n  El Saldo final", "saldo")).toEqual(["El ", "Saldo", " final"]);
    expect(snippet(`${"a".repeat(50)}x${"b".repeat(200)}`, "x", 10)).toEqual([`…aa`, "x", `${"b".repeat(10)}…`]);
    expect(snippet("nada", "otro")).toBeNull();
  });
});
