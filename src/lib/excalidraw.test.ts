import LZString from "lz-string";
import { describe, expect, it } from "vitest";
import { isDrawing, parseDrawing } from "./excalidraw";

const data = JSON.stringify({ elements: [{ id: "a" }], appState: {} });
const note = (fence: string, body: string) => `---\r\n\r\nexcalidraw-plugin: parsed\r\ntags: [excalidraw]\r\n---\r\n## Embedded Files\r\n${"a".repeat(40)}: [[x.png]]\r\n## Drawing\r\n\`\`\`${fence}\r\n${body}\r\n\`\`\`\r\n`;

describe("drawings", () => {
  it("tells a drawing from a note", () => {
    expect(isDrawing(note("json", data))).toBe(true);
    expect(isDrawing("---\na: 1\n---\nexcalidraw-plugin: x")).toBe(false);
  });
  it("reads plain and compressed data, broken into lines", () => {
    const packed = LZString.compressToBase64(data).replace(/(.{10})/g, "$1\r\n\r\n");
    for (const text of [note("json", data), note("compressed-json", packed)]) {
      const drawing = parseDrawing(text);
      expect(drawing.elements).toEqual([{ id: "a" }]);
      expect([...drawing.embedded.values()]).toEqual(["x.png"]);
    }
  });
});
