// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { pattiesMotifFromFile, pattiesMotifFromSvg } from "@/lib/pattiesMotif";

describe("Audit gp13-02: pattiesMotif rejects out-of-range SVG paths", () => {
  it("drops a partially finite path with an out-of-range arc, curve, or vertex instead of returning a truncated polygon", async () => {
    const badArc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path fill="#000" d="M 0 0 L 10 0 L 10 10 A 1e400 1e400 0 0 1 0 10 Z"/>
    </svg>`;
    const badCubic = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path fill="#000" d="M 0 0 L 10 0 L 10 10 C 1e400 0 0 1e400 0 10 Z"/>
    </svg>`;
    const badLine = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path fill="#000" d="M 0 0 L 10 0 L 10 10 L 1e400 10 L 0 10 Z"/>
    </svg>`;

    expect(pattiesMotifFromSvg(badArc)).toBeNull();
    expect(pattiesMotifFromSvg(badCubic)).toBeNull();
    expect(pattiesMotifFromSvg(badLine)).toBeNull();
    expect(await pattiesMotifFromFile(new File([badArc], "bad.svg", { type: "image/svg+xml" }))).toBeNull();
  });

  it("keeps valid sibling paths when another path in the same SVG runs out of range", () => {
    const mixed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path fill="#000" d="M 0 0 L 10 0 L 10 10 C 1e400 0 0 1e400 0 10 Z"/>
      <rect x="40" y="40" width="20" height="20" fill="#000"/>
    </svg>`;
    const motif = pattiesMotifFromSvg(mixed);
    expect(motif).toHaveLength(1);
    // Only the 20x20 square remains (4 corners = 8 coordinates), not the damaged path beside it.
    expect(motif![0]).toHaveLength(8);
  });
});
