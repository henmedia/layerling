import { describe, expect, it } from "vitest";
import { DEFAULT_PATTIES, normalizePatties, PATTIES_PRESETS, pattiesNaturalSize, pattiesPlan, pattiesTiltShift, type PattiesLoop, type PattiesSettings } from "@/lib/pattiesPattern";

function inside(loop: PattiesLoop, p: { x: number; y: number }) {
  let hit = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
    const a = loop[i];
    const b = loop[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

// Antigravity round 39, point 14.3: on a fan cut to wrap seamlessly round a vessel, the openings that slope through the
// plate kept only half a bar from the fan's slanted sides, so where they lean they came out through the side.
describe("Patties: sloping openings on a seamless fan", () => {
  it("stay within the plate at the top and at the bottom", () => {
    const out: string[] = [];
    let filled = 0;
    for (const pattern of Object.keys(PATTIES_PRESETS) as PattiesSettings["pattern"][]) {
      for (const fanSide of [30, 60, 90, 120]) {
        const settings: PattiesSettings = normalizePatties({ ...DEFAULT_PATTIES, ...PATTIES_PRESETS[pattern], pattern, outline: "fan", fanTop: 80, fanBottom: 50, fanSide, seamless: true, mode: "stencil", tilt: 40 });
        const size = pattiesNaturalSize(settings, 10, 10);
        const height = 6;
        const plan = pattiesPlan(settings, size.width, size.depth, height);
        const lean = Math.abs(pattiesTiltShift(settings, height)) / 2;
        expect(lean).toBeGreaterThan(1);
        if (plan.figures.length) filled += 1;
        for (const figure of plan.figures) {
          if (figure.some((p) => [lean, -lean].some((by) => !inside(plan.outline, { x: p.x, y: p.y + by })))) out.push(`${pattern} ${fanSide}`);
        }
      }
    }
    expect(filled).toBeGreaterThan(20);
    expect([...new Set(out)]).toEqual([]);
  });
});
