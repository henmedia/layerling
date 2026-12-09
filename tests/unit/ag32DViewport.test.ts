// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createRulerMaterials, selectionFrameForShapes, getPartColoredMeshGeometry, partColoredGeometryCache, MAX_PART_COLORINGS_PER_MESH, sharedShapeMaterial } from "@/components/workplane/viewportShapeObjects";
import { cornerKeepsBothSides, patchWithResizeAnchor, resizeAnchorPointForFrame, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { noteCachedGeometryReleased, sweepCachedGeometries, unwatchCachedGeometries, watchCachedGeometries } from "@/lib/cachedGeometryRelease";
import type { WorkplaneShape } from "@/types/layerling";

const plate = horizontalPlacementWorkplane();

function made(kind: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: kind, x: 0, z: 0, elevation: 0, ...patch } as WorkplaneShape);
}

/** The clamp laid on its side (a pipe across the plate), resting on the plate. */
function lyingClamp(): WorkplaneShape {
  const clamp = made("pipeClamp", { rotationX: 90 });
  const bottom = worldBoxOfShapes([clamp]).min.y;
  return { ...clamp, elevation: (clamp.elevation ?? 0) - bottom };
}

function drag(shape: WorkplaneShape, handleKey: string, delta: THREE.Vector3) {
  const frame = selectionFrameForShapes([shape], [shape.id], plate)!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone();
  const transform = {
    startShape: shape,
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return { frame, after: canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(delta), handleKey, false, false, 0, 1000) } as WorkplaneShape) };
}

const box = (shape: WorkplaneShape) => worldBoxOfShapes([shape]);

describe("round 32, point 12: a pipe clamp lying on its side keeps its place when resized", () => {
  it("lies on its side, so its frame is upright on the plate", () => {
    const clamp = lyingClamp();
    expect(selectionFrameForShapes([clamp], [clamp.id], plate)!.lying).toBeTruthy();
  });

  it("does not slide when a side handle along a fixed measure is dragged", () => {
    const clamp = lyingClamp();
    const before = box(clamp);
    for (const handle of ["right-mid", "left-mid", "near-mid", "far-mid"]) {
      const signs = resizeSignsForHandle(handle);
      const { after } = drag(clamp, handle, new THREE.Vector3(signs.x * 12, 0, signs.z * 12));
      const now = box(after);
      expect(shapeWidth(after)).toBeCloseTo(shapeWidth(clamp), 6);
      expect(shapeDepth(after)).toBeCloseTo(shapeDepth(clamp), 6);
      // The side that is not dragged stays; a fixed measure moves neither side, the own height grows from the other side.
      if (signs.x > 0) expect(now.min.x).toBeCloseTo(before.min.x, 4);
      if (signs.x < 0) expect(now.max.x).toBeCloseTo(before.max.x, 4);
      if (signs.z > 0) expect(now.min.z).toBeCloseTo(before.min.z, 4);
      if (signs.z < 0) expect(now.max.z).toBeCloseTo(before.max.z, 4);
      expect(now.min.y).toBeCloseTo(before.min.y, 4);
    }
  });

  it("neither rises nor sinks when the top handle runs along a fixed measure", () => {
    const clamp = lyingClamp();
    const frame = selectionFrameForShapes([clamp], [clamp.id], plate)!;
    const patch = resizeShapeAlongFrameNormal(clamp, frame, frame.height + 15, false);
    const after = canonicalizeShape({ ...clamp, ...patch } as WorkplaneShape);
    expect(box(after).min.y).toBeCloseTo(box(clamp).min.y, 4);
    expect(box(after).max.y).toBeCloseTo(box(clamp).max.y, 4);
  });

  it("keeps the side that stays when a typed height goes below its least height", () => {
    const clamp = made("pipeClamp");
    const asked = patchWithResizeAnchor(clamp, { height: 0.5 }, "height", null);
    const after = canonicalizeShape({ ...clamp, ...asked } as WorkplaneShape);
    expect(asked.height).toBe(after.height);
    expect(box(after).min.y).toBeCloseTo(box(clamp).min.y, 6);
  });

  it("does not take both sides of a corner", () => {
    expect(cornerKeepsBothSides(made("pipeClamp"))).toBe(false);
    expect(cornerKeepsBothSides(made("box"))).toBe(true);
  });
});

describe("round 32, point 6.1: a see-through ruler is see-through on top too", () => {
  it("gives the scale on top the side's transparency", () => {
    const ruler = made("ruler", { transparent: true });
    const materials = createRulerMaterials(ruler, sharedShapeMaterial(ruler));
    const top = materials[2] as THREE.MeshStandardMaterial;
    expect(top.transparent).toBe(true);
    expect(top.opacity).toBeLessThan(1);
    expect(top.depthWrite).toBe(false);
    const solid = createRulerMaterials(made("ruler"), sharedShapeMaterial(made("ruler")))[2] as THREE.MeshStandardMaterial;
    expect(solid.transparent).toBe(false);
    expect(solid.opacity).toBe(1);
  });
});

describe("round 32, point 15: part colourings of a group mesh", () => {
  // Two boxes merged into one mesh: 24 triangles, each part a colour.
  function group(colorA: string): WorkplaneShape {
    const a = new THREE.BoxGeometry(10, 10, 10).toNonIndexed().translate(0, 5, 0);
    const b = new THREE.BoxGeometry(10, 10, 10).toNonIndexed().translate(10, 5, 0);
    const positions = [...Array.from(a.getAttribute("position").array), ...Array.from(b.getAttribute("position").array)];
    const mesh = { positions, triangleCount: positions.length / 9, baseWidth: 20, baseHeight: 10, baseDepth: 10 };
    const part = (id: string, x: number, color: string) => ({ id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 }) as WorkplaneShape;
    return {
      id: "g", name: "g", kind: "mesh", color: "#888888", x: 5, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 10, rotation: 0,
      importedMesh: mesh,
      groupedShapes: [part("a", 0, colorA), part("b", 10, "#00ff00")],
    } as unknown as WorkplaneShape;
  }

  it("keeps at most a few colourings per mesh, the most recently used ones", () => {
    const first = group("#ff0000");
    const mesh = first.importedMesh!;
    const kept = getPartColoredMeshGeometry(first);
    expect(kept).not.toBeNull();
    for (let index = 0; index < MAX_PART_COLORINGS_PER_MESH + 6; index += 1) {
      getPartColoredMeshGeometry({ ...group(`#${(index + 1).toString(16).padStart(2, "0")}0000`), importedMesh: mesh });
      // The first colouring is used again now and then: it stays.
      if (index % 3 === 0) expect(getPartColoredMeshGeometry(first)).toBe(kept);
    }
    expect(partColoredGeometryCache.get(mesh)!.size).toBeLessThanOrEqual(MAX_PART_COLORINGS_PER_MESH);
  });

  it("does not share its point and normal attributes, so a colouring that left the view is disposed", () => {
    const red = group("#ff0000");
    const mesh = red.importedMesh!;
    const oldGeometry = getPartColoredMeshGeometry(red)!;
    const newGeometry = getPartColoredMeshGeometry({ ...group("#0000ff"), importedMesh: mesh })!;
    expect(oldGeometry.getAttribute("position")).not.toBe(newGeometry.getAttribute("position"));
    // Same arrays: nothing copied in memory.
    expect(oldGeometry.getAttribute("position").array).toBe(newGeometry.getAttribute("position").array);
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(newGeometry));
    watchCachedGeometries(scene);
    let disposed = false;
    oldGeometry.addEventListener("dispose", () => { disposed = true; });
    let newDisposed = false;
    newGeometry.addEventListener("dispose", () => { newDisposed = true; });
    noteCachedGeometryReleased(oldGeometry);
    sweepCachedGeometries();
    expect(disposed).toBe(true);
    expect(newDisposed).toBe(false);
    unwatchCachedGeometries(scene);
  });
});
