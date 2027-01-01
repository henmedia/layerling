import { beforeAll, describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { buildSectionMeshes } from "@/lib/sectionMeshes";
import { sectionSketchProfile } from "@/lib/sectionSketch";
import { sliceMeshContours, type SectionLoop } from "@/lib/sectionSvg";
import { sectionPlacementWorkplane, type SectionPlaneAxis } from "@/lib/sectionView";
import { cadSketchRegions, sampledPath } from "@/lib/sketchCadProfile";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * "Sketch from cut" through a body with an inlay of another colour: the cut is solid all through, so the sketch has to
 * be as well. The rim of the hole the inlay cuts and the inlay's own outline lie on one another.
 */

const body = (id: string, color: string, size: number, height: number, elevation: number, extra: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "box", color, x: 0, z: 0, elevation, size, width: size, depth: size, height, rotation: 0, ...extra,
} as WorkplaneShape);

const area = (points: Array<{ x: number; z: number }>) => Math.abs(points.reduce((sum, point, index) => {
  const next = points[(index + 1) % points.length];
  return sum + point.x * next.z - next.x * point.z;
}, 0) / 2);

async function sketched(shapes: WorkplaneShape[], axis: SectionPlaneAxis, offset: number) {
  const { meshes } = await buildSectionMeshes(shapes);
  const loops = meshes.flatMap((mesh) => sliceMeshContours(mesh, axis, offset));
  const workplane = sectionPlacementWorkplane({ axis, offset, flipped: false, frame: null });
  const { profile } = sectionSketchProfile(loops, axis, offset, null, workplane);
  const regions = cadSketchRegions(profile!);
  return {
    filled: regions.reduce((sum, { outer, holes }) => sum + area(sampledPath(outer)) - holes.reduce((all, hole) => all + area(sampledPath(hole)), 0), 0),
    holes: regions.reduce((sum, { holes }) => sum + holes.length, 0),
    lines: profile!.segments.length,
  };
}

describe("audit gp55-15: a sketch from a cut through bodies of several colours", () => {
  beforeAll(() => setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href));

  for (const axis of ["x", "y", "z"] as const) {
    it(`is filled where an inlay of another colour fills the hole it cuts, across ${axis}`, async () => {
      const made = await sketched([body("cube", "#ff0000", 30, 30, 0), body("inlay", "#0000ff", 12, 12, 9)], axis, axis === "y" ? 14.3 : 1.3);
      expect(made.filled).toBeCloseTo(900, 3);
      expect(made.holes).toBe(0);
      expect(made.lines).toBe(4);
    });
  }

  it("is filled round a turned and a round inlay as well", async () => {
    const turned = await sketched([body("cube", "#ff0000", 30, 30, 0), body("inlay", "#0000ff", 12, 12, 9, { rotation: 27 })], "y", 14.3);
    expect(turned.filled).toBeCloseTo(900, 3);
    expect(turned.holes).toBe(0);
    const round = await sketched([body("cube", "#ff0000", 30, 30, 0), body("inlay", "#0000ff", 12, 12, 9, { kind: "cylinder" })], "y", 14.3);
    expect(round.filled).toBeCloseTo(900, 3);
    expect(round.holes).toBe(0);
  });

  it("keeps the hole in the inlay, and a hole nothing fills", async () => {
    const drilled = await sketched([body("cube", "#ff0000", 30, 30, 0), body("inlay", "#0000ff", 12, 12, 9), body("drill", "#888888", 6, 40, -5, { hole: true })], "y", 14.3);
    expect(drilled.filled).toBeCloseTo(900 - 36, 0);
    expect(drilled.holes).toBe(1);
  });

  it("keeps the gap round a body that stands free in a hole", async () => {
    const loose = await sketched([body("cube", "#ff0000", 30, 30, 0), body("room", "#888888", 20, 40, -5, { hole: true })], "y", 14.3);
    expect(loose.filled).toBeCloseTo(500, 0);
    expect(loose.holes).toBe(1);
  });
});

describe("audit gp55-15: a cut's outline that runs out and back on one line", () => {
  const workplane = sectionPlacementWorkplane({ axis: "z", offset: 0, flipped: false, frame: null });
  const loop = (...points: Array<[number, number]>): SectionLoop => ({ closed: true, points: points.map(([u, v]) => ({ u, v })) });
  const filled = (points: SectionLoop) => {
    const regions = cadSketchRegions(sectionSketchProfile([points], "z", 0, null, workplane).profile!);
    return { outlines: regions.length, corners: regions[0].outer.points.length, area: area(sampledPath(regions[0].outer)) };
  };

  // As such a cut came out of bodies of two colours: the kernel refused the sketch with it.
  it("leaves the line of no width out", () => {
    const made = filled(loop([-3, -3.999], [-0.782, -3.999], [-0.782, -12.197], [-0.782, -8], [5, -8], [5, 0], [-3, 0]));
    expect(made.outlines).toBe(1);
    expect(made.area).toBeCloseTo(8 * 3.999 + 5.782 * 4.001, 3);
    expect(made.corners).toBe(6);
  });

  it("keeps a narrow tongue that has a width", () => {
    const made = filled(loop([0, 0], [10, 0], [10, 20], [9.98, 5], [0, 5]));
    expect(made.corners).toBe(5);
    expect(made.area).toBeCloseTo(50.15, 2);
  });
});
