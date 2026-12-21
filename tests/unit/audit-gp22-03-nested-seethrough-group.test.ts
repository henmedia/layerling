// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  flushGroupDisplayMerges,
  forgetGroupDisplayMeshes,
  rebuildShapes,
  TRANSPARENT_SOLID_OPACITY,
} from "@/components/workplane/viewportShapeObjects";
import {
  pruneUnusedSharedViewportResources,
  sharedShapeGeometryCache,
  sharedShapeMaterialCache,
  type ThreeState,
} from "@/components/workplane/ViewportOverlays";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

function box(id: string, x = 0, more: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    x,
    z: 0,
    elevation: 0,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
    color: "#3388ff",
    ...more,
  } as unknown as WorkplaneShape);
}

function makeState(): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  const helperLayer = new THREE.Group();
  scene.add(shapeLayer, helperLayer);
  return {
    scene,
    shapeLayer,
    helperLayer,
    raycaster: new THREE.Raycaster(),
    shapeRecords: new Map(),
    sectionPlane: null,
    officialShapeLayerActive: false,
    needsRender: false,
  } as unknown as ThreeState;
}

function firstSurface(obj: THREE.Object3D): THREE.Mesh {
  let found: THREE.Mesh | undefined;
  obj.traverse((child) => {
    if (!found && child instanceof THREE.Mesh && child.userData.shapeSurface) found = child;
  });
  return found!;
}

describe("Audit gp22-03: display-merged nested see-through groups", () => {
  it("keeps a display-merged nested group see-through when all visible leaves are see-through, before and after selection", async () => {
    const innerRes = await buildGroupedShapeFromSelection([
      box("gp22-03-i1", 0, { transparent: true }),
      box("gp22-03-i2", 12, { transparent: true }),
    ], 100_000);
    const inner = { ...innerRes.group!, id: "gp22-03-inner", name: "inner", transparent: undefined };
    const outerRes = await buildGroupedShapeFromSelection([
      inner,
      box("gp22-03-o1", 24, { transparent: true }),
    ], 100_000);
    const outer = { ...outerRes.group!, id: "gp22-03-outer", name: "outer", multicolor: false, transparent: undefined };

    const state = makeState();
    try {
      rebuildShapes(state, [outer], []);
      flushGroupDisplayMerges();
      rebuildShapes(state, [outer], []);

      const record = state.shapeRecords.get("gp22-03-outer")!;
      // Confirm it is actually drawn as a display-merged single mesh, not separate parts.
      expect(record.object.children.some((child) => child.userData.groupedShapeContent)).toBe(false);

      const unselectedMat = firstSurface(record.object).material as THREE.MeshStandardMaterial;
      expect(unselectedMat.transparent).toBe(true);
      expect(unselectedMat.opacity).toBe(TRANSPARENT_SOLID_OPACITY);
      expect(unselectedMat.depthWrite).toBe(false);
      expect(unselectedMat.polygonOffset).toBe(false);

      // Selection-only fast path must preserve see-through look and apply selected bias.
      rebuildShapes(state, [outer], ["gp22-03-outer"]);
      const selectedMat = firstSurface(record.object).material as THREE.MeshStandardMaterial;
      expect(selectedMat.transparent).toBe(true);
      expect(selectedMat.opacity).toBe(TRANSPARENT_SOLID_OPACITY);
      expect(selectedMat.depthWrite).toBe(false);
      expect(selectedMat.polygonOffset).toBe(true);
      expect(selectedMat.polygonOffsetUnits).toBe(-1);

      // Deselection returns to unbiased see-through material.
      rebuildShapes(state, [outer], []);
      const afterMat = firstSurface(record.object).material as THREE.MeshStandardMaterial;
      expect(afterMat.transparent).toBe(true);
      expect(afterMat.depthWrite).toBe(false);
      expect(afterMat.polygonOffset).toBe(false);
    } finally {
      rebuildShapes(state, [], []);
      forgetGroupDisplayMeshes([]);
      pruneUnusedSharedViewportResources();
    }
  });

  it("keeps merged nested groups opaque when an inner group is explicitly opaque, a leaf is opaque, or the group has its own importedMesh", async () => {
    const innerRes = await buildGroupedShapeFromSelection([
      box("gp22-03-c1", 0, { transparent: true }),
      box("gp22-03-c2", 12, { transparent: true }),
    ], 100_000);
    const innerExplicitOpaque = { ...innerRes.group!, id: "gp22-03-inner-opaque", transparent: false };
    const outerExplicitRes = await buildGroupedShapeFromSelection([
      innerExplicitOpaque,
      box("gp22-03-c3", 24, { transparent: true }),
    ], 100_000);
    const outerExplicitOpaque = { ...outerExplicitRes.group!, id: "gp22-03-outer-opaque", multicolor: false, transparent: undefined };

    const innerMixedRes = await buildGroupedShapeFromSelection([
      box("gp22-03-m1", 0, { transparent: true }),
      box("gp22-03-m2", 12, { transparent: undefined }),
    ], 100_000);
    const outerMixedRes = await buildGroupedShapeFromSelection([
      { ...innerMixedRes.group!, id: "gp22-03-inner-mixed", transparent: undefined },
      box("gp22-03-m3", 24, { transparent: true }),
    ], 100_000);
    const outerMixed = { ...outerMixedRes.group!, id: "gp22-03-outer-mixed", multicolor: false, transparent: undefined };

    const booleanNested = {
      ...outerExplicitOpaque,
      id: "gp22-03-bool",
      kind: "mesh",
      importedMesh: { positions: [0, 0, 0, 10, 0, 0, 0, 10, 0], baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 1, sourceFormat: "json" },
    } as unknown as WorkplaneShape;

    const state = makeState();
    try {
      const shapes = [outerExplicitOpaque, outerMixed, booleanNested];
      rebuildShapes(state, shapes, []);
      flushGroupDisplayMerges();
      rebuildShapes(state, shapes, []);
      for (const shape of shapes) {
        const mat = firstSurface(state.shapeRecords.get(shape.id)!.object).material as THREE.MeshStandardMaterial;
        expect(mat.transparent, shape.id).toBe(false);
        expect(mat.depthWrite, shape.id).toBe(true);
      }
      rebuildShapes(state, shapes, shapes.map((s) => s.id));
      for (const shape of shapes) {
        const mat = firstSurface(state.shapeRecords.get(shape.id)!.object).material as THREE.MeshStandardMaterial;
        expect(mat.transparent, `${shape.id} selected`).toBe(false);
        expect(mat.polygonOffset, `${shape.id} selected`).toBe(true);
      }
    } finally {
      rebuildShapes(state, [], []);
      forgetGroupDisplayMeshes([]);
      pruneUnusedSharedViewportResources();
    }
  });

  it("releases shared materials and geometries cleanly across rapid selection cycling", () => {
    const state = makeState();
    const shapes: WorkplaneShape[] = [];
    for (let i = 0; i < 140; i++) {
      const hex = `#${(0x102030 + i * 0x010305).toString(16).padStart(6, "0").slice(0, 6)}`;
      shapes.push(box(`gp22-03-s-${i}`, i * 15, { color: hex, elevation: i % 2 === 0 ? 5 : 0 }));
    }
    try {
      rebuildShapes(state, shapes, []);
      const beforeCache = sharedShapeMaterialCache.size;
      let beforeUsers = 0;
      for (const entry of sharedShapeMaterialCache.values()) beforeUsers += entry.users;

      for (let pass = 0; pass < 2; pass++) {
        for (const shape of shapes) rebuildShapes(state, shapes, [shape.id]);
      }
      rebuildShapes(state, shapes, []);

      let afterUsers = 0;
      for (const entry of sharedShapeMaterialCache.values()) afterUsers += entry.users;
      expect(afterUsers).toBe(beforeUsers);
      expect(sharedShapeMaterialCache.size).toBe(beforeCache);
      expect(state.helperLayer.children.length).toBe(0);
    } finally {
      rebuildShapes(state, [], []);
      pruneUnusedSharedViewportResources();
      let remainingMatUsers = 0;
      for (const entry of sharedShapeMaterialCache.values()) remainingMatUsers += entry.users;
      let remainingGeomUsers = 0;
      for (const entry of sharedShapeGeometryCache.values()) remainingGeomUsers += entry.users;
      expect(remainingMatUsers).toBe(0);
      expect(remainingGeomUsers).toBe(0);
    }
  });
});
