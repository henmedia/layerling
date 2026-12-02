import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { resizeAnchorPointForFrame, resizeSelectionFromHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { withOwnSizeScaled } from "@/lib/alignSize";
import { resizedCopy } from "@/lib/duplicateResize";
import { pulleyFootprint, pulleySizedPatch } from "@/lib/pulleyGeometry";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// A GT2 pulley's box is what its teeth, belt width, flanges and hub make (Discussion #1319): canonicalizeShape sets it
// back from them. A size that reached it without teeth and belt width went back at the next change, so Scale by
// percent, a selection's handles, Size alike and a repeated resize of a copy left the pulley as it was.
function pulley(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "pulley")!), id: "pulley", x: 0, z: 0, elevation: 0, ...overrides } as WorkplaneShape);
}

const box = { id: "box", name: "box", kind: "box", color: "#d41721", x: 60, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, rotationX: 0, rotationZ: 0 } as WorkplaneShape;

function applied(shape: WorkplaneShape, patch: Partial<WorkplaneShape>) {
  return canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
}

function pull(shapes: WorkplaneShape[], handleKey: string, by: THREE.Vector3, shift = false) {
  const ids = shapes.map((shape) => shape.id);
  const frame = selectionFrameForShapes(shapes, ids)!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    items: shapes.map((shape) => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() })),
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  const result = resizeSelectionFromHandle(transform, start.clone().add(by), handleKey, shift, false, 0, 1000);
  return shapes.map((shape) => applied(shape, result.find((entry) => entry.id === shape.id)!.patch));
}

describe("a GT2 pulley scaled by other ways than its own handles", () => {
  it("takes Scale by percent as teeth and belt width, its bottom where it was", () => {
    const start = pulley();
    expect(start.teeth).toBe(20);
    const result = scaleShapesByPercent([start], 200, "each", () => 1000);
    if (!result.ok) throw new Error("not scaled");
    const scaled = applied(start, result.patches[0].patch);
    expect(scaled.teeth).toBe(44);
    expect(scaled.pulleyBeltWidth).toBeCloseTo(22, 6);
    expect(worldBoxOfShapes([scaled]).min.y).toBeCloseTo(0, 6);
  });

  it("takes a depth alone as its diameter, and of two the one that changes the most", () => {
    const start = pulley();
    expect(pulleySizedPatch(start, { depth: 30 }).teeth).toBe(pulleySizedPatch(start, { width: 30, depth: 30 }).teeth);
    expect(pulleySizedPatch(start, { width: start.width, depth: 30 }).teeth).toBe(pulleySizedPatch(start, { width: 30 }).teeth);
    expect(pulleySizedPatch(start, { width: start.width * 1.1, depth: start.width * 2 }).teeth).toBe(pulleySizedPatch(start, { width: start.width * 2 }).teeth);
    expect(pulleySizedPatch(start, { width: start.width * 2, depth: start.width * 1.1 }).teeth).toBe(pulleySizedPatch(start, { width: start.width * 2 }).teeth);
  });

  it("grows with a selection pulled on a corner and with its handles on Z", () => {
    const start = pulley();
    const [corner] = pull([start, box], "near-right", new THREE.Vector3(80, 0, 80), true);
    expect(corner.teeth).toBeGreaterThan(30);
    const [deeper] = pull([start, box], "near", new THREE.Vector3(0, 0, 20));
    expect(deeper.teeth).toBeGreaterThan(30);
  });

  it("grows with Size alike along its width and its depth, and on its side", () => {
    const start = pulley();
    for (const size of ["width", "depth"] as const) {
      const grown = withOwnSizeScaled(start, size, 2);
      expect(grown.teeth).toBe(44);
      expect(grown).toMatchObject(pulleyFootprint(grown));
    }
    expect(withOwnSizeScaled(start, "height", 2).pulleyBeltWidth).toBeGreaterThan(start.pulleyBeltWidth as number);
  });

  it("grows in a copy as its original was grown", () => {
    const start = pulley();
    const copy = canonicalizeShape(resizedCopy(start, { width: 2, depth: 2, height: 1 }));
    expect(copy.teeth).toBe(44);
  });
});
