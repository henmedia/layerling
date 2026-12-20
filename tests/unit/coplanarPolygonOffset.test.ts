// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import {
  UNSELECTED_DEPTH_BIAS_LEVELS,
  createShapeObject,
  rebuildShapes,
  setFlushFaces,
  shapeSurfacePolygonOffset,
  sharedShapeMaterial,
  syncShapeObjectAppearance,
} from "@/components/workplane/viewportShapeObjects";

function makeBox(id: string, hole = false): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 10,
    rotation: 0,
    color: "#e67e22",
    hole,
  };
}

describe("coplanar surface polygonOffset depth bias", () => {
  afterEach(() => {
    setFlushFaces("hatch");
  });

  it("orders holes ahead of selected solids and selected solids ahead of unselected solids, all behind the tints, lines and marks", () => {
    const unselected = shapeSurfacePolygonOffset(false, false);
    const selected = shapeSurfacePolygonOffset(false, true);
    const hole = shapeSurfacePolygonOffset(true, false);
    const selectedHole = shapeSurfacePolygonOffset(true, true);

    expect(unselected.polygonOffset).toBe(false);
    expect(selected.polygonOffset).toBe(true);
    expect(hole.polygonOffset).toBe(true);
    expect(selectedHole).toEqual(hole);

    expect(hole.polygonOffsetFactor).toBeLessThan(selected.polygonOffsetFactor);
    expect(selected.polygonOffsetFactor).toBeLessThan(unselected.polygonOffsetFactor);
    expect(hole.polygonOffsetUnits).toBeLessThan(selected.polygonOffsetUnits);
    expect(selected.polygonOffsetUnits).toBeLessThan(unselected.polygonOffsetUnits);

    // Stay strictly behind edge lines and overlays (-4 / -5).
    expect(hole.polygonOffsetFactor).toBeGreaterThan(-2);
    expect(hole.polygonOffsetUnits).toBeGreaterThan(-4);
    // Whole steps: ANGLE on Direct3D 11 cuts the units to whole numbers, so square on only whole steps part the faces.
    for (const bias of [unselected, selected, hole]) expect(Number.isInteger(bias.polygonOffsetUnits)).toBe(true);
    // And behind the tints at -3 (history pick, grid bands, plate label, layer view), which must win square on as well.
    expect(hole.polygonOffsetFactor).toBeGreaterThan(-1);
    expect(hole.polygonOffsetUnits).toBeGreaterThan(-3);
  });

  it("caches selected and unselected solid materials separately and keeps hole materials stable across selection", () => {
    const solid = makeBox("solid-1", false);
    const matUnselected = sharedShapeMaterial(solid, false, false);
    const matSelected = sharedShapeMaterial(solid, false, true);

    expect(matSelected).not.toBe(matUnselected);
    expect(matUnselected.polygonOffset).toBe(false);
    expect(matSelected.polygonOffset).toBe(true);
    expect(matSelected.polygonOffsetFactor).toBe(-0.4);
    expect(matSelected.polygonOffsetUnits).toBe(-1);

    const hole = makeBox("hole-1", true);
    const holeUnselected = sharedShapeMaterial(hole, false, false);
    const holeSelected = sharedShapeMaterial(hole, false, true);
    expect(holeSelected).toBe(holeUnselected);
    expect(holeUnselected.polygonOffset).toBe(true);
    expect(holeUnselected.polygonOffsetFactor).toBe(-0.75);
    expect(holeUnselected.polygonOffsetUnits).toBe(-2);
  });

  it("a change of choice alone gives a solid, also inside a group, the biased material, and leaves rulers and holes as they are", () => {
    const surfaceOf = (object: THREE.Object3D) => {
      let found: THREE.Mesh | undefined;
      object.traverse((child) => {
        if (!found && child instanceof THREE.Mesh && child.userData.shapeSurface) found = child;
      });
      return found!;
    };
    const solid = makeBox("solid-2");
    const solidObject = createShapeObject(solid, false, () => undefined);
    syncShapeObjectAppearance(solidObject, solid, true, "selection");
    expect((surfaceOf(solidObject).material as THREE.MeshStandardMaterial).polygonOffset).toBe(true);
    syncShapeObjectAppearance(solidObject, solid, false, "selection");
    expect((surfaceOf(solidObject).material as THREE.MeshStandardMaterial).polygonOffset).toBe(false);

    const ruler = { ...makeBox("ruler-1"), kind: "ruler", width: 120, depth: 20, height: 3, size: 120 } as WorkplaneShape;
    const rulerObject = createShapeObject(ruler, false, () => undefined);
    const rulerMaterials = surfaceOf(rulerObject).material;
    syncShapeObjectAppearance(rulerObject, ruler, true, "selection");
    expect(surfaceOf(rulerObject).material).toBe(rulerMaterials);

    const group = { ...makeBox("group-1"), kind: "group", groupOperation: "bundle", groupedShapes: [ruler, makeBox("hole-2", true)] } as WorkplaneShape;
    const groupObject = createShapeObject(group, false, () => undefined);
    const before: THREE.Material[] = [];
    groupObject.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.shapeSurface) before.push(...(Array.isArray(child.material) ? child.material : [child.material]));
    });
    syncShapeObjectAppearance(groupObject, group, true, "selection");
    const after: THREE.Material[] = [];
    groupObject.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.shapeSurface) after.push(...(Array.isArray(child.material) ? child.material : [child.material]));
    });
    expect(after.length).toBeGreaterThan(0);
    expect(after).toEqual(before);
  });

  it("a ruler made while chosen keeps no bias, and a merged group of see-through parts stays see-through after a click", () => {
    const surfaceOf = (object: THREE.Object3D) => {
      let found: THREE.Mesh | undefined;
      object.traverse((child) => {
        if (!found && child instanceof THREE.Mesh && child.userData.shapeSurface) found = child;
      });
      return found!;
    };
    const ruler = { ...makeBox("ruler-2"), kind: "ruler", width: 120, depth: 20, height: 3, size: 120 } as WorkplaneShape;
    const rulerObject = createShapeObject(ruler, true, () => undefined);
    const materials = surfaceOf(rulerObject).material as THREE.Material[];
    expect(materials.every((material) => !material.polygonOffset)).toBe(true);

    const group = { ...makeBox("group-2"), kind: "group", groupedShapes: [{ ...makeBox("a"), transparent: true }, { ...makeBox("b"), x: 30, transparent: true }] } as WorkplaneShape;
    const groupObject = createShapeObject(group, false, () => undefined);
    const surface = surfaceOf(groupObject);
    const before = surface.material as THREE.MeshStandardMaterial;
    syncShapeObjectAppearance(groupObject, group, true, "selection");
    const after = surface.material as THREE.MeshStandardMaterial;
    expect(before.transparent).toBe(true);
    expect(after.transparent).toBe(true);
    expect(after.depthWrite).toBe(before.depthWrite);

    // A boolean's result carries its own mesh: it stays as made, see-through parts or not.
    const booleanGroup = {
      ...group,
      id: "group-3",
      kind: "mesh",
      importedMesh: { positions: [0, 0, 0, 10, 0, 0, 0, 10, 0], baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 1, sourceFormat: "json" },
    } as unknown as WorkplaneShape;
    const booleanObject = createShapeObject(booleanGroup, false, () => undefined);
    const booleanSurface = surfaceOf(booleanObject);
    const booleanBefore = booleanSurface.material as THREE.MeshStandardMaterial;
    syncShapeObjectAppearance(booleanObject, booleanGroup, true, "selection");
    expect((booleanSurface.material as THREE.MeshStandardMaterial).transparent).toBe(booleanBefore.transparent);
  });

  it("staggers unselected solids across distinct whole-unit levels behind selected solids and ahead of the build plate", () => {
    const hole = shapeSurfacePolygonOffset(true, false, 0);
    const selected = shapeSurfacePolygonOffset(false, true, 0);
    const levels = Array.from({ length: UNSELECTED_DEPTH_BIAS_LEVELS }, (_, rank) => shapeSurfacePolygonOffset(false, false, rank));

    expect(UNSELECTED_DEPTH_BIAS_LEVELS).toBe(4);
    expect(levels[0]).toEqual({ bias: "none", polygonOffset: false, polygonOffsetFactor: 0, polygonOffsetUnits: 0 });
    for (let i = 0; i < levels.length; i += 1) {
      expect(Number.isInteger(levels[i].polygonOffsetUnits)).toBe(true);
      expect(levels[i].polygonOffsetUnits).toBeGreaterThan(selected.polygonOffsetUnits);
      expect(levels[i].polygonOffsetUnits).toBeGreaterThan(hole.polygonOffsetUnits);
      expect(levels[i].polygonOffsetFactor).toBeGreaterThan(selected.polygonOffsetFactor);
      // Stay strictly ahead of the build plate (+1 / +16) and small enough not to bleed through a 0.1 mm gap.
      expect(levels[i].polygonOffsetFactor).toBeLessThan(1);
      expect(levels[i].polygonOffsetUnits).toBeLessThan(16);
      if (i > 0) {
        expect(levels[i].polygonOffset).toBe(true);
        expect(levels[i].polygonOffsetUnits).toBeGreaterThan(levels[i - 1].polygonOffsetUnits);
        expect(levels[i].polygonOffsetFactor).toBeGreaterThan(levels[i - 1].polygonOffsetFactor);
      }
    }
    // Wraps modulo UNSELECTED_DEPTH_BIAS_LEVELS so material cache stays bounded.
    expect(shapeSurfacePolygonOffset(false, false, UNSELECTED_DEPTH_BIAS_LEVELS)).toEqual(levels[0]);
    expect(shapeSurfacePolygonOffset(false, false, UNSELECTED_DEPTH_BIAS_LEVELS + 1)).toEqual(levels[1]);
    expect(shapeSurfacePolygonOffset(false, false, -1)).toEqual(levels[UNSELECTED_DEPTH_BIAS_LEVELS - 1]);

    const solid = makeBox("solid-rank");
    const rankMaterials = Array.from({ length: UNSELECTED_DEPTH_BIAS_LEVELS }, (_, rank) => sharedShapeMaterial(solid, false, false, rank));
    expect(new Set(rankMaterials).size).toBe(UNSELECTED_DEPTH_BIAS_LEVELS);
    expect(sharedShapeMaterial(solid, false, false, UNSELECTED_DEPTH_BIAS_LEVELS)).toBe(rankMaterials[0]);
  });

  it("disables all coplanar depth bias in flicker mode and keeps it in calm and hatch modes (Discussion #2902)", () => {
    expect(setFlushFaces("calm")).toBe(false);
    expect(shapeSurfacePolygonOffset(false, true, 0).polygonOffsetUnits).toBe(-1);
    expect(shapeSurfacePolygonOffset(false, false, 2).polygonOffsetUnits).toBe(2);
    expect(shapeSurfacePolygonOffset(true, false, 0).polygonOffsetUnits).toBe(-2);

    expect(setFlushFaces("hatch")).toBe(false);
    expect(shapeSurfacePolygonOffset(false, true, 0).polygonOffsetUnits).toBe(-1);
    expect(shapeSurfacePolygonOffset(false, false, 2).polygonOffsetUnits).toBe(2);
    expect(shapeSurfacePolygonOffset(true, false, 0).polygonOffsetUnits).toBe(-2);

    expect(setFlushFaces("flicker")).toBe(true);
    for (const [hole, selected, rank] of [
      [true, false, 0],
      [true, true, 2],
      [false, true, 0],
      [false, false, 0],
      [false, false, 1],
      [false, false, 2],
      [false, false, 3],
    ] as const) {
      expect(shapeSurfacePolygonOffset(hole, selected, rank)).toEqual({
        bias: "none",
        polygonOffset: false,
        polygonOffsetFactor: 0,
        polygonOffsetUnits: 0,
      });
    }

    const solid = makeBox("solid-flicker");
    const hole = makeBox("hole-flicker", true);
    expect(sharedShapeMaterial(solid, false, true, 0).polygonOffset).toBe(false);
    expect(sharedShapeMaterial(solid, false, false, 2).polygonOffset).toBe(false);
    expect(sharedShapeMaterial(hole, false, false, 0).polygonOffset).toBe(false);

    expect(setFlushFaces("hatch")).toBe(true);
    expect(sharedShapeMaterial(solid, false, true, 0).polygonOffsetUnits).toBe(-1);
  });

  it("assigns distinct ranks to flush unselected bodies in rebuildShapes, updates on reorder, and reacts immediately to setFlushFaces", () => {
    const surfaceOf = (object: THREE.Object3D) => {
      let found: THREE.Mesh | undefined;
      object.traverse((child) => {
        if (!found && child instanceof THREE.Mesh && child.userData.shapeSurface) found = child;
      });
      return found!;
    };
    const state = {
      shapeLayer: new THREE.Group(),
      helperLayer: new THREE.Group(),
      selectionLayer: new THREE.Group(),
      shapeRecords: new Map(),
      scene: new THREE.Scene(),
      sectionPlane: null,
      needsRender: false,
    } as unknown as ThreeState;

    const a = makeBox("a");
    const b = makeBox("b");
    const c = makeBox("c", true);
    rebuildShapes(state, [a, b, c], []);

    const matA = surfaceOf(state.shapeRecords.get("a")!.object).material as THREE.MeshStandardMaterial;
    const matB = surfaceOf(state.shapeRecords.get("b")!.object).material as THREE.MeshStandardMaterial;
    const matC = surfaceOf(state.shapeRecords.get("c")!.object).material as THREE.MeshStandardMaterial;
    expect(matA.polygonOffset).toBe(false);
    expect(matA.polygonOffsetUnits).toBe(0);
    expect(matB.polygonOffset).toBe(true);
    expect(matB.polygonOffsetUnits).toBe(1);
    expect(matC.polygonOffset).toBe(true);
    expect(matC.polygonOffsetUnits).toBe(-2);

    // Removing shape `a` shifts `b` to index 0, updating its material rank immediately.
    rebuildShapes(state, [b, c], []);
    const matBAfterRemove = surfaceOf(state.shapeRecords.get("b")!.object).material as THREE.MeshStandardMaterial;
    expect(matBAfterRemove.polygonOffset).toBe(false);
    expect(matBAfterRemove.polygonOffsetUnits).toBe(0);

    // Switching flushFaces to "flicker" immediately turns off bias on both solids and holes; "hatch" restores it.
    rebuildShapes(state, [a, b, c], ["a"]);
    expect((surfaceOf(state.shapeRecords.get("a")!.object).material as THREE.MeshStandardMaterial).polygonOffsetUnits).toBe(-1);
    expect((surfaceOf(state.shapeRecords.get("b")!.object).material as THREE.MeshStandardMaterial).polygonOffsetUnits).toBe(1);
    expect((surfaceOf(state.shapeRecords.get("c")!.object).material as THREE.MeshStandardMaterial).polygonOffsetUnits).toBe(-2);

    setFlushFaces("flicker");
    rebuildShapes(state, [a, b, c], ["a"]);
    for (const id of ["a", "b", "c"]) {
      const mat = surfaceOf(state.shapeRecords.get(id)!.object).material as THREE.MeshStandardMaterial;
      expect(mat.polygonOffset).toBe(false);
      expect(mat.polygonOffsetUnits).toBe(0);
    }

    setFlushFaces("hatch");
    rebuildShapes(state, [a, b, c], ["a"]);
    expect((surfaceOf(state.shapeRecords.get("a")!.object).material as THREE.MeshStandardMaterial).polygonOffsetUnits).toBe(-1);
    expect((surfaceOf(state.shapeRecords.get("b")!.object).material as THREE.MeshStandardMaterial).polygonOffsetUnits).toBe(1);
    expect((surfaceOf(state.shapeRecords.get("c")!.object).material as THREE.MeshStandardMaterial).polygonOffsetUnits).toBe(-2);

    // Children inside an unmerged unselected bundle also get distinct ranks.
    setFlushFaces("hatch");
    const bundle = {
      ...makeBox("bundle-1"),
      kind: "group",
      groupOperation: "bundle",
      groupedShapes: [makeBox("part-1"), makeBox("part-2")],
    } as WorkplaneShape;
    const bundleObject = createShapeObject(bundle, false, () => undefined, true, undefined, 0);
    const partMaterials: THREE.MeshStandardMaterial[] = [];
    bundleObject.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.shapeSurface) {
        partMaterials.push(child.material as THREE.MeshStandardMaterial);
      }
    });
    expect(partMaterials).toHaveLength(2);
    expect(partMaterials[0].polygonOffsetUnits).not.toBe(partMaterials[1].polygonOffsetUnits);
  });
});
