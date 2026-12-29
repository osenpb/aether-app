import { describe, expect, it } from "vitest";
import { cardsOf } from "./cards";
import { addMissing, addWord, isRight, isVocabulary, mask, missingOf, NEW_VOCABULARY, sentenceAround } from "./vocabulary";

const word = { word: "deadline", meaning: "the last moment to finish something", example: "We can't miss\nthe deadline." };

describe("vocabulary", () => {
  it("adds words and missing phrases to their sections", () => {
    let text = addMissing(NEW_VOCABULARY, "fecha límite");
    text = addMissing(text, "ponerse al día");
    text = addWord(text, word, "[[a.pdf#page=4|p. 4]]", "fecha límite");
    expect(text).toBe("---\ntipo: vocabulario\n---\n\n## Palabras\n\ndeadline :: the last moment to finish something\n> We can't miss the deadline. [[a.pdf#page=4|p. 4]]\n\n## Me faltan\n\n- ponerse al día\n");
    expect(missingOf(text)).toEqual(["ponerse al día"]);
    expect(addWord(text.replace(/\n/g, "\r\n"), word).split("\r\n").length).toBeGreaterThan(10);
  });

  it("asks each word in both directions", () => {
    const text = addWord(NEW_VOCABULARY, word, "[[a.pdf#page=4|p. 4]]");
    expect(isVocabulary(text)).toBe(true);
    const cards = cardsOf("English/Vocabulario.md", text);
    expect(cards.map((c) => [c.type ?? false, c.question])).toEqual([[false, "deadline"], [true, "the last moment to finish something"]]);
    expect(cards[1].answer).toBe("deadline");
    expect(cards[1].example).toBe("We can't miss the deadline.");
    expect(cards[0].id).not.toBe(cards[1].id);
    expect(cardsOf("a.md", "deadline :: x")).toHaveLength(1);
  });

  it("takes the sentence around a selection", () => {
    const text = "One thing. The team missed the deadline! Then more.";
    const at = text.indexOf("deadline");
    expect(sentenceAround(text, at, at + 8)).toBe("The team missed the deadline!");
  });

  it("checks and blanks the word", () => {
    expect(isRight(" Keep up with ", "to keep up with")).toBe(true);
    expect(isRight("color", "colour / color")).toBe(true);
    expect(isRight("", "deadline")).toBe(false);
    expect(mask("Two deadlines were missed.", "deadline")).toBe("Two _____ were missed.");
    expect(mask("She kept up.", "to keep up")).toBe("");
  });
});
