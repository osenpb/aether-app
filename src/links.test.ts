import { describe, expect, it } from "vitest";
import { resolveLink } from "./links";

const notes = ["Noto/Alcance.md", "pgdesk/Alcance.md", "pgdesk/Plan.md"];

describe("resolveLink", () => {
  it("prefers the folder of the current note", () => {
    expect(resolveLink("Alcance", notes, "pgdesk/Plan.md")).toBe("pgdesk/Alcance.md");
  });
  it("accepts paths, aliases and headings", () => {
    expect(resolveLink("noto/alcance#Etapas|bloc", notes, "pgdesk/Plan.md")).toBe("Noto/Alcance.md");
  });
  it("does not match part of a name", () => {
    expect(resolveLink("lan", notes, "")).toBeNull();
  });
});
