// The tests of cadEggCrackBroken.part1.e2e.ts to part4.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 3, 5, 7]);
import type { OcctKernel } from "occt-wasm";
import { eggPlan, type EggFields } from "@/lib/eggPlan";
import { eggBodySolid } from "@/lib/eggSolid";
import { initEggCrackKernel, meshFacts, selectEggCrackCases } from "./helpers/cadEggCrackHarness";

/*
 * The egg broken into two shells in the real kernel: each body against its display mesh,
 * and the shells put together again, which must be the hollow egg with nothing missing and nothing twice.
 */

describe("the broken cracked egg as an exact body", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    cad = await initEggCrackKernel();
  });

  it.each(selectEggCrackCases(["as it comes", "three high teeth", "high beside a string hole, thick wall", "low over the widest base", "notches on the widest point", "tiny", "wide"]))("broken: %s", { timeout: 120000 }, (_label, extra) => {
    const fields: EggFields = { eggWidth: 45, eggHeight: 60, ...extra, eggParts: "broken" };
    const plan = eggPlan(fields);
    const crack = plan.crack!;
    const pair = eggBodySolid(cad, fields);
    const solids = cad.getSubShapes(pair, "solid");
    expect(solids).toHaveLength(2);
    const volume = solids.reduce((sum, solid) => sum + cad.getVolume(solid), 0);
    const mesh = meshFacts(fields);
    expect(mesh.open).toBe(0);
    expect(Math.abs(mesh.volume / volume - 1)).toBeLessThan(0.02);
    // Each stands on the plate, and the box is the body's: bounded by its own mesh, as the kernel's box of a face cut
    // along the crack takes in more than the face.
    const boxes = solids.map((solid) => {
      const { positions } = cad.tessellate(solid, { linearDeflection: 0.02 * Math.min(1, plan.eggWidth / 45), angularDeflection: 0.1 });
      const range = (axis: number) => {
        let [low, high] = [Infinity, -Infinity];
        for (let i = axis; i < positions.length; i += 3) { low = Math.min(low, positions[i]); high = Math.max(high, positions[i]); }
        return { low, high };
      };
      return { x: range(0), y: range(1), z: range(2) };
    }).sort((a, b) => a.x.low - b.x.low);
    const size = Math.max(plan.eggWidth, plan.eggHeight);
    for (const [index, [found, own]] of [
      [boxes[0].y.low, 0], [boxes[1].y.low, 0], [Math.max(boxes[0].y.high, boxes[1].y.high), plan.frame.height],
      [boxes[0].x.low, -plan.frame.width / 2], [boxes[1].x.high, plan.frame.width / 2], [boxes[1].x.low - boxes[0].x.high, 6],
      [Math.min(boxes[0].z.low, boxes[1].z.low), -plan.eggWidth / 2], [Math.max(boxes[0].z.high, boxes[1].z.high), plan.eggWidth / 2],
      [mesh.box.min.y, 0], [mesh.box.max.y, plan.frame.height],
    ].entries()) expect(Math.abs(found - own), String(index)).toBeLessThan(size * 1e-3);
    expect(Math.abs(mesh.box.max.x - plan.frame.width / 2)).toBeLessThan(size * 1e-3);
    expect(Math.abs(mesh.box.min.x + plan.frame.width / 2)).toBeLessThan(size * 1e-3);
    // Put together again they are the hollow egg, with no room between them and nowhere twice.
    const [first, second] = solids.map((solid) => ({ solid, box: cad.getBoundingBox(solid) })).sort((a, b) => a.box.xmin - b.box.xmin).map((entry) => entry.solid);
    const lower = cad.transform(first, [1, 0, 0, -plan.lowerX, 0, -1, 0, crack.top, 0, 0, -1, 0]);
    const upper = cad.translate(second, -plan.upperX, crack.bottom, 0);
    expect(cad.getVolume(cad.common(lower, upper))).toBeLessThan(1e-4 * volume);
    const closed = cad.fuse(lower, upper);
    expect(cad.getVolume(closed)).toBeCloseTo(volume, Math.max(0, 3 - Math.round(Math.log10(volume))));
  });

  // Without a string hole the upper shell's inside ends on the axis; the height's last digit put its arc beside it, and
  // about every sixteenth broken egg, most of them with a wall of its own, was refused by the kernel.
  it("broken: closed at the tip, whatever its wall", { timeout: 120000 }, () => {
    const fields: EggFields = { eggParts: "broken", eggWidth: 27.21, eggHeight: 27.06, eggWidest: 0.55, eggWall: 5.83, eggTeeth: 3, eggToothHeight: 0.16 };
    const pair = eggBodySolid(cad, fields);
    expect(cad.getSubShapes(pair, "solid")).toHaveLength(2);
    expect(cad.isValid(pair)).toBe(true);
    expect(Math.abs(meshFacts(fields).volume / cad.getVolume(pair) - 1)).toBeLessThan(0.02);
  });
});
