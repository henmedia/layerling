// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { createShapeObject, shapeSurfacePolygonOffset, sharedShapeMaterial, syncShapeObjectAppearance } from "@/components/workplane/viewportShapeObjects";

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
});
