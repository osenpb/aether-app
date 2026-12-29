import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { java } from "@codemirror/lang-java";
import { LanguageDescription } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { blockRenderers, liveDecorations } from "./live";
import { cells, properties, spans } from "../../lib/markdown";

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
    expect(visible(doc)).toBe("\n[[x]] **y**\n\n[[z]] [w]");
  });
  it("renders a table until the cursor enters it", () => {
    const doc = "x\n\n| a | [[b]] |\n|---|---|\n| 1 | 2 |\n";
    expect(visible(doc)).toBe("x\n\n<table>\n");
    expect(visible(doc, 5)).toContain("| a |");
  });
  it("hides the quote marks of every line of a callout", () => {
    expect(visible("> [!note] a\n> b")).not.toContain("> b");
  });
  it("splits cells with escaped pipes", () => {
    expect(cells("| a \\| b | c |")).toEqual(["a | b", "c"]);
  });

  it("turns frontmatter into properties, and rules and lists into drawings", () => {
    const doc = "---\ntipo: regla\n---\n- a\n- [x] b\n\n***\n> [!note] hola";
    expect(visible(doc)).not.toMatch(/---|\[x\]|\*\*\*|\[!note\]|^- /m);
  });
});

describe("web addresses", () => {
  it("can be followed, written as a link or on their own", () => {
    const state = EditorState.create({ doc: "[a](https://a.dev) y https://b.dev", extensions: markdown({ base: markdownLanguage }) });
    const urls: string[] = [];
    liveDecorations(state, false).between(0, state.doc.length, (_, __, deco) => {
      if (deco.spec.attributes?.["data-url"]) urls.push(deco.spec.attributes["data-url"]);
    });
    expect(urls).toEqual(["https://a.dev", "https://b.dev"]);
  });
});

describe("parsers", () => {
  it("reads scalar and list properties", () => {
    expect(properties('tipo: "regla"\ntags: [a, b]\nlista:\n  - x\n  - y')).toEqual([
      { key: "tipo", values: ["regla"], list: false },
      { key: "tags", values: ["a", "b"], list: true },
      { key: "lista", values: ["x", "y"], list: true },
    ]);
  });
  it("splits inline formatting in a cell", () => {
    expect(spans("a **b** `c` [[d|e]]").map((x) => `${x.kind}:${x.text}`))
      .toEqual(["text:a ", "strong:b", "text: ", "code:c", "text: ", "link:e"]);
  });
});

describe("highlight, tags and embeds", () => {
  it("hides the highlight marks and keeps code untouched", () => {
    expect(visible("==a b== y `==c==` x == y")).toBe("a b y ==c== x == y");
  });
  it("leaves a note embed as a link when there is no image", () => {
    expect(visible("![[Otra nota]]")).toBe("Otra nota");
  });
});

describe("with a grammar inside code blocks", () => {
  it("still leaves what is inside alone", () => {
    const state = EditorState.create({
      doc: "```java\n// [[x]] #y ==z==\n```\nfin",
      extensions: markdown({
        base: markdownLanguage,
        codeLanguages: [LanguageDescription.of({ name: "java", support: java() })],
      }),
    });
    const classes: string[] = [];
    liveDecorations(state, false).between(0, state.doc.length, (_, __, deco) => {
      if (deco.spec.class) classes.push(deco.spec.class);
    });
    expect(classes.filter((c) => /wikilink|tag|highlight/.test(c))).toEqual([]);
  });
});

describe("plugin blocks", () => {
  const draw = () => null as unknown as HTMLElement;
  const widgets = (doc: string) => {
    const state = EditorState.create({
      doc, extensions: [markdown({ base: markdownLanguage }), blockRenderers.of({ x: draw })],
    });
    let count = 0;
    liveDecorations(state, false).between(0, doc.length, (_, __, deco) => { if (deco.spec.widget) count++; });
    return count;
  };
  it("shows the source only with the cursor inside, not on an edge", () => {
    const doc = "```x\na\n```\n";
    const drawn = (anchor: number) => {
      const state = EditorState.create({
        doc, selection: { anchor }, extensions: [markdown({ base: markdownLanguage }), blockRenderers.of({ x: draw })],
      });
      let found = false;
      liveDecorations(state, true).between(0, doc.length, (_, __, deco) => { if (deco.spec.widget) found = true; });
      return found;
    };
    expect([0, doc.length - 1, doc.length].map(drawn)).toEqual([true, true, true]);
    expect(drawn(5)).toBe(false);
  });
  it("replaces only closed blocks of its language", () => {
    expect(widgets("```x\na: 1\n```")).toBe(1);
    expect(widgets("```y\na\n```")).toBe(0);
    expect(widgets("```x\na: 1")).toBe(0);
  });
});
