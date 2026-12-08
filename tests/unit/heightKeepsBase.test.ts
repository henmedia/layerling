import { describe, expect, it } from "vitest";
import { forEachShapeWorldPoint } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { patchWithResizeAnchor } from "@/components/workplane/viewportResize";
import type { WorkplaneShape } from "@/types/layerling";
import * as THREE from "three";

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box",
    name: "Box",
    kind: "box",
    color: "#ff9e2c",
    x: 5,
    z: -3,
    elevation: 12,
    size: 20,
    width: 20,
    depth: 20,
    height: 10,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

/** The middle of the bottom face in the world: the centre less half the height along the body's own up axis. */
function baseCentre(shape: WorkplaneShape) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(shape));
  return new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z).addScaledVector(up, -shape.height / 2);
}

describe("a height change keeps the base of a turned body in place (forum, DrJones)", () => {
  it("leaves a body that is not turned to the plain patch", () => {
    const patch = { height: 25 };
    expect(heightPatchKeepingBase(box(), patch)).toBe(patch);
  });

  it("keeps the middle of the base where it was on a body turned about X and about its own axis", () => {
    for (const turned of [{ rotationX: 45 }, { rotationX: 90, rotation: 291.8, rotationZ: 90 }, { rotationZ: 30, rotation: 20 }]) {
      const before = box(turned);
      const patch = heightPatchKeepingBase(before, { height: 25 });
      const after = { ...before, ...patch };
      const a = baseCentre(before);
      const b = baseCentre(after);
      expect(b.x).toBeCloseTo(a.x, 6);
      expect(b.y).toBeCloseTo(a.y, 6);
      expect(b.z).toBeCloseTo(a.z, 6);
      expect(after.height).toBe(25);
    }
  });

  it("also keeps it when the body gets lower", () => {
    const before = box({ rotationX: 45 });
    const after = { ...before, ...heightPatchKeepingBase(before, { height: 4 }) };
    expect(baseCentre(after).distanceTo(baseCentre(before))).toBeLessThan(1e-6);
  });

  it("does not touch a patch that sets the position itself or does not change the height", () => {
    const turned = box({ rotationX: 45 });
    const placed = { height: 25, elevation: 3 };
    expect(heightPatchKeepingBase(turned, placed)).toBe(placed);
    const same = { height: 10 };
    expect(heightPatchKeepingBase(turned, same)).toBe(same);
    const width = { width: 30 };
    expect(heightPatchKeepingBase(turned, width)).toBe(width);
  });
});

/** The lowest and highest level of a body's mesh along its own turned up axis, and its lowest point in the world. */
function slab(shape: WorkplaneShape) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(shape));
  let low = Infinity;
  let high = -Infinity;
  let minY = Infinity;
  forEachShapeWorldPoint(shape, (x, y, z) => {
    const level = x * up.x + y * up.y + z * up.z;
    low = Math.min(low, level);
    high = Math.max(high, level);
    minY = Math.min(minY, y);
  });
  return { low, high, minY };
}

/** A lopsided imported body: a wide base and a small top face pushed into one corner. */
function lopsidedMesh(): Partial<WorkplaneShape> {
  const base = [[-10, 0, -10], [10, 0, -10], [10, 0, 10], [-10, 0, 10]];
  const top = [[2, 10, 2], [10, 10, 2], [10, 10, 10], [2, 10, 10]];
  const corners: number[][] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => corners.push(a, b, c, a, c, d);
  quad(base[0], base[1], base[2], base[3]);
  quad(top[0], top[1], top[2], top[3]);
  for (let side = 0; side < 4; side += 1) quad(base[side], base[(side + 1) % 4], top[(side + 1) % 4], top[side]);
  return {
    kind: "mesh",
    importedMesh: { positions: corners.flat(), baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: corners.length / 3, sourceFormat: "json" },
  };
}

describe("a height change keeps the base of a mirrored body in place too", () => {
  const kinds: Partial<WorkplaneShape>[] = [{}, { kind: "cone", baseRadius: 10, topRadius: 2 }, lopsidedMesh()];
  const turns: Partial<WorkplaneShape>[] = [{ rotation: 30 }, { rotationX: 45 }, { rotationZ: 30, rotation: 20 }, { rotationX: 90, rotation: 291.8, rotationZ: 90 }];
  const mirrors: Partial<WorkplaneShape>[] = [{}, { mirrorY: true }, { mirrorX: true }, { mirrorZ: true }, { mirrorX: true, mirrorY: true, mirrorZ: true }];

  it("leaves a mirrored body that is only turned about its own axis at its elevation, as one that is not turned", () => {
    const before = box({ rotation: 30, mirrorY: true, elevation: 0 });
    const patch = heightPatchKeepingBase(before, { height: 20 });
    // It went down to -10: the mirror had turned the up axis round.
    expect(patch.elevation).toBeCloseTo(0, 6);
    expect(patch.x).toBeCloseTo(before.x, 6);
    expect(patch.z).toBeCloseTo(before.z, 6);
    expect(heightPatchKeepingBase(box({ mirrorY: true, elevation: 0 }), { height: 20 }).elevation).toBeUndefined();
  });

  it("keeps the base of a leaning body mirrored in Y where it was", () => {
    const before = box({ rotationX: 45, mirrorY: true });
    const after = { ...before, ...heightPatchKeepingBase(before, { height: 20 }) };
    // The base went 10 mm along the axis and the top stayed.
    expect(baseCentre(after).distanceTo(baseCentre(before))).toBeLessThan(1e-6);
    expect(topCentre(after).distanceTo(topCentre(before))).toBeCloseTo(10, 6);
  });

  it("holds the lower face of the mesh itself, for a box, a cone and an import, turned and mirrored any way", () => {
    for (const kind of kinds) for (const turn of turns) for (const mirror of mirrors) {
      const before = box({ ...kind, ...turn, ...mirror });
      const after = { ...before, ...heightPatchKeepingBase(before, { height: 20 }) };
      const a = slab(before);
      const b = slab(after);
      expect(b.low).toBeCloseTo(a.low, 4);
      expect(b.high).toBeCloseTo(a.high + 10, 4);
      // The body moves along its own axis only.
      const move = new THREE.Vector3(after.x - before.x, (after.elevation ?? 0) + 10 - ((before.elevation ?? 0) + 5), after.z - before.z);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(before));
      expect(move.addScaledVector(up, -5).length()).toBeLessThan(1e-6);
    }
  });

  it("keeps the top of a mirrored body after a pull on the lower handle", () => {
    const before = box({ rotationX: 45, mirrorY: true });
    const after = { ...before, ...heightPatchKeepingBase(before, { height: 20 }, "top") };
    expect(slab(after).high).toBeCloseTo(slab(before).high, 4);
    expect(topCentre(after).distanceTo(topCentre(before))).toBeLessThan(1e-6);
  });

  it("still keeps the base when the patch carries the turn along, as update_object over the bridge does", () => {
    const before = box({ rotationX: 30 });
    // The turn the body already has, sent again: the base must not slide.
    const same = { ...before, ...heightPatchKeepingBase(before, { height: 20, rotationX: 30 }) };
    expect(baseCentre(same).distanceTo(baseCentre(before))).toBeLessThan(1e-6);
    // A new turn with the height: the height is changed first, on the base, and the body then turns about its middle.
    const turned = heightPatchKeepingBase(before, { height: 20, rotationX: 60 });
    const grown = heightPatchKeepingBase(before, { height: 20 });
    expect(turned).toEqual({ ...grown, rotationX: 60 });
  });
});

/** The middle of the top face in the world. */
function topCentre(shape: WorkplaneShape) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(shape));
  return new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z).addScaledVector(up, shape.height / 2);
}

describe("the Height field keeps the base of a turned body in place (#808)", () => {
  // The text and the box from the report: laid on a face of a pyramid, 63.43 degrees about X, 1 mm high.
  const onSlope = { x: -38, z: 67.885913, elevation: 8.846209, height: 1, rotationX: 63.43 };

  it("grows a text and a box on a slope from the middle of their base, as the handle does", () => {
    for (const kind of ["text", "box"] as const) {
      const before = box({ kind, ...onSlope, ...(kind === "text" ? { text: "TEXT", width: 6.29, depth: 2 } : {}) });
      const after = { ...before, ...patchWithResizeAnchor(before, { height: 10 }, "height", null) };
      expect(after.height).toBe(10);
      expect(baseCentre(after).distanceTo(baseCentre(before))).toBeLessThan(1e-6);
    }
  });

  it("keeps the top instead after a pull on the lower handle", () => {
    const before = box(onSlope);
    const anchor = { shapeId: before.id, handleKey: "height-bottom", signs: { x: 0, z: 0 }, pressedY: "bottom" as const };
    const after = { ...before, ...patchWithResizeAnchor(before, { height: 10 }, "height", anchor) };
    expect(topCentre(after).distanceTo(topCentre(before))).toBeLessThan(1e-6);
  });

  it("still keeps the bottom of a body that is not turned at its height and leaves x and z alone", () => {
    const before = box();
    const patch = patchWithResizeAnchor(before, { height: 25 }, "height", null);
    expect(patch.elevation).toBeCloseTo(12, 6);
    expect("x" in patch || "z" in patch).toBe(false);
  });
});
