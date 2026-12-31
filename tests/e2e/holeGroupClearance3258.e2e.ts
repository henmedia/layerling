import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection, expandBundles } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { changesExtentAsHole, holeRoomSummary } from "@/lib/holeRoom";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

// Issue #3258: a group with a dovetail in it was drawn squeezed into its old frame once it became a hole: the dovetail
// grows by its clearance then. The cut was right all along, so the view has to show what the mesh is.
const LIMIT = 250_000;
const body = (id: string, kind: string, x: number, size: [number, number, number], extra: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ id, name: id, kind, color: "#d41721", x, z: 0, elevation: 0, rotation: 0, width: size[0], depth: size[1], height: size[2], size: Math.max(size[0], size[1]), ...extra } as unknown as WorkplaneShape);
const group = async (parts: WorkplaneShape[]) => canonicalizeShape((await buildGroupedShapeFromSelection(parts, LIMIT)).group!);
const as = (shape: WorkplaneShape, hole: boolean) => canonicalizeShape(withHoleMode(shape, hole));
const meshBox = (shape: WorkplaneShape) => new THREE.Box3().setFromPoints(meshForShape(shape).vertices.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
const drawn = (shape: WorkplaneShape) => {
  const object = createShapeObject(shape);
  object.updateMatrixWorld(true);
  return object;
};
const partBox = (object: THREE.Object3D, index: number) => {
  const parts: THREE.Object3D[] = [];
  object.traverse((child) => { if (child.userData.groupChildId) parts.push(child); });
  return new THREE.Box3().setFromObject(parts[index], true);
};
function expectSameBox(actual: THREE.Box3, wanted: THREE.Box3) {
  for (const end of ["min", "max"] as const) for (const axis of ["x", "y", "z"] as const) expect(actual[end][axis]).toBeCloseTo(wanted[end][axis], 2);
}
const tail = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) => body(id, "dovetail", x, [10, 10, 3], { dovetailNeckWidth: 5, dovetailClearance: 0.5, ...extra });
const trapezoid = () => [body("box", "box", 0, [40, 10, 3]), tail("left", -20), tail("right", 20)];

describe("a group with a clearance in it as a hole (#3258)", () => {
  it("is drawn as large as it cuts, and the box in it keeps its size", async () => {
    const hole = as(await group(trapezoid()), true);
    const object = drawn(hole);
    expectSameBox(new THREE.Box3().setFromObject(object, true), meshBox(hole));
    const box = partBox(object, 0).getSize(new THREE.Vector3());
    expect(box.x).toBeCloseTo(40, 2);
    expect(box.z).toBeCloseTo(10, 2);
  });

  it("does so for parts turned upright, a nested group, a bundle, a resized and a turned group, and a profile bar", async () => {
    const upright = await group([body("box", "box", 0, [40, 10, 3]), tail("up", 20, { rotationX: 90, elevation: 5 })]);
    const nested = await group([await group(trapezoid()), body("far", "box", 0, [10, 40, 3])]);
    const bundle = { ...await group(trapezoid()), groupOperation: "bundle" } as WorkplaneShape;
    const plain = await group(trapezoid());
    const resized = canonicalizeShape({ ...plain, width: plain.width! * 1.5, height: plain.height * 2 });
    const turned = canonicalizeShape({ ...plain, rotation: 30, rotationX: 20, elevation: 12 });
    const tapered = canonicalizeShape({ ...plain, extrudeTwist: 20 });
    const bar = await group([body("bar", "profileBar", 0, [20, 40, 20], { profileBarClearance: 0.4 }), body("block", "box", 15, [20, 20, 10])]);
    for (const shape of [upright, nested, bundle, resized, turned, tapered, bar]) {
      const hole = as(shape, true);
      expectSameBox(new THREE.Box3().setFromObject(drawn(hole), true), meshBox(hole));
    }
  });

  it("does so when holes grouped as holes become a solid, once the merged mesh is there too", async () => {
    // A cut loads the kernel; from then on a solid group is drawn as one merged mesh.
    await group([body("plate", "box", 0, [30, 30, 3]), body("cut", "cylinder", 0, [8, 8, 3], { hole: true })]);
    const merged = async (shape: WorkplaneShape) => {
      drawn(shape);
      // Every drawing before it is there puts the merge off again.
      for (let wait = 0; wait < 5 && !drawn(shape).userData.displayMesh; wait += 1) await new Promise((done) => setTimeout(done, 400));
      return drawn(shape);
    };
    const plain = await group(trapezoid());
    expect((await merged(plain)).userData.displayMesh).toBeTruthy();
    const solid = as(await group(trapezoid().map((part) => as(part, true))), false);
    expectSameBox(new THREE.Box3().setFromObject(await merged(solid), true), meshBox(solid));
  });

  it("does so for a screw boss, a corner relief and a drill point, switched either way", async () => {
    const parts: Record<string, WorkplaneShape> = {
      boss: body("boss", "screwBoss", 0, [12, 12, 10]),
      relief: body("relief", "box", 0, [10, 10, 5], { cornerRelief: 2 }),
      drill: body("drill", "cylinder", 0, [10, 10, 10], { drillPointAngle: 118 }),
    };
    for (const [name, part] of Object.entries(parts)) {
      for (const before of [false, true]) {
        const mates = [part, body("block", "box", 14, [20, 12, part.height])].map((shape) => as(shape, before));
        const switched = as(await group(mates), !before);
        const actual = new THREE.Box3().setFromObject(drawn(switched), true);
        const wanted = meshBox(switched);
        for (const end of ["min", "max"] as const) for (const axis of ["x", "y", "z"] as const) expect(actual[end][axis], `${name} ${before} ${end}.${axis}`).toBeCloseTo(wanted[end][axis], 2);
      }
    }
  });

  it("draws a bundle of solids and holes, made a hole, as large as the export cuts it", async () => {
    const mixed = canonicalizeShape({ ...await group([body("box", "box", 0, [40, 10, 3]), tail("right", 20)]), groupOperation: "bundle" } as WorkplaneShape);
    const parts = mixed.groupedShapes!.map((part) => part.kind === "box" ? { ...part, hole: true } : part);
    const hole = as({ ...mixed, groupedShapes: parts }, true);
    const written = new THREE.Box3();
    for (const part of expandBundles([hole])) {
      expect(part.hole).toBe(true);
      written.union(meshBox(part));
    }
    expect(written.max.x).toBeGreaterThan(25.3);
    expectSameBox(new THREE.Box3().setFromObject(drawn(hole), true), written);
  });

  it("cuts the pocket it is drawn as", async () => {
    const hole = as(await group(trapezoid()), true);
    const cut = await group([body("plate", "box", 0, [100, 60, 3]), hole]);
    const positions = cut.importedMesh!.positions;
    const pocket = new THREE.Box3();
    for (let at = 0; at < positions.length; at += 3) {
      if (Math.abs(positions[at]) < 49 && Math.abs(positions[at + 2]) < 29) pocket.expandByPoint(new THREE.Vector3(positions[at], positions[at + 1], positions[at + 2]));
    }
    expectSameBox(pocket, new THREE.Box3().setFromObject(drawn(hole), true));
  });

  it("knows which shapes grow and by how much", async () => {
    expect(holeRoomSummary([body("box", "box", 0, [10, 10, 10])])).toBeNull();
    expect(holeRoomSummary([tail("none", 0, { dovetailClearance: 0 })])).toBeNull();
    expect(holeRoomSummary([await group(trapezoid())])).toEqual({ kinds: ["dovetail"], min: 0.5, max: 0.5 });
    const bar = body("bar", "profileBar", 0, [20, 40, 20], { profileBarClearance: 0.3 });
    expect(holeRoomSummary([tail("a", 0), bar])).toEqual({ kinds: ["dovetail", "profileBar"], min: 0.3, max: 0.5 });
    // What is a hole already does not grow again.
    expect(holeRoomSummary([as(tail("hole", 0), true), body("box", "box", 0, [10, 10, 10])])).toBeNull();
    expect(holeRoomSummary([{ ...await group(trapezoid()), groupOperation: "bundle", groupedShapes: [body("box", "box", 0, [40, 10, 3]), as(tail("in", 20), true)] } as WorkplaneShape])).toBeNull();
    expect(changesExtentAsHole({ ...tail("mesh", 0), importedMesh: { positions: [] } } as unknown as WorkplaneShape)).toBe(false);
  });
});
