import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { createEggGeometry } from "@/lib/eggGeometry";
import { eggLoop, eggPlan, eggWholeOutline, type EggFields } from "@/lib/eggPlan";
import { eggBodySolid } from "@/lib/eggSolid";

/*
 * The egg with a jagged crack in the real kernel, as a groove round it and broken into two shells: each body against its
 * display mesh, and the shells put together again, which must be the hollow egg with nothing missing and nothing twice.
 */

/** Volume, edges left open and the box of a geometry. */
function meshFacts(fields: EggFields) {
  const geometry = createEggGeometry(fields);
  const p = geometry.getAttribute("position");
  const box = geometry.boundingBox!;
  const ids = new Map<string, number>();
  const id = (i: number) => {
    const key = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  let volume = 0;
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2];
    volume += (p.getX(a) * (p.getY(b) * p.getZ(c) - p.getZ(b) * p.getY(c)) - p.getY(a) * (p.getX(b) * p.getZ(c) - p.getZ(b) * p.getX(c)) + p.getZ(a) * (p.getX(b) * p.getY(c) - p.getY(b) * p.getX(c))) / 6;
    const t = [id(a), id(b), id(c)];
    if (new Set(t).size < 3) continue;
    for (let k = 0; k < 3; k += 1) {
      const [from, to] = [t[k], t[(k + 1) % 3]];
      const key = from < to ? `${from}_${to}` : `${to}_${from}`;
      edges.set(key, (edges.get(key) ?? 0) + (from < to ? 1 : -1));
    }
  }
  return { volume, open: [...edges.values()].filter((count) => count !== 0).length, box };
}

const halves = (eggWidth: number, eggHeight: number, extra: EggFields): EggFields => ({ ...extra, eggWidth, eggHeight });

describe("the cracked egg as an exact body", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  const cracks: Array<[string, EggFields]> = [
    ["as it comes", {}],
    ["three high teeth", { eggTeeth: 3, eggToothHeight: 0.6 }],
    ["24 high teeth", { eggTeeth: 24, eggToothHeight: 0.6 }],
    ["even teeth, very low", { eggTeeth: 8, eggToothHeight: 0.02 }],
    ["low", { eggCrackAt: 0.1, eggToothHeight: 0.1 }],
    ["high", { eggCrackAt: 0.9, eggTeeth: 12 }],
    ["high beside a string hole, thick wall", { eggCrackAt: 0.9, eggHole: 20, eggWall: 10 }],
    ["base and hole", { eggBase: 0.4, eggHole: 4 }],
    ["low over the widest base", { eggBase: 0.7, eggHole: 4, eggCrackAt: 0.1, eggToothHeight: 0.6 }],
    ["notches on the widest point", { eggWidest: 0.42, eggCrackAt: 0.52, eggToothHeight: 0.2 }],
    ["tips on the widest point", { eggWidest: 0.5, eggCrackAt: 0.4, eggToothHeight: 0.2, eggTeeth: 4 }],
    ["middle on the widest point", { eggWidest: 0.5, eggCrackAt: 0.5, eggTeeth: 6 }],
    ["wide groove, thin wall", { eggCrackWidth: 10, eggCrackDepth: 10, eggWall: 0.8 }],
    ["fine groove", { eggCrackWidth: 0.2, eggCrackDepth: 0.2 }],
    ["tiny", halves(2, 3, { eggHole: 0.5 })],
    ["large", halves(300, 400, { eggWidest: 0.3 })],
    ["wide", halves(120, 60, {})],
    ["round", halves(60, 60, { eggWidest: 0.5, eggTeeth: 5 })],
  ];
  // Those that ask the most of the kernel; EGG_FIT=all does every one, in some minutes.
  const some = (names: string[]) => cracks.filter(([label]) => names.includes(label) || process.env.EGG_FIT === "all");
  it.each(some(["as it comes", "three high teeth", "high beside a string hole, thick wall", "low over the widest base", "wide groove, thin wall", "tiny", "wide"]))("cracked: %s", { timeout: 120000 }, (_label, extra) => {
    const fields: EggFields = { eggWidth: 45, eggHeight: 60, ...extra, eggParts: "crack" };
    const plan = eggPlan(fields);
    const solid = eggBodySolid(cad, fields);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.getSubShapes(solid, "solid")).toHaveLength(1);
    const mesh = meshFacts(fields);
    expect(mesh.open).toBe(0);
    expect(mesh.volume / cad.getVolume(solid)).toBeGreaterThan(0.985);
    expect(mesh.volume / cad.getVolume(solid)).toBeLessThan(1.002);
    // The groove takes a little away, and only from the outside: the box is the whole egg's.
    const whole = profileExtrusionSolid(cad, { kind: "revolution", loops: [eggLoop(eggWholeOutline(plan))], height: plan.eggHeight });
    const groove = cad.getVolume(whole) - cad.getVolume(solid);
    expect(groove).toBeGreaterThan(0);
    expect(groove).toBeLessThan(0.25 * cad.getVolume(whole));
    expect(mesh.box.min.y).toBeCloseTo(0, 4);
    expect(mesh.box.max.y).toBeCloseTo(plan.eggHeight, 3);
    // Two faces for every tooth on each side of the groove, all of them flat.
    const flat = cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === "plane").length;
    const level = (plan.baseRadius > plan.holeRadius + 1e-9 ? 1 : 0);
    expect(flat).toBe(4 * plan.crack!.teeth + level);
  });

  it.each(some(["as it comes", "three high teeth", "high beside a string hole, thick wall", "low over the widest base", "notches on the widest point", "tiny", "wide"]))("broken: %s", { timeout: 120000 }, (_label, extra) => {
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
