import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { rebuildShapes, type ThreeState } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

afterEach(() => {
  vi.restoreAllMocks();
});

function makeBox(id: string, x: number): WorkplaneShape {
  return {
    id,
    name: `Box ${id}`,
    kind: "box",
    color: "#0098c7",
    x,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
  };
}

function makeBrokenBody(id: string, x: number): WorkplaneShape {
  const shape = makeBox(id, x);
  Object.defineProperty(shape, "importedMesh", {
    enumerable: true,
    get() {
      throw new Error("Simulated corrupt geometry on body");
    },
  });
  return shape;
}

function makeViewState(): ThreeState {
  return {
    shapeLayer: new THREE.Group(),
    helperLayer: new THREE.Group(),
    flushHatchLayer: new THREE.Group(),
    shapeRecords: new Map(),
    needsRender: false,
  } as unknown as ThreeState;
}

describe("Audit gp45-04: one broken body among fifty does not crash the viewport or hide the other 49", () => {
  it("renders all 49 healthy bodies and a selectable fallback for the broken body, and survives selection and deletion", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const state = makeViewState();
    const shapes: WorkplaneShape[] = Array.from({ length: 50 }, (_, index) =>
      index === 25 ? makeBrokenBody("body-25", index * 25) : makeBox(`body-${index}`, index * 25),
    );

    expect(() => rebuildShapes(state, shapes, [])).not.toThrow();
    expect(state.shapeRecords.size).toBe(50);
    expect(state.shapeLayer.children).toHaveLength(50);
    expect(state.needsRender).toBe(true);

    const brokenRecord = state.shapeRecords.get("body-25");
    expect(brokenRecord?.object.userData.brokenFallback).toBe(true);
    expect(brokenRecord?.object.userData.shapeId).toBe("body-25");

    // Healthy bodies before and after #25 were built normally (not fallback).
    expect(state.shapeRecords.get("body-0")?.object.userData.brokenFallback).toBeUndefined();
    expect(state.shapeRecords.get("body-49")?.object.userData.brokenFallback).toBeUndefined();

    // Selecting the broken body (e.g. to delete it) must not crash rebuildShapes or selection helpers.
    expect(() => rebuildShapes(state, shapes, ["body-25"])).not.toThrow();
    expect(state.shapeRecords.get("body-25")?.selected).toBe(true);

    // Deleting the broken body removes its fallback cleanly and leaves all 49 healthy bodies intact.
    const remaining = shapes.filter((shape) => shape.id !== "body-25");
    expect(() => rebuildShapes(state, remaining, [])).not.toThrow();
    expect(state.shapeRecords.size).toBe(49);
    expect(state.shapeRecords.has("body-25")).toBe(false);
    expect(errors).toHaveBeenCalled();
  });

  it("also isolates a broken body during modifier rendering", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const state = makeViewState();
    const shapes: WorkplaneShape[] = [makeBox("good-1", -25), makeBrokenBody("bad-1", 0), makeBox("good-2", 25)];

    expect(() => rebuildShapes(state, shapes, ["bad-1"], true)).not.toThrow();
    expect(state.shapeLayer.children).toHaveLength(3);
    expect(state.shapeLayer.children[1].userData.brokenFallback).toBe(true);
    expect(state.needsRender).toBe(true);
    expect(errors).toHaveBeenCalled();
  });
});
