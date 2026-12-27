import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import {
  measuredShapeExtent,
  projectShapeExtent,
  pruneUnusedSharedViewportResources,
} from "@/components/workplane/ViewportOverlays";
import { clearUnplacedMeshCache, meshForShape } from "@/lib/editorMeshCore";
import { clearRegisteredSessionCaches } from "@/lib/sessionCacheRelease";
import type { PaintStroke, WorkplaneShape } from "@/types/layerling";

setFlagsFromString("--expose-gc");
const collectGarbage = runInNewContext("gc") as () => void;

async function collectUntilGone(ref: WeakRef<object>, rounds = 6): Promise<boolean> {
  for (let round = 0; round < rounds && ref.deref(); round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    collectGarbage();
  }
  return ref.deref() === undefined;
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const ORIGIN = new THREE.Vector3(0, 0, 0);

function makePaintStroke(color = "#ef4444"): PaintStroke[] {
  return [{
    mode: "fill",
    color,
    size: [20, 20, 20],
    point: [0, 10, 0],
    normal: [0, 1, 0],
    angle: 20,
  } as unknown as PaintStroke];
}

function makeRotatedCylinder(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "cylinder",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    width: 24,
    depth: 24,
    height: 30,
    size: 24,
    sides: 24,
    rotation: 33,
    rotationX: 21,
    locked: false,
    hidden: false,
    ...extra,
  } as WorkplaneShape;
}

function makeImportedMesh(): NonNullable<WorkplaneShape["importedMesh"]> {
  const positions = [
    -10, 0, -10, 10, 0, -10, 10, 20, -10,
    -10, 0, -10, 10, 20, -10, -10, 20, -10,
    -10, 0, 10, 10, 20, 10, 10, 0, 10,
    -10, 0, 10, -10, 20, 10, 10, 20, 10,
  ];
  return {
    positions,
    baseWidth: 20,
    baseDepth: 20,
    baseHeight: 20,
    triangleCount: positions.length / 9,
    sourceFormat: "stl",
  };
}

describe("Audit gp38-08: viewport reach and unplaced mesh caches release shapes and stale paint", () => {
  afterEach(() => {
    clearUnplacedMeshCache();
    clearRegisteredSessionCaches();
    pruneUnusedSharedViewportResources();
  });

  it("releases measuredReaches shape snapshots on clearRegisteredSessionCaches and pruneUnusedSharedViewportResources", async () => {
    const measureAndDrop = (id: string) => {
      const shape = makeRotatedCylinder(id, { width: 20 + Math.random() * 5 });
      const extent = measuredShapeExtent(shape, X_AXIS, Y_AXIS, Z_AXIS, ORIGIN);
      expect(extent.max.x).toBeGreaterThan(extent.min.x);
      return new WeakRef(shape);
    };

    const refA = measureAndDrop("gp38-08-reach-session");
    clearUnplacedMeshCache();
    clearRegisteredSessionCaches();
    expect(await collectUntilGone(refA)).toBe(true);

    const refB = measureAndDrop("gp38-08-reach-prune");
    clearUnplacedMeshCache();
    pruneUnusedSharedViewportResources();
    expect(await collectUntilGone(refB)).toBe(true);
  });

  it("does not retain shape.paint in importedShapeProjectionBoundsCache while importedMesh stays alive", async () => {
    const importedMesh = makeImportedMesh();
    const base: WorkplaneShape = {
      id: "gp38-08-imp",
      name: "gp38-08-imp",
      kind: "mesh",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      width: 20,
      depth: 20,
      height: 20,
      size: 20,
      rotation: 17,
      locked: false,
      hidden: false,
      importedMesh,
    } as WorkplaneShape;

    let beforeExtent!: { min: THREE.Vector3; max: THREE.Vector3 };
    const paintRef = (() => {
      const paint = makePaintStroke("#22c55e");
      beforeExtent = projectShapeExtent({ ...base, paint }, X_AXIS, Y_AXIS, Z_AXIS, ORIGIN);
      return new WeakRef(paint);
    })();

    // Bounds for the same imported mesh without paint stay identical and hit the cache.
    const afterExtent = projectShapeExtent(base, X_AXIS, Y_AXIS, Z_AXIS, ORIGIN);
    expect(afterExtent.min.toArray()).toEqual(beforeExtent.min.toArray());
    expect(afterExtent.max.toArray()).toEqual(beforeExtent.max.toArray());

    // importedMesh is still strongly held, yet the stale paint array must be collectable.
    expect(await collectUntilGone(paintRef)).toBe(true);
    expect(importedMesh.triangleCount).toBe(4);
  });

  it("does not retain shape.paint in measuredReaches during an active session", async () => {
    const base = makeRotatedCylinder("gp38-08-painted-reach", { width: 27 });
    let beforeExtent!: { min: THREE.Vector3; max: THREE.Vector3 };
    const paintRef = (() => {
      const paint = makePaintStroke("#f97316");
      beforeExtent = measuredShapeExtent({ ...base, paint }, X_AXIS, Y_AXIS, Z_AXIS, ORIGIN);
      return new WeakRef(paint);
    })();

    // Clear unplacedMeshCache only; measuredReaches stays active for the session.
    clearUnplacedMeshCache();
    expect(await collectUntilGone(paintRef)).toBe(true);

    // Moved body without paint still returns exact shifted bounds.
    const shifted = measuredShapeExtent({ ...base, x: 50 }, X_AXIS, Y_AXIS, Z_AXIS, ORIGIN);
    expect(shifted.min.x).toBeCloseTo(beforeExtent.min.x + 50, 6);
    expect(shifted.max.x).toBeCloseTo(beforeExtent.max.x + 50, 6);
  });

  it("does not retain shape.paint in unplacedMeshCache during an active session", async () => {
    clearUnplacedMeshCache();
    const base = makeRotatedCylinder("gp38-08-unplaced-paint", { width: 29, rotation: 0, rotationX: 0 });
    let vertexCount = 0;
    const paintRef = (() => {
      const paint = makePaintStroke("#a855f7");
      const mesh = meshForShape({ ...base, paint });
      vertexCount = mesh.vertices.length;
      return new WeakRef(paint);
    })();

    // Without clearing unplacedMeshCache, stale paint must not be pinned by the cached shape key.
    expect(await collectUntilGone(paintRef)).toBe(true);

    // Same body moved and without paint still hits unplacedMeshCache and produces identical vertex count.
    const moved = meshForShape({ ...base, x: 40 });
    expect(moved.vertices.length).toBe(vertexCount);
  });
});
