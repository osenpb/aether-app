import { describe, expect, it } from "vitest";
import { mentions } from "./links";

describe("mentions", () => {
  const files = ["a/Destino.md", "b.md"];
  const find = (text: string) => mentions(text, "b.md", "a/Destino.md", files);
  it("returns each line that links, whatever the way it is written", () => {
    expect(find("uno [[Destino]]\r\nnada\r\n![[a/Destino#Sección|otro]]")).toEqual(["uno [[Destino]]", "![[a/Destino#Sección|otro]]"]);
  });
  it("ignores links inside code and to other notes", () => {
    expect(find("```\n[[Destino]]\n```\n`[[Destino]]` [[b]] [[Destinos]]\n| [[Destino\\|x]] |")).toEqual(["| [[Destino\\|x]] |"]);
  });
});
