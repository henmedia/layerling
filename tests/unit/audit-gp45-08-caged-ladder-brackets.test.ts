import { describe, expect, it } from "vitest";
import { cagedLadderLayout } from "@/lib/cagedLadder";
import { cagedLadderPrisms } from "@/lib/cagedLadderGeometry";

describe("audit gp45-08: cagedLadder bracket centers stay within ladder height", () => {
  it("places the bracket center at h / 2 when height is smaller than bracket thickness", () => {
    const single = cagedLadderLayout(0.5, { ladderBrackets: 1, ladderBracketThickness: 10, ladderBracketSetback: 2 });
    expect(single.brackets).toEqual([0.25]);
    expect(single.warnings).not.toContain("bracketsNoRoom");

    const multi = cagedLadderLayout(2, { ladderBrackets: 3, ladderBracketThickness: 10, ladderBracketSetback: 2 });
    expect(multi.brackets).toEqual([1]);
    expect(multi.warnings).toContain("bracketsNoRoom");

    // Built bracket prism still spans [0, h] identically.
    const prisms = cagedLadderPrisms(single);
    const bracketPrisms = prisms.filter((p) => "outline" in p && p.outline.some((pt) => pt.z === 0));
    expect(bracketPrisms.length).toBeGreaterThan(0);
    for (const bp of bracketPrisms) {
      expect(bp.y0).toBe(0);
      expect(bp.y1).toBe(0.5);
    }
  });
});
