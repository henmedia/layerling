import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { carriedOntoFace } from "@/lib/carryOntoFace";
import { meshForShape } from "@/lib/editorMeshCore";
import { madeToKeep } from "@/lib/manifoldHandle";
import { placementWorkplaneFromSurface } from "@/lib/placementWorkplane";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function shape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return canonicalizeShape({
    id: "s",
    name: "s",
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    ...overrides,
  });
}

function extremeAlong(shapes: readonly WorkplaneShape[], origin: THREE.Vector3, normal: THREE.Vector3, top: boolean) {
  let ext = top ? -Infinity : Infinity;
  for (const entry of shapes) {
    for (const [x, y, z] of madeToKeep(() => meshForShape(entry)).vertices) {
      const h = (x - origin.x) * normal.x + (y - origin.y) * normal.y + (z - origin.z) * normal.z;
      ext = top ? Math.max(ext, h) : Math.min(ext, h);
    }
  }
  return ext;
}

describe("Audit gp35-73: carriedOntoFace real-triangle contact, hidden and locked parts", () => {
  it("lands a multi-selection with a tilted cylinder flush on the face (not floating on OBB corners)", () => {
    const lead = shape({ id: "lead", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const cyl = shape({
      id: "cyl",
      kind: "cylinder",
      x: 12,
      z: 0,
      elevation: 0,
      width: 12,
      depth: 12,
      height: 14,
      sides: 48,
      rotationX: 45,
      rotationZ: 30,
    });
    const target = { point: { x: 0, y: 10, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
    const patches = carriedOntoFace([lead, cyl], ["lead", "cyl"], target, "lead", false);
    const placed = [lead, cyl].map((entry) => canonicalizeShape({ ...entry, ...patches.get(entry.id) }));
    const minH = extremeAlong(placed, new THREE.Vector3(0, 10, 0), new THREE.Vector3(0, 1, 0), false);
    expect(Math.abs(minH)).toBeLessThanOrEqual(0.001);
  });

  it("sinks a multi-selection with a tilted cylinder flush with the face top", () => {
    const lead = shape({ id: "lead", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const cyl = shape({
      id: "cyl",
      kind: "cylinder",
      x: 12,
      z: 0,
      elevation: 4,
      width: 12,
      depth: 12,
      height: 14,
      sides: 48,
      rotationX: 45,
      rotationZ: 30,
    });
    const target = { point: { x: 0, y: 20, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
    const patches = carriedOntoFace([lead, cyl], ["lead", "cyl"], target, "lead", true);
    const placed = [lead, cyl].map((entry) => canonicalizeShape({ ...entry, ...patches.get(entry.id) }));
    const maxH = extremeAlong(placed, new THREE.Vector3(0, 20, 0), new THREE.Vector3(0, 1, 0), true);
    expect(Math.abs(maxH)).toBeLessThanOrEqual(0.001);
  });

  it("keeps a turned body touching a tilted face within 0.001 mm after angle rounding", () => {
    const wp = placementWorkplaneFromSurface(
      { x: 12, y: 8, z: -5 },
      new THREE.Vector3(0.3, 0.85, -0.42).normalize(),
      new THREE.Vector3(1, 0, 0),
      false,
      true,
    );
    const box = shape({ id: "b", x: -20, z: 15, elevation: 6, width: 18, depth: 12, height: 9, rotation: 37.25 });
    const patch = carriedOntoFace([box], ["b"], { point: wp.origin, normal: wp.normal, workplane: wp }, "b", false).get("b")!;
    const placed = canonicalizeShape({ ...box, ...patch });
    const minH = extremeAlong(
      [placed],
      new THREE.Vector3(wp.origin.x, wp.origin.y, wp.origin.z),
      new THREE.Vector3(wp.normal.x, wp.normal.y, wp.normal.z).normalize(),
      false,
    );
    expect(Math.abs(minH)).toBeLessThanOrEqual(0.001);
  });

  it("sets down what is seen: a hidden part comes along unmeasured, a locked one stays", () => {
    const vis = shape({ id: "vis", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const hid = shape({ id: "hid", x: 100, z: 0, elevation: -50, width: 10, depth: 10, height: 10, hidden: true });
    const loc = shape({ id: "loc", x: -100, z: 0, elevation: -50, width: 10, depth: 10, height: 10, locked: true });
    const patches = carriedOntoFace([vis, hid, loc], ["vis", "hid", "loc"], { point: { x: 20, y: 15, z: 5 }, normal: { x: 0, y: 1, z: 0 } }, "vis", false);
    expect(patches.get("hid")?.x).toBeCloseTo(120, 5);
    expect(patches.get("hid")?.elevation).toBeCloseTo(-35, 5);
    expect(patches.has("loc")).toBe(false);
    const placedVis = canonicalizeShape({ ...vis, ...patches.get("vis") });
    expect(placedVis.x).toBeCloseTo(20, 5);
    expect(placedVis.elevation).toBeCloseTo(15, 5);
    expect(placedVis.z).toBeCloseTo(5, 5);
  });
});
