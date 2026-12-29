import { describe, expect, it } from "vitest";
import { isPicturesFolder, pastedName, picturesFor } from "./pictures";

const looks = { "Trabajo/Alfa/assets/imgs": { images: true }, "Beta/capturas": { images: true }, Gamma: { color: "#000000" } };

describe("pictures", () => {
  it("knows the marked folders and what is inside", () => {
    expect(isPicturesFolder("Trabajo/Alfa/assets/imgs/x", looks)).toBe(true);
    expect(isPicturesFolder("Trabajo/Alfa/assets", looks)).toBe(false);
  });
  it("sends a picture to the folder of its context only", () => {
    expect(picturesFor("Trabajo/Alfa/notas/sub", looks)).toBe("Trabajo/Alfa/assets/imgs");
    expect(picturesFor("Beta", looks)).toBe("Beta/capturas");
    expect(picturesFor("Trabajo/Otro", looks)).toBe("Trabajo/Otro/assets/imgs");
    expect(picturesFor("Gamma", looks)).toBe("Gamma/assets/imgs");
    expect(picturesFor("", looks)).toBe("assets/imgs");
  });
  it("names a pasted one by its time", () => {
    expect(pastedName(new Date(2026, 11, 29, 15, 3, 7))).toBe("Pasted image 20261229150307");
  });
});
