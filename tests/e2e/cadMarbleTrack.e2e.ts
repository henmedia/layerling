import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { cadModifierEnclosureForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { meshForShape } from "@/lib/editorMeshCore";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { marbleTrackLayout, marbleTrackNaturalSize, type MarbleTrackFields } from "@/lib/marbleTrack";
import { marbleTrackTriangles } from "@/lib/marbleTrackGeometry";
import { marbleTrackSolid } from "@/lib/marbleTrackSolid";
import { MARBLE_TRACK_CASES, marbleTrackVolume } from "../unit/marbleTrackCases";

/*
 * The marble track's exact body (marbleTrackSolid.ts) from the real kernel: valid, one solid, of the volume its measures
 * give, in the box its mesh fills, and turning the way the mesh turns.
 */

let cad: OcctKernel;

beforeAll(async () => {
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
});

/** The middle of the mesh's volume: a track mirrored or turned the wrong way has it elsewhere. */
function meshCentre(fields: MarbleTrackFields) {
  const p = marbleTrackTriangles(fields);
  let volume = 0;
  const sum = [0, 0, 0];
  for (let i = 0; i < p.length; i += 9) {
    const v = p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
    volume += v;
    for (let axis = 0; axis < 3; axis += 1) sum[axis] += (v * (p[i + axis] + p[i + 3 + axis] + p[i + 6 + axis])) / 4;
  }
  return sum.map((value) => value / volume);
}

describe("the marble track's exact body", () => {
  it.each(MARBLE_TRACK_CASES)("%s", (_name, fields) => {
    const solid = marbleTrackSolid(cad, fields);
    try {
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.isSolid(solid)).toBe(true);
      expect(Math.abs(cad.getVolume(solid) / marbleTrackVolume(fields) - 1)).toBeLessThan(1e-4);
      const { width, depth, height } = marbleTrackNaturalSize(fields);
      const box = cad.getBoundingBox(solid);
      expect(Math.abs(box.ymin)).toBeLessThan(0.01);
      expect(Math.abs(box.ymax - height)).toBeLessThan(0.01);
      expect(box.xmax - box.xmin).toBeGreaterThan(width - 0.01);
      expect(box.zmax - box.zmin).toBeGreaterThan(depth - 0.01);
      const centre = cad.getCenterOfMass(solid);
      const drawn = meshCentre(fields);
      expect(Math.hypot(centre.x - drawn[0], centre.y - drawn[1], centre.z - drawn[2])).toBeLessThan(0.15);
      const pins = marbleTrackLayout(fields).pins;
      const holes = cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === "cylinder" && cad.getSurfaceArea(face) < 40);
      if (pins) expect(holes.length).toBeGreaterThanOrEqual(4);
    } finally {
      cad.release(solid);
    }
  });

  it.each([
    ["turned and mirrored", { rotation: 35, rotationX: 20, mirrorX: true }],
    ["stretched", { width: 120, height: 30 }],
    ["stretched and turned", { width: 140, depth: 50, height: 35, rotation: 30 }],
    ["stretched, turned and mirrored", { width: 140, depth: 50, height: 35, rotation: 30, mirrorX: true }],
    ["larger as a whole", { width: 300, depth: 300, height: 60, rotation: 75, rotationZ: 12 }],
  ] as [string, Partial<WorkplaneShape>][])("stands where the mesh stands, %s", (_name, place) => {
    const fields: MarbleTrackFields = { marbleTrackType: "curve", marbleTrackAngle: 135 };
    const size = marbleTrackNaturalSize(fields);
    const shape = { id: "t", name: "Marble track", kind: "marbleTrack", color: "#fff", x: 12, z: -9, elevation: 4, rotation: 0, size: size.width, ...size, ...fields, ...place } as WorkplaneShape;
    const mesh = meshForShape(shape)!;
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const part = cadModifierEnclosureForShape(shape)!;
    const built = enclosurePartSolid(cad, part);
    const placed = applyCadTransform(cad, built, part.transform);
    try {
      expect(cad.isValid(placed)).toBe(true);
      expect(cadProfileSolidMismatch(cad, placed, expected)).toBeNull();
      expect(Math.abs(cad.getVolume(placed)) / Math.abs(expected.volume)).toBeCloseTo(1, 2);
    } finally {
      if (placed !== built) cad.release(placed);
      cad.release(built);
    }
  });
});
