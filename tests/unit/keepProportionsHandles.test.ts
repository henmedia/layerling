import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { resizeAnchorPointForFrame, resizeKeepingProportionsFromHeight, resizeSelectionFromHandle, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Discussion #2758: with Keep proportions on, the side handles and the height handle take all three sizes along.
function made(kind: string, patch: Partial<WorkplaneShape> = {}, id = kind): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id, x: 0, z: 0, elevation: 0, ...patch } as WorkplaneShape);
}

function dragItems(shapes: WorkplaneShape[]) {
  return shapes.map((shape) => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }));
}

function frameOf(shapes: WorkplaneShape[]) {
  return selectionFrameForShapes(shapes, shapes.map((shape) => shape.id))!;
}

function sideDrag(shapes: WorkplaneShape[], handleKey: string, by: number, keep: boolean, maxSize = 1000) {
  const frame = frameOf(shapes);
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    startShape: shapes[0],
    items: dragItems(shapes),
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  const point = start.clone().add(new THREE.Vector3(signs.x * by, 0, signs.z * by));
  if (shapes.length > 1) {
    return resizeSelectionFromHandle(transform, point, handleKey, keep, false, 0, maxSize, [], keep)
      .map(({ id, patch }) => canonicalizeShape({ ...shapes.find((shape) => shape.id === id)!, ...patch } as WorkplaneShape));
  }
  const patch = resizeShapeFromFrameHandle(transform, point, handleKey, keep, false, 0, maxSize, [], keep);
  return [canonicalizeShape({ ...shapes[0], ...patch } as WorkplaneShape)];
}

function heightDrag(shapes: WorkplaneShape[], nextHeight: number, fromBottom = false, maxHeight = 1000, maxAcross = 1000) {
  const patches = resizeKeepingProportionsFromHeight(dragItems(shapes), frameOf(shapes), nextHeight, fromBottom, maxHeight, maxAcross);
  return patches?.map(({ id, patch }) => canonicalizeShape({ ...shapes.find((shape) => shape.id === id)!, ...patch } as WorkplaneShape)) ?? null;
}

const bottomOf = (shape: WorkplaneShape) => worldBoxOfShapes([shape]).min.y;

describe("Keep proportions on the side handles (Discussion #2758)", () => {
  it("scales a box in all three directions from a side handle, the far side and the bottom staying", () => {
    const box = made("box");
    const [pulled] = sideDrag([box], "right", box.width, true);
    expect(shapeWidth(pulled)).toBeCloseTo(shapeWidth(box) * 2, 6);
    expect(shapeDepth(pulled)).toBeCloseTo(shapeDepth(box) * 2, 6);
    expect(pulled.height).toBeCloseTo(box.height * 2, 6);
    expect(pulled.x - shapeWidth(pulled) / 2).toBeCloseTo(-shapeWidth(box) / 2, 6);
    expect(pulled.z).toBeCloseTo(box.z, 6);
    expect(bottomOf(pulled)).toBeCloseTo(0, 6);
  });

  it("changes only the pulled side with the switch off", () => {
    const box = made("box");
    const [pulled] = sideDrag([box], "right", box.width, false);
    expect(shapeWidth(pulled)).toBeCloseTo(shapeWidth(box) * 2, 6);
    expect(shapeDepth(pulled)).toBeCloseTo(shapeDepth(box), 6);
    expect(pulled.height).toBeCloseTo(box.height, 6);
  });

  it("takes a cylinder's height along with its diameter", () => {
    const cylinder = made("cylinder");
    const [pulled] = sideDrag([cylinder], "near", cylinder.depth, true);
    expect(shapeDepth(pulled)).toBeCloseTo(shapeDepth(cylinder) * 2, 6);
    expect(shapeWidth(pulled)).toBeCloseTo(shapeDepth(pulled), 6);
    expect(pulled.height).toBeCloseTo(cylinder.height * 2, 6);
  });

  it("scales a selection alike from a side handle", () => {
    const first = made("box", {}, "a");
    const second = made("box", { x: 40 }, "b");
    const [a, b] = sideDrag([first, second], "right", frameOf([first, second]).width, true);
    expect(a.height).toBeCloseTo(first.height * 2, 6);
    expect(shapeDepth(b)).toBeCloseTo(shapeDepth(second) * 2, 6);
    expect(b.x - a.x).toBeCloseTo(80, 6);
  });
});

describe("Keep proportions on the height handle (Discussion #2758)", () => {
  it("scales width and depth with the height, the bottom and the middle staying", () => {
    const box = made("box", { x: 7, z: -3 });
    const [pulled] = heightDrag([box], box.height * 1.5)!;
    expect(pulled.height).toBeCloseTo(box.height * 1.5, 6);
    expect(shapeWidth(pulled)).toBeCloseTo(shapeWidth(box) * 1.5, 6);
    expect(shapeDepth(pulled)).toBeCloseTo(shapeDepth(box) * 1.5, 6);
    expect(pulled.x).toBeCloseTo(7, 6);
    expect(pulled.z).toBeCloseTo(-3, 6);
    expect(bottomOf(pulled)).toBeCloseTo(0, 6);
  });

  it("keeps the top where it is from the lower arrow", () => {
    const box = made("box", { elevation: 10 });
    const [pulled] = heightDrag([box], box.height * 2, true)!;
    expect(worldBoxOfShapes([pulled]).max.y).toBeCloseTo(10 + box.height, 6);
    expect(pulled.height).toBeCloseTo(box.height * 2, 6);
  });

  it("scales a cylinder lying on its side and leaves it on its bottom", () => {
    const lying = made("cylinder", { rotationZ: 90 });
    const frame = frameOf([lying]);
    const [pulled] = heightDrag([lying], frame.height * 2)!;
    expect(pulled.height).toBeCloseTo(lying.height * 2, 6);
    expect(shapeWidth(pulled)).toBeCloseTo(shapeWidth(lying) * 2, 6);
    expect(bottomOf(pulled)).toBeCloseTo(bottomOf(lying), 6);
  });

  it("scales a selection alike, the spaces between too", () => {
    const first = made("box", {}, "a");
    const second = made("box", { x: 40 }, "b");
    const [a, b] = heightDrag([first, second], frameOf([first, second]).height * 2)!;
    expect(b.x - a.x).toBeCloseTo(80, 6);
    expect(shapeWidth(a)).toBeCloseTo(shapeWidth(first) * 2, 6);
  });

  it("leaves a text and a Gridfinity bin to the height alone", () => {
    expect(heightDrag([made("text")], 30)).toBeNull();
    expect(heightDrag([made("gridfinity")], 60)).toBeNull();
  });
});

describe("Keep proportions at the limits and with special bodies (review of #2758)", () => {
  it("stops the pulled side where the side that follows reaches the limit", () => {
    const long = made("box", { width: 10, depth: 200, height: 10 });
    const [pulled] = sideDrag([long], "right", 30, true, 220);
    expect(shapeDepth(pulled)).toBeCloseTo(220, 6);
    expect(shapeWidth(pulled)).toBeCloseTo(11, 6);
    expect(pulled.height).toBeCloseTo(11, 6);
  });

  it("does not shrink a plate wider than the arrow's limit", () => {
    const plate = made("box", { width: 200, depth: 200, height: 10 });
    const [pulled] = heightDrag([plate], 20, false, 180, 300)!;
    expect(shapeWidth(pulled)).toBeCloseTo(300, 6);
    expect(pulled.height).toBeCloseTo(15, 6);
  });

  it("keeps the upper face of a tilted body from the lower arrow", () => {
    const tilted = made("box", { rotationX: 30, elevation: 20 });
    const frame = frameOf([tilted]);
    const top = frame.center.clone().addScaledVector(frame.yAxis, frame.max.y);
    const [pulled] = heightDrag([tilted], frame.height * 2, true)!;
    const after = frameOf([pulled]);
    const topAfter = after.center.clone().addScaledVector(after.yAxis, after.max.y);
    expect(topAfter.distanceTo(top)).toBeCloseTo(0, 5);
  });

  it("stands on the other side of the fixed face when dragged past it", () => {
    const box = made("box", { elevation: 30 });
    const [pulled] = heightDrag([box], -box.height)!;
    expect(pulled.height).toBeCloseTo(box.height, 6);
    expect(shapeWidth(pulled)).toBeCloseTo(shapeWidth(box), 6);
    expect(pulled.elevation).toBeCloseTo(30 - box.height, 6);
  });

  it("gives a pulley the pulled size from a side handle", () => {
    const pulley = made("pulley");
    const [pulled] = sideDrag([pulley], "right", shapeWidth(pulley), true);
    expect(shapeWidth(pulled)).toBeGreaterThan(shapeWidth(pulley) * 1.8);
    expect(pulled.height).toBeGreaterThan(pulley.height * 1.8);
  });

  it("leaves a Gridfinity bin's height while its footprint takes no other unit", () => {
    const bin = made("gridfinity");
    const [pulled] = sideDrag([bin], "right", 5, true);
    expect(shapeWidth(pulled)).toBeCloseTo(shapeWidth(bin), 6);
    expect(pulled.height).toBeCloseTo(bin.height, 6);
  });

  it("leaves a text's thickness in a selection", () => {
    const text = made("text", {}, "a");
    const box = made("box", { x: 60 }, "b");
    const [first, second] = sideDrag([text, box], "right", 40, true);
    expect(first.height).toBeCloseTo(text.height, 6);
    expect(second.height).toBeGreaterThan(box.height);
  });

  it("stops the arrow at a pulley's least height, the fixed face staying", () => {
    const pulley = made("pulley", { elevation: 30 });
    const [pulled] = heightDrag([pulley], -2)!;
    expect(pulled.elevation! + pulled.height).toBeCloseTo(30, 6);
  });

  it("keeps the thickness of a text lying on its side in a selection", () => {
    const text = made("text", { rotationX: 90 }, "a");
    const box = made("box", { x: 80 }, "b");
    const [first] = sideDrag([text, box], "right", 40, true);
    expect(first.height).toBeCloseTo(text.height, 6);
    expect(shapeDepth(first)).toBeGreaterThan(shapeDepth(text));
  });

  it("stops a lying tray and a wide pulley at their least width, the proportions staying", () => {
    const tray = made("gridfinity", { gridfinityType: "tray", width: 40, depth: 15, height: 40, rotationX: 90 });
    const [low] = heightDrag([tray], 2)!;
    expect(shapeDepth(low)).toBeGreaterThanOrEqual(10 - 1e-6);
    expect(low.height / shapeWidth(low)).toBeCloseTo(1, 5);
    expect(bottomOf(low)).toBeCloseTo(bottomOf(tray), 5);
    const pulley = made("pulley", { pulleyTeeth: 12, pulleyBeltWidth: 30 });
    const [small] = heightDrag([pulley], 2)!;
    expect(small.height / shapeWidth(small)).toBeCloseTo(pulley.height / shapeWidth(pulley), 2);
  });
});
