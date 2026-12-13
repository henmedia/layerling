import { describe, expect, it } from "vitest";
import { forEachShapeWorldPoint, meshAabb } from "@/lib/editorMeshCore";
import { undersideOffset, undersideOffsetFromBox } from "@/lib/positionUnderside";
import type { WorkplaneShape } from "@/types/layerling";

// Antigravity round 40, points 18 and 29: boxes of imports read without walking every corner must be the very
// boxes the corners give.

function randomPositions(triangles: number, seed: number) {
  let state = seed;
  const next = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  const positions: number[] = [];
  for (let index = 0; index < triangles * 9; index += 1) positions.push((next() - 0.5) * 37.3 + (index % 3 === 1 ? 4.1 : -2.7));
  return positions;
}

function meshShape(patch: Partial<WorkplaneShape>, seed: number): WorkplaneShape {
  return {
    id: `m${seed}`,
    name: "Mesh",
    kind: "mesh",
    x: 3.3,
    z: -7.1,
    elevation: 1.7,
    width: 10,
    depth: 10,
    height: 10,
    size: 10,
    rotation: 0,
    color: "#888888",
    hole: false,
    importedMesh: { positions: randomPositions(400, seed), baseWidth: 37.3, baseDepth: 37.3, baseHeight: 37.3, triangleCount: 400, sourceFormat: "json" },
    ...patch,
  } as WorkplaneShape;
}

function walkedBox(shape: WorkplaneShape) {
  const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity };
  forEachShapeWorldPoint(shape, (x, y, z) => {
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
    box.minZ = Math.min(box.minZ, z);
    box.maxZ = Math.max(box.maxZ, z);
  });
  return box;
}

describe("ag40 F: boxes of imports", () => {
  it("an import that is stretched or mirrored but not turned has the box its corners give, to the last bit", () => {
    let seed = 1;
    for (const width of [10, 3.3333, 0.07, 123.456])
      for (const height of [10, 7.77, 0.5])
        for (const mirrorX of [false, true])
          for (const mirrorY of [false, true])
            for (const mirrorZ of [false, true]) {
              const shape = meshShape({ width, depth: width * 1.37, height, mirrorX, mirrorY, mirrorZ }, (seed += 1));
              expect(meshAabb(shape)).toEqual(walkedBox(shape));
            }
  });

  it("turned imports and many turned copies of one import keep their own boxes", () => {
    const first = meshShape({}, 99);
    for (let turn = 0; turn < 80; turn += 1) {
      const copy = { ...first, id: `c${turn}`, rotation: turn * 4.5, rotationX: turn % 7 === 0 ? 30 : 0 };
      const box = meshAabb(copy);
      const walked = walkedBox(copy);
      (Object.keys(walked) as Array<keyof typeof walked>).forEach((key) => expect(box[key]).toBeCloseTo(walked[key], 9));
    }
  });

  it("the underside offset from a box already measured equals the one measured anew", () => {
    const tilted = meshShape({ rotationX: 35, rotationZ: 12 }, 7);
    expect(undersideOffsetFromBox(tilted, meshAabb(tilted))).toBe(undersideOffset(tilted));
    const flat = meshShape({}, 8);
    expect(undersideOffsetFromBox(flat, meshAabb(flat))).toBe(0);
  });
});

describe("ag40 F: Make exact refuses a mesh too large before welding it", () => {
  it("counts the triangles weldMesh keeps, degenerate and NaN corners included", async () => {
    const { weldedTriangleCountAbove } = await import("@/lib/cadMeshExact");
    const { weldMesh } = await import("@/lib/meshSurfaceSegments");
    let state = 5;
    const next = () => {
      state = (state * 1664525 + 1013904223) % 4294967296;
      return state / 4294967296;
    };
    for (let round = 0; round < 40; round += 1) {
      const triangles = 50 + Math.floor(next() * 200);
      const positions: number[] = [];
      for (let t = 0; t < triangles; t += 1) {
        const corners: number[][] = [];
        for (let c = 0; c < 3; c += 1) {
          const roll = next();
          // Some corners fall on another's grid point (to 1e-5), a few are NaN or -0.
          if (c > 0 && roll < 0.2) corners.push(corners[0].map((v) => v + (next() - 0.5) * 2e-5));
          else if (roll < 0.23) corners.push([Number.NaN, 0, -0]);
          else corners.push([Math.round(next() * 40) / 4, Math.round(next() * 40) / 4, -0]);
        }
        corners.forEach((corner) => positions.push(...corner));
      }
      const indices = round % 2 ? undefined : Array.from({ length: triangles * 3 }, (_, k) => k);
      const kept = weldMesh(positions, indices).triangles.length;
      for (const limit of [0, kept - 1, kept, kept + 1, Math.floor(triangles / 2)]) {
        if (limit < 0) continue;
        expect(weldedTriangleCountAbove(positions, indices, limit)).toBe(kept > limit);
      }
    }
  });
});

describe("ag40 F: the box of an import along a workplane", () => {
  it("is the box of its mesh's corners along those axes", async () => {
    const { frameAabb } = await import("@/lib/alignSize");
    const { cuboidAlongAxes } = await import("@/lib/alignFrame");
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const tilt = (degrees: number) => {
      const r = (degrees * Math.PI) / 180;
      return { x: { x: Math.cos(r), y: Math.sin(r), z: 0 }, y: { x: -Math.sin(r), y: Math.cos(r), z: 0 }, z: { x: 0, y: 0, z: 1 } };
    };
    let seed = 300;
    for (const patch of [{}, { rotation: 33 }, { rotationX: 25, mirrorY: true }, { width: 4.4, mirrorX: true, rotationZ: 70 }]) {
      for (const degrees of [17, 45, 89]) {
        const shape = meshShape(patch, (seed += 1));
        const axes = tilt(degrees);
        const fast = frameAabb(shape, axes);
        const old = cuboidAlongAxes(meshForShape(shape).vertices, axes)!;
        (Object.keys(old) as Array<keyof typeof old>).forEach((key) => {
          expect(fast[key]).toBe(old[key]);
        });
      }
    }
  });
});
