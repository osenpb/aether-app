import { describe, expect, it } from "vitest";
import { parseResources, webUrl, writeResources } from "./resources";

describe("resources", () => {
  it("accepts web addresses only", () => {
    expect(webUrl("example.com/a")).toBe("https://example.com/a");
    expect(webUrl("http://localhost:8080")).toBe("http://localhost:8080");
    for (const bad of ["", "hola", "dos palabras.com", "javascript:alert(1)", "file:///c:/x"])
      expect(webUrl(bad)).toBeNull();
  });
  it("keeps brackets from breaking the link", () => {
    const url = webUrl("https://en.wikipedia.org/wiki/Rust_(language)")!;
    expect(parseResources(writeResources([{ title: "[x] Rust", url, description: "" }]))).toEqual([{ title: "x Rust", url, description: "" }]);
  });
  it("reads back what it writes and keeps other lines", () => {
    const text = "- [Docs](https://a.dev) — Guía\nuna línea suelta\n- [B](https://b.dev)";
    expect(writeResources(parseResources(text))).toBe(text);
  });
  it("names a link without title by its host", () => {
    expect(writeResources([{ title: "", url: "https://www.a.dev/x", description: "a\nb" }])).toBe("- [a.dev](https://www.a.dev/x) — a b");
  });
});
