import { describe, expect, it } from "vitest";
import { sameLightOutline } from "@/lib/editorLightLetters";

describe("the outline of a line that crosses itself", () => {
  const eight = (width: number, turn = 1) => ({ rings: [[[0, 0], [width, 10 * turn], [width, 0], [0, 10 * turn]]] as [number, number][][] });
  it("is the same as itself when both halves are as large, and not as another one", () => {
    expect(sameLightOutline(eight(10), eight(10))).toBe(true);
    expect(sameLightOutline(eight(10), eight(12))).toBe(false);
  });
});
