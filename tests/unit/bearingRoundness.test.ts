import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { bearingMeasures, bearingSegments, createBearingGeometry, DEFAULT_BEARING_SEGMENTS, MAX_BEARING_SEGMENTS } from "@/lib/bearingGeometry";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { meshForShape } from "@/lib/editorMeshCore";
import { clipboardShape, libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const asset = libraryShapeAssets.find((entry) => entry.id === "bearing")!;

function make(outer: number, bore: number, clearance: number): WorkplaneShape {
  return makeShapeFromAsset(asset, { x: 0, z: 0 }, { bearingOuterDiameter: outer, bearingBore: bore, bearingWidth: 10, bearingClearance: clearance });
}

/** The narrowest gap between the rings while the inner one is turned through one side; 0 when they touch or overlap. */
function gapWhileTurning(shape: WorkplaneShape) {
  const geometry = createBearingGeometry(shape);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: Float32Array.from(position.array),
    triVerts: index ? new Uint32Array(index.array) : Uint32Array.from({ length: position.count }, (_, i) => i),
  });
  mesh.merge();
  const [first, second] = runtime.Manifold.ofMesh(mesh).decompose();
  const [inner, outer] = first.boundingBox().max[0] < second.boundingBox().max[0] ? [first, second] : [second, first];
  let gap = Infinity;
  for (let step = 0; step < 4; step += 1) {
    const turned = inner.rotate([0, (step / 4) * (360 / bearingSegments(shape)), 0]);
    gap = Math.min(gap, turned.intersect(outer).volume() > 1e-6 ? 0 : turned.minGap(outer, 2 * bearingMeasures(shape).clearance));
  }
  return gap;
}

describe("a new bearing keeps its play at every size", () => {
  it.each([
    [22, 8, 0.4], [60, 40, 0.1], [100, 70, 0.1], [150, 110, 0.1], [200, 150, 0.1], [300, 200, 0.1], [300, 200, 0.05], [300, 200, 0.4],
  ])("outer %d mm, bore %d mm, play %d mm", (outer, bore, clearance) => {
    const gap = gapWhileTurning(make(outer, bore, clearance));
    expect(gap).toBeGreaterThan(clearance - Math.min(0.015, clearance * 0.15) - 2e-3);
    expect(gap).toBeLessThan(clearance + 2e-3);
  });

  it("takes a multiple of four sides within its bounds, and the ordinary sizes keep 64", () => {
    for (const [outer, bore] of [[22, 8], [16, 5], [28, 12]]) expect(bearingSegments(make(outer, bore, 0.4))).toBe(DEFAULT_BEARING_SEGMENTS);
    for (const outer of [40, 97, 180, 300]) {
      for (const clearance of [0.05, 0.1, 0.2, 2]) {
        const sides = bearingSegments(make(outer, outer * 0.95, clearance));
        expect(sides % 4).toBe(0);
        expect(sides).toBeGreaterThanOrEqual(DEFAULT_BEARING_SEGMENTS);
        expect(sides).toBeLessThan(MAX_BEARING_SEGMENTS);
      }
    }
  });

  it("follows the size when a new bearing is changed later, and one saved before keeps its 64 sides", () => {
    const fresh = make(22, 8, 0.1);
    expect(fresh.bearingV2).toBe(true);
    const grown = canonicalizeShape({ ...fresh, bearingOuterDiameter: 200, bearingBore: 150 });
    expect(bearingSegments(grown)).toBeGreaterThan(100);

    const { bearingV2: _dropped, ...rest } = make(200, 150, 0.1);
    const old = canonicalizeShape(rest as WorkplaneShape);
    expect("bearingV2" in old && old.bearingV2 !== undefined).toBe(false);
    expect(bearingSegments(old)).toBe(DEFAULT_BEARING_SEGMENTS);
    // The old look is really the welded one: without the new sides this file's first test would fail.
    expect(gapWhileTurning(old)).toBe(0);
    expect(meshForShape(old).vertices.length).toBeLessThan(meshForShape({ ...old, bearingV2: true }).vertices.length);
    expect(shapeGeometrySignature(old)).not.toBe(shapeGeometrySignature({ ...old, bearingV2: true }));
    expect(workplaneShapesEqual(old, { ...old, bearingV2: true })).toBe(false);
    expect(clipboardShape(old)?.bearingV2).toBeUndefined();
    expect(clipboardShape(fresh)?.bearingV2).toBe(true);
  });
});
