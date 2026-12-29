import { CompletionContext } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { expand, slashSource } from "./slash";

const at = (doc: string) => slashSource(new CompletionContext(EditorState.create({ doc }), doc.length, false));

describe("slash menu", () => {
  it("opens only at the start of a line and filters without accents", () => {
    expect(at("hola /ta")).toBeNull();
    expect(at("a\n/codigo")!.options.map((o) => o.label)).toEqual(["Código"]);
  });
  it("places the cursor", () => {
    expect(expand("- [ ] $")).toEqual({ insert: "- [ ] ", cursor: 6 });
  });
});
