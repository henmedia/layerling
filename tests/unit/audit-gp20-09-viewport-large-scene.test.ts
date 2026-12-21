import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rebuildShapes, rebuildSelectionHelpers } from "@/components/workplane/viewportShapeObjects";
import { disposeChildren, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

function makeState(): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  const helperLayer = new THREE.Group();
  const previewLayer = new THREE.Group();
  scene.add(shapeLayer, helperLayer, previewLayer);
  return {
    scene,
    shapeLayer,
    helperLayer,
    previewLayer,
    shapeRecords: new Map(),
    needsRender: false,
  } as unknown as ThreeState;
}

function makeBox(id: string, x = 0, z = 0, elevation = 10): WorkplaneShape {
  return {
    id,
    name: `Box ${id}`,
    kind: "box",
    width: 20,
    depth: 20,
    height: 10,
    x,
    y: 0,
    z,
    elevation,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    color: "#e06c75",
  };
}

describe("Audit gp20-09: viewportShapeObjects large-scene updates", () => {
  it("updates selection appearance without replacing shape objects on selection-only rebuilds", () => {
    const state = makeState();
    const wp = horizontalPlacementWorkplane();
    const shapes = [makeBox("a", 0, 0), makeBox("b", 30, 0)];

    rebuildShapes(state, shapes, [], false, wp);
    const objA = state.shapeRecords.get("a")!.object;
    const objB = state.shapeRecords.get("b")!.object;
    expect(objA.userData.showEdges).toBe(false);
    expect(objB.userData.showEdges).toBe(false);

    rebuildShapes(state, shapes, ["a"], false, wp);
    expect(state.shapeRecords.get("a")!.object).toBe(objA);
    expect(state.shapeRecords.get("b")!.object).toBe(objB);
    expect(objA.userData.showEdges).toBe(true);
    expect(objB.userData.showEdges).toBe(false);

    rebuildShapes(state, shapes, [], false, wp);
    expect(state.shapeRecords.get("a")!.object).toBe(objA);
    expect(objA.userData.showEdges).toBe(false);
  });

  it("reuses unchanged selection footprints and removes deselected ones", () => {
    const state = makeState();
    const wp = horizontalPlacementWorkplane();
    const a = makeBox("a", 0, 0);
    const b = makeBox("b", 30, 0);
    const c = makeBox("c", 60, 0);

    rebuildSelectionHelpers(state, [a, b, c], ["a", "b"], wp);
    expect(state.helperLayer.children).toHaveLength(2);
    const footprintA = state.helperLayer.children.find((child) => child.userData.shapeId === "a");
    const footprintB = state.helperLayer.children.find((child) => child.userData.shapeId === "b");
    expect(footprintA).toBeDefined();
    expect(footprintB).toBeDefined();

    // Moving unselected c and adding c to selection must reuse a and b footprints.
    const cMoved = { ...c, x: 75 };
    rebuildSelectionHelpers(state, [a, b, cMoved], ["a", "b", "c"], wp);
    expect(state.helperLayer.children).toHaveLength(3);
    expect(state.helperLayer.children.find((child) => child.userData.shapeId === "a")).toBe(footprintA);
    expect(state.helperLayer.children.find((child) => child.userData.shapeId === "b")).toBe(footprintB);

    // Deselecting b removes only b and still reuses a.
    rebuildSelectionHelpers(state, [a, b, cMoved], ["a", "c"], wp);
    expect(state.helperLayer.children).toHaveLength(2);
    expect(state.helperLayer.children.find((child) => child.userData.shapeId === "a")).toBe(footprintA);
    expect(state.helperLayer.children.find((child) => child.userData.shapeId === "b")).toBeUndefined();

    // Empty selection clears helperLayer.
    rebuildSelectionHelpers(state, [a, b, cMoved], [], wp);
    expect(state.helperLayer.children).toHaveLength(0);
  });

  it("resets drag-preview offset on reused footprints and rebuilds on shape, workplane, or external clear", () => {
    const state = makeState();
    const wp = horizontalPlacementWorkplane();
    const a = makeBox("a", 0, 0);

    rebuildSelectionHelpers(state, [a], ["a"], wp);
    const footprint = state.helperLayer.children[0];
    // Simulate updateSelectedGroundFootprintPreviews shifting the footprint during a drag that is then cancelled.
    footprint.position.set(12, 3, -7);
    footprint.updateMatrix();
    footprint.updateMatrixWorld(true);

    rebuildSelectionHelpers(state, [a], ["a"], wp);
    expect(state.helperLayer.children[0]).toBe(footprint);
    expect(footprint.position.x).toBe(0);
    expect(footprint.position.y).toBe(0);
    expect(footprint.position.z).toBe(0);

    // Replacing shape object rebuilds the footprint.
    const aMoved = { ...a, x: 25 };
    rebuildSelectionHelpers(state, [aMoved], ["a"], wp);
    const rebuiltAfterMove = state.helperLayer.children[0];
    expect(rebuiltAfterMove).not.toBe(footprint);

    // Changing workplane rebuilds the footprint.
    const raisedWp = horizontalPlacementWorkplane(3);
    rebuildSelectionHelpers(state, [aMoved], ["a"], raisedWp);
    const rebuiltAfterWp = state.helperLayer.children[0];
    expect(rebuiltAfterWp).toBeDefined();
    expect(rebuiltAfterWp).not.toBe(rebuiltAfterMove);

    // External disposeChildren(state.helperLayer) is detected and rebuilt.
    disposeChildren(state.helperLayer);
    expect(state.helperLayer.children).toHaveLength(0);
    rebuildSelectionHelpers(state, [aMoved], ["a"], raisedWp);
    expect(state.helperLayer.children).toHaveLength(1);
  });
});
