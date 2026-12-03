import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { meshForShape } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { bedOverhangs, shapeBedFootprint, shapeVerticalExtent } from "@/lib/printBed";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// The plate warning took a body's plain box: a leaning top, a top wider than the box, and the corners of a square
// turned half way up reached past the plate without a word, and a twist about a pivot swung out further still.
function body(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "b", name: "B", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 30, rotation: 0,
    ...overrides,
  } as WorkplaneShape);
}

function meshExtent(shape: WorkplaneShape) {
  const extent = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const [x, y, z] of meshForShape(shape).vertices) {
    extent.minX = Math.min(extent.minX, x);
    extent.maxX = Math.max(extent.maxX, x);
    extent.minZ = Math.min(extent.minZ, z);
    extent.maxZ = Math.max(extent.maxZ, z);
    extent.minY = Math.min(extent.minY, y);
    extent.maxY = Math.max(extent.maxY, y);
  }
  return extent;
}

/** The plain turned box, as the footprint was before. */
function plainBox(shape: WorkplaneShape) {
  const half = new THREE.Vector3(shapeWidth(shape) / 2, shape.height / 2, shapeDepth(shape) / 2);
  const turn = quaternionForShape(shape);
  const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, reach: 0 };
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const corner = new THREE.Vector3(sx * half.x, sy * half.y, sz * half.z).applyQuaternion(turn);
    box.minX = Math.min(box.minX, corner.x);
    box.maxX = Math.max(box.maxX, corner.x);
    box.minZ = Math.min(box.minZ, corner.z);
    box.maxZ = Math.max(box.maxZ, corner.z);
    box.reach = Math.max(box.reach, Math.abs(corner.y));
  }
  const centre = (shape.elevation ?? 0) + shape.height / 2;
  return { minX: shape.x + box.minX, maxX: shape.x + box.maxX, minZ: shape.z + box.minZ, maxZ: shape.z + box.maxZ, minY: centre - box.reach, maxY: centre + box.reach };
}

let seed = 11;
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];

describe("the plate warning with a taper, a lean or a twist", () => {
  it("keeps the box of a body with none of them, to the bit", () => {
    for (let index = 0; index < 300; index += 1) {
      const shape = body({
        kind: pick(["box", "cylinder", "star", "roundedBox"] as const),
        x: random() * 200 - 100, z: random() * 200 - 100, elevation: random() * 20,
        width: 1 + random() * 80, depth: 1 + random() * 80, height: 1 + random() * 80,
        rotation: random() * 360, rotationX: pick([0, 90, random() * 360]), rotationZ: pick([0, 45, random() * 360]),
        mirrorX: random() < 0.3,
      });
      const before = plainBox(shape);
      const footprint = shapeBedFootprint(shape);
      const vertical = shapeVerticalExtent(shape);
      expect([footprint.minX, footprint.maxX, footprint.minZ, footprint.maxZ, vertical.minY, vertical.maxY]).toEqual([before.minX, before.maxX, before.minZ, before.maxZ, before.minY, before.maxY]);
    }
  });

  it("warns of a top leaning past the plate, a flared top and a square twisted on itself", () => {
    // A 20 x 20 x 30 box 85 mm right of the middle of a 200 mm plate: its own box ends 5 mm inside the edge.
    const at = { x: 85 };
    expect(bedOverhangs([body(at)], 200, 200)).toEqual([]);
    expect(bedOverhangs([body({ ...at, extrudeTopOffsetX: 30 })], 200, 200)[0]?.right).toBeCloseTo(25, 6);
    expect(bedOverhangs([body({ ...at, taperTopWidth: 40, taperTopDepth: 40 })], 200, 200)[0]?.right).toBeCloseTo(5, 6);
    // Turned 45 degrees half way up, the square reaches 10 * sqrt 2 from its middle.
    expect(bedOverhangs([body({ x: 90, extrudeTwist: 90 })], 200, 200)[0]?.right).toBeCloseTo(10 * Math.SQRT2 - 10, 2);
    // Twisted about a corner the box swings out by its whole width.
    expect(shapeBedFootprint(body({ extrudeTwist: 90, rotationPivot: [0.5, 0, 0.5] })).maxX).toBeCloseTo(30, 6);
    // On a round plate 200 mm across, the leaning top reaches past the edge.
    expect(bedOverhangs([body({ x: 70, extrudeTopOffsetX: 30 })], 200, 200, undefined, true)[0]?.edge).toBeCloseTo(Math.hypot(110, 10) - 100, 2);
  });

  it("measures the height of a leaning body laid on its side", () => {
    // Laid over by 90 degrees about Z, the 30 mm lean of its top stands up.
    const laid = body({ extrudeTopOffsetX: 30, rotationZ: 90, elevation: 0 });
    const mesh = meshExtent(laid);
    const vertical = shapeVerticalExtent(laid);
    expect(vertical.maxY - vertical.minY).toBeCloseTo(mesh.maxY - mesh.minY, 6);
    expect(vertical.maxY - vertical.minY).toBeCloseTo(50, 6);
  });

  it("never reports less than the body's mesh, whatever taper, lean, twist, pivot, mirror and turn", () => {
    for (let index = 0; index < 120; index += 1) {
      const overrides: Partial<WorkplaneShape> = {
        kind: pick(["box", "roundedBox", "cylinder", "star", "heart", "slot", "polygon"] as const),
        x: random() * 100 - 50, z: random() * 100 - 50, elevation: random() * 10,
        width: 5 + random() * 40, depth: 5 + random() * 40, height: 5 + random() * 40,
        rotation: pick([0, 30, random() * 360]), rotationX: pick([0, 0, 90, random() * 180]), rotationZ: pick([0, 0, 45]),
        mirrorX: random() < 0.2, mirrorY: random() < 0.1, mirrorZ: random() < 0.2,
      };
      if (random() < 0.6) overrides.extrudeTwist = random() * 400 - 200;
      if (random() < 0.4) Object.assign(overrides, { extrudeTopOffsetX: random() * 40 - 20, extrudeTopOffsetZ: random() * 40 - 20 });
      if (random() < 0.4) Object.assign(overrides, { taperTopWidth: 2 + random() * 50, taperTopDepth: 2 + random() * 50 });
      if (random() < 0.2) overrides.rotationPivot = [random() - 0.5, 0, random() - 0.5];
      const shape = body(overrides);
      const mesh = meshExtent(shape);
      const footprint = shapeBedFootprint(shape);
      const vertical = shapeVerticalExtent(shape);
      // The twist is followed in 2 degree steps, the mesh in bands of its own: a hair apart at most.
      const hair = 0.01;
      expect(footprint.minX).toBeLessThanOrEqual(mesh.minX + hair);
      expect(footprint.maxX).toBeGreaterThanOrEqual(mesh.maxX - hair);
      expect(footprint.minZ).toBeLessThanOrEqual(mesh.minZ + hair);
      expect(footprint.maxZ).toBeGreaterThanOrEqual(mesh.maxZ - hair);
      expect(vertical.minY).toBeLessThanOrEqual(mesh.minY + hair);
      expect(vertical.maxY).toBeGreaterThanOrEqual(mesh.maxY - hair);
    }
  }, 60_000);
});
