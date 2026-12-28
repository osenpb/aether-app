import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { cells, liveDecorations } from "./live";

/** The document as it reads once the decorations hide or replace markup. */
function visible(doc: string, cursor?: number) {
  const state = EditorState.create({
    doc,
    selection: { anchor: cursor ?? 0 },
    extensions: markdown({ base: markdownLanguage }),
  });
  const hidden: [number, number, string][] = [];
  liveDecorations(state, cursor !== undefined).between(0, doc.length, (from, to, deco) => {
    if (!deco.spec.class) hidden.push([from, to, deco.spec.widget ? "<table>" : ""]);
  });
  let out = doc;
  for (const [from, to, by] of hidden.sort((a, b) => b[0] - a[0])) out = out.slice(0, from) + by + out.slice(to);
  return out;
}

describe("live preview", () => {
  it("hides markup", () => {
    expect(visible("## Título\n**a** *b* `c` [d](http://x) [[e/f|g]] [[h]]")).toBe("Título\na b c d g h");
  });
  it("shows the markup under the cursor only", () => {
    expect(visible("# T\n**a** y **b**", 6)).toBe("T\n**a** y b");
  });
  it("leaves code blocks and brackets alone", () => {
    const doc = "```\n[[x]] **y**\n```\n`[[z]]` [w]";
    expect(visible(doc)).toBe("```\n[[x]] **y**\n```\n[[z]] [w]");
  });
  it("renders a table until the cursor enters it", () => {
    const doc = "x\n\n| a | [[b]] |\n|---|---|\n| 1 | 2 |\n";
    expect(visible(doc)).toBe("x\n\n<table>\n");
    expect(visible(doc, 5)).toContain("| a |");
  });
  it("splits cells with escaped pipes", () => {
    expect(cells("| a \\| b | c |")).toEqual(["a | b", "c"]);
  });
});
