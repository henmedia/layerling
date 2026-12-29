import { describe, expect, it } from "vitest";
import { overhangFiguresText } from "@/lib/overhangFigures";

describe("Audit gp45-03: overhangFiguresText never prints 0 cm² or a limit-equal angle when overhang area exists", () => {
  it("shows a non-zero area when overhang faces exist below 0.5 mm²", () => {
    const text = overhangFiguresText({
      angle: 45,
      areaMm2: 0.25, // 0.0025 cm² — previously rounded to "0 cm²"
      steepest: { degrees: 60.2, name: "Clip" },
    });
    expect(text).not.toContain(" 0 cm²");
    expect(text).toContain("0.003 cm²");
    expect(text).toContain("60°");
  });

  it("never reports the steepest angle as equal to the limit when faces exceed the limit", () => {
    const text = overhangFiguresText({
      angle: 45,
      areaMm2: 40, // 0.4 cm²
      steepest: { degrees: 45.4, name: "Bracket" },
    });
    expect(text).not.toContain("45° on");
    expect(text).toContain("46°");
    expect(text).toContain("0.4 cm²");
  });

  it("keeps below-limit angles rounded down and normal areas unchanged", () => {
    const below = overhangFiguresText({
      angle: 45,
      areaMm2: 0,
      steepest: { degrees: 44.9, name: "Bracket" },
    });
    expect(below).toContain("44°");

    const normal = overhangFiguresText({
      angle: 45,
      areaMm2: 120,
      steepest: { degrees: 61.8, name: "Bracket" },
    });
    expect(normal).toContain("61°");
    expect(normal).toContain("1.2 cm²");
  });
});
