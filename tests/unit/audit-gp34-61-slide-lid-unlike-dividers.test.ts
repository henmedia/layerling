import Module from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

/**
 * A slide-in lid runs its bumps on a line and on its mirror image where the same walls cross both. Walls up to 0.2 mm
 * apart counted as the same, but the bumps were set by the one side alone: a divider thicker on the other side then left
 * the lid no rest, and a back wall standing further in there ran into a bump with the lid shut.
 */
let kernel: Awaited<ReturnType<typeof Module>>;
type Body = ReturnType<(typeof kernel)["Manifold"]["cube"]>;
beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});

const block = (from: number[], to: number[]) => kernel.Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]]).translate(from as [number, number, number]);

/** A box 40 wide, 20 high, 80 long with a divider along its middle, one across on the left and one on the right; `step` sets the back wall further in on the right. */
function box(left: [number, number], right: [number, number], step = 0): Body {
  let body = block([-20, 0, -40], [20, 20, 40]).subtract(block([-18, 2, -38], [18, 21, 38]))
    .add(block([-0.6, 1, -39], [0.6, 20, 39]))
    .add(block([-19, 1, left[0]], [0, 20, left[1]]))
    .add(block([0, 1, right[0]], [19, 20, right[1]]));
  if (step) body = body.add(block([0, 1, -39], [19, 20, -38 + step]));
  return body;
}

function lidOf(body: Body, given: Partial<LidOptions>) {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "slide", thickness: 3, clickBumps: true, slideStops: true, ...given }));
  if ("error" in result) throw new Error(result.error.code);
  const turned = result.lid.rotate([180, 0, 0]);
  const at = turned.boundingBox();
  const closed = turned.translate([-(at.min[0] + at.max[0]) / 2, 20 - at.max[1], 40 - at.max[2]]);
  const cut = body.subtract(result.slide!.cuts);
  const overlap = (out: number) => closed.translate([0, 0, out]).intersect(cut).volume();
  // Whether the lid stands free somewhere with the divider between its two far bumps, held before and behind.
  let from: number | null = null;
  let rests = 0;
  for (let step = 50; step <= 400; step += 1) {
    const free = overlap(step / 10) < 1e-6;
    if (free && from === null) from = step;
    if (!free && from !== null) {
      if (from > 50 && step - from < 20) rests += 1;
      from = null;
    }
  }
  return { slide: result.slide!, lid: result.lid, shut: overlap(0), rests };
}

describe("audit gp34-61: a slide-in lid over dividers that are not quite alike on both sides", () => {
  it("stops at them, also with a tight fit", () => {
    for (const given of [{ gap: 0.1, clickBumpHeight: 0.4 }, { gap: 0.15, clickBumpHeight: 0.6 }]) {
      const { slide, shut, rests } = lidOf(box([-12, -10], [-12.19, -9.81]), given);
      expect(slide.stops).toBe(1);
      expect(shut).toBeLessThan(1e-6);
      expect(rests, JSON.stringify(given)).toBe(1);
    }
  });

  it("lies free when shut where the back wall stands a little further in on one side", () => {
    const { shut } = lidOf(box([-12, -10], [-12.19, -9.81], 0.18), { gap: 0.1, clickBumpHeight: 0.8 });
    expect(shut).toBeLessThan(1e-6);
  });

  it("keeps the bumps on both sides where the dividers are alike, or nearly", () => {
    for (const right of [[-12, -10], [-12.03, -9.98]] as [number, number][]) {
      const { lid, rests } = lidOf(box([-12, -10], right), { gap: 0.1, clickBumpHeight: 0.4 });
      expect(rests).toBe(1);
      const bumps = (from: number, to: number) => lid.trimByPlane([1, 0, 0], from).trimByPlane([-1, 0, 0], -to).volume();
      expect(bumps(-15, 0)).toBeCloseTo(bumps(0, 15), 2);
    }
  });
});
