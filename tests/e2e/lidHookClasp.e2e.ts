import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";
import { HOOK_CLASP_PLAY, lidHookClaspMeasures, lidHookClaspSection } from "@/lib/lidHookClasp";

type Solid = { delete?: () => void };
type Kernel = Awaited<ReturnType<typeof Module>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

const SCENE_TO_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];
const WIDTH = 80;
const DEPTH = 60;
const HEIGHT = 40;
const THICKNESS = 2;

/**
 * Hook clasps (Discussion #2348) put together again: the box upright (z up, its front at y = -30) with its bosses and the
 * hooks where they print, the push-in lid turned back over onto the rim; then a front hook swung about its pin.
 */
describe("hook clasps on a lid", () => {
  const build = async (extra: Record<string, unknown>, height = HEIGHT) => {
    const kernel = await Module();
    kernel.setup();
    const { Manifold } = kernel;
    const created: Solid[] = [];
    const keep = <T extends Solid>(value: T) => (created.push(value), value);
    const outer = keep(keep(Manifold.cube([WIDTH, DEPTH, height], true)).translate([0, 0, height / 2]));
    const inner = keep(keep(Manifold.cube([WIDTH - 4, DEPTH - 4, height], true)).translate([0, 0, 2 + height / 2]));
    const box = keep(keep(outer.subtract(inner)).rotate([-90, 0, 0]));
    const options = normalizeLidOptions({ type: "plug", thickness: THICKNESS, latches: 2, latchStyle: "hook", ...extra });
    return { kernel, created, keep, box, options, result: lidForSolid(kernel, box, options) };
  };
  const overlap = (a: Body, b: Body) => {
    const both = a.intersect(b);
    const volume = both.volume();
    both.delete();
    return volume;
  };

  it("print the hooks on their pins clear of the box, hold the lid when up and let it go when swung to the left", async () => {
    const { created, keep, box, options, result } = await build({ latchBack: true });
    try {
      if ("error" in result) throw new Error(JSON.stringify(result.error));
      const latch = result.latch!;
      expect(latch.style).toBe("hook");
      expect(latch.count).toBe(4);
      const up = (solid: Body) => keep(solid.transform(SCENE_TO_UP as never));
      const bosses = up(latch.body);
      const body = keep(up(box).add(bosses));
      const hooks = up(latch.clips!);
      // One hook for each clasp, each with its hole round the pin, clear of the box, its boss and its rest by the play.
      const pieces = hooks.decompose();
      pieces.forEach((piece) => created.push(piece));
      expect(pieces.length).toBe(4);
      for (const piece of pieces) expect(piece.genus()).toBe(1);
      expect(overlap(hooks, body)).toBe(0);
      expect(hooks.minGap(body, 1)).toBeGreaterThan(HOOK_CLASP_PLAY - 0.01);

      // The lid turned back over onto the rim, centred as the box is: it touches neither the bosses nor the hooks, its
      // studs in the hooks' slots.
      const turned = up(result.lid).rotate([180, 0, 0]);
      const lidBox = turned.boundingBox();
      const lid = keep(turned.translate([-(lidBox.min[0] + lidBox.max[0]) / 2, -(lidBox.min[1] + lidBox.max[1]) / 2, HEIGHT + THICKNESS - lidBox.max[2]]));
      expect(overlap(lid, body)).toBeLessThan(0.01);
      expect(overlap(lid, hooks)).toBe(0);
      expect(lid.minGap(hooks, 1)).toBeGreaterThan(HOOK_CLASP_PLAY - 0.01);

      // A front hook swung about its pin (along y), to the left as seen from the front for positive degrees.
      const m = lidHookClaspMeasures(options.hookLength, THICKNESS);
      const hook = pieces.find((piece) => piece.boundingBox().max[1] < -DEPTH / 2 && piece.boundingBox().max[0] < 0)!;
      const hookBox = hook.boundingBox();
      // The pin is as far right of the hook's left end as the hook reaches to the left of it.
      const px = hookBox.min[0] + m.left;
      const pz = HEIGHT + THICKNESS + m.pivotZ;
      const swing = (degrees: number) => keep(keep(keep(hook.translate([-px, 0, -pz])).rotate([0, -degrees, 0])).translate([px, 0, pz]));
      // It cannot go to the right: its foot stands on the rest.
      expect(overlap(swing(-10), body)).toBeGreaterThan(0.1);
      // To the left it swings free of the box and the lid, the stud running out of the slot, until it hangs down.
      for (const degrees of [0, 10, 20, m.release, m.release + 10, 60, 90, 120]) {
        expect(overlap(swing(degrees), body)).toBe(0);
        expect(overlap(swing(degrees), lid)).toBe(0);
      }
      // Up, it holds the lid: lifted, the stud runs into the hook's lip; swung open, the lid comes off.
      const lifted = keep(lid.translate([0, 0, 2]));
      expect(overlap(swing(0), lifted)).toBeGreaterThan(0.5);
      expect(overlap(swing(m.release + 5), lifted)).toBe(0);
      const off = keep(lid.translate([0, 0, 20]));
      expect(overlap(swing(m.release + 5), off)).toBe(0);
    } finally {
      Array.from(new Set(created)).forEach((solid) => solid.delete?.());
    }
  });

  it("lean to the right onto their rest when standing up, so they stay shut by themselves", async () => {
    const kernel = await Module();
    kernel.setup();
    const created: Solid[] = [];
    try {
      for (const length of [12, 16, 22, 30]) {
        const measures = lidHookClaspMeasures(length, THICKNESS);
        const section = lidHookClaspSection(kernel, measures, created);
        // The centroid of the hook's face from its polygons (holes wind the other way, so they take away).
        let area = 0;
        let moment = 0;
        for (const polygon of section.toPolygons()) {
          for (let index = 0; index < polygon.length; index += 1) {
            const [x0, z0] = polygon[index];
            const [x1, z1] = polygon[(index + 1) % polygon.length];
            const cross = x0 * z1 - x1 * z0;
            area += cross / 2;
            moment += ((x0 + x1) * cross) / 6;
          }
        }
        expect(moment / area).toBeGreaterThan(0.5);
      }
    } finally {
      created.forEach((solid) => solid.delete?.());
    }
  });

  it("go opposite a hinge, on a flat lid too, and say why when they cannot be made", async () => {
    const hinged = await build({ hinge: true, latchBack: true, type: "flat" });
    try {
      if ("error" in hinged.result) throw new Error(JSON.stringify(hinged.result.error));
      expect(hinged.result.latch?.count).toBe(2);
      for (const solid of [hinged.result.lid, hinged.result.latch!.body, hinged.result.latch!.clips!]) expect(solid.status()).toBe("NoError");
    } finally {
      hinged.created.forEach((solid) => solid.delete?.());
    }
    const low = await build({}, 15);
    try {
      expect("error" in low.result && low.result.error.code).toBe("latchBodyLow");
    } finally {
      low.created.forEach((solid) => solid.delete?.());
    }
    const crowded = await build({ latches: 4 });
    try {
      expect("error" in crowded.result && crowded.result.error).toEqual({ code: "latchSideShort" });
    } finally {
      crowded.created.forEach((solid) => solid.delete?.());
    }
    const cap = await build({ type: "cap" });
    try {
      expect("error" in cap.result && cap.result.error).toEqual({ code: "latchLidType" });
    } finally {
      cap.created.forEach((solid) => solid.delete?.());
    }
  });
});
