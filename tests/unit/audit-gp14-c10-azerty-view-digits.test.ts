import { describe, expect, it } from "vitest";
import { viewFaceForKey } from "@/lib/viewCubeDrag";

// A French keyboard types "-" on the 6 key without Shift, a Czech one "+" on the 1 key. Pressing 6 there zoomed out
// instead of turning to the bottom view. The key's place counts for the view; the real minus and plus keys stay zoom.
describe("view digits on keyboards whose digit keys carry signs", () => {
  it("takes the digit key's place for the view, whatever sign it types", () => {
    expect(viewFaceForKey("-", "Digit6", false)).toBe("bottom");
    expect(viewFaceForKey("+", "Digit1", false)).toBe("front");
    expect(viewFaceForKey("(", "Digit5", false)).toBe("top");
  });

  it("leaves the minus and plus keys of their own as zoom", () => {
    for (const [key, code] of [["-", "Minus"], ["-", "NumpadSubtract"], ["-", "Slash"], ["+", "NumpadAdd"], ["+", "BracketRight"], ["=", "Equal"]]) {
      expect(viewFaceForKey(key, code, false)).toBeUndefined();
    }
  });

  it("still reads a digit typed on the number pad and the digit keys 7 to 0 as no view", () => {
    expect(viewFaceForKey("6", "Numpad6", false)).toBe("bottom");
    expect(viewFaceForKey("_", "Digit8", false)).toBeUndefined();
    expect(viewFaceForKey("7", "Digit7", false)).toBeUndefined();
  });
});
