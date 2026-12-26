import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import {
  resizeAnchorPointForFrame,
  resizeShapeAlongFrameNormal,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { createLatchGeometry, latchBox, latchPlan } from "@/lib/latchShape";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function makeLatch(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "latch")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
  const merged = { ...base, id: "latch-1", ...overrides };
  return canonicalizeShape(
    overrides.width === undefined && overrides.depth === undefined && overrides.height === undefined
      ? { ...merged, ...latchBox(merged) }
      : merged,
  );
}

function dragHandle(shape: WorkplaneShape, handleKey: string, deltaAlong: { x?: number; z?: number }) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone()
    .add(frame.xAxis.clone().multiplyScalar((signs.x * frame.width) / 2))
    .add(frame.zAxis.clone().multiplyScalar((signs.z * frame.depth) / 2));
  const delta = frame.xAxis.clone().multiplyScalar(deltaAlong.x ?? 0)
    .add(frame.zAxis.clone().multiplyScalar(deltaAlong.z ?? 0));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  const patch = resizeShapeFromFrameHandle(transform, start.clone().add(delta), handleKey, false, false, 0, 500);
  return canonicalizeShape({ ...shape, ...patch });
}

function geomToManifold(geom: THREE.BufferGeometry) {
  const pos = geom.getAttribute("position");
  const idx = geom.getIndex();
  const vertProperties = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    vertProperties[i * 3] = pos.getX(i);
    vertProperties[i * 3 + 1] = pos.getY(i);
    vertProperties[i * 3 + 2] = pos.getZ(i);
  }
  const triVerts = idx ? new Uint32Array(idx.array) : Uint32Array.from({ length: pos.count }, (_, i) => i);
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
  mesh.merge();
  return runtime.Manifold.ofMesh(mesh);
}

describe("Audit gp35-21 (S4-G): latch handle pulls update latch settings instead of stretching", () => {
  it("height pull sets latchSpacing and keeps pins/sockets round with zero swing overlap", () => {
    const start = makeLatch();
    const frame = selectionFrameForShapes([start], [start.id])!;
    const targetHeight = start.height * 1.5;
    const pulled = canonicalizeShape({ ...start, ...resizeShapeAlongFrameNormal(start, frame, targetHeight, false) });
    const box = latchBox(pulled);
    expect(shapeWidth(pulled)).toBeCloseTo(box.width, 6);
    expect(shapeDepth(pulled)).toBeCloseTo(box.depth, 6);
    expect(pulled.height).toBeCloseTo(box.height, 6);
    expect(pulled.height).toBeCloseTo(targetHeight, 4);
    expect(pulled.latchSpacing).toBeGreaterThan(latchPlan(start).measures.spacing);
    expect(pulled.elevation).toBeCloseTo(0, 4);

    // Clip still turns freely about the body's pin from 0 to 80 degrees without overlapping.
    const plan = latchPlan(pulled);
    const geom = createLatchGeometry(pulled);
    const solid = geomToManifold(geom);
    const parts = solid.decompose();
    expect(parts).toHaveLength(3);
    // Clip spans from near bodyPin to lidPin (tallest Y extent).
    parts.sort((a, b) => (b.boundingBox().max[1] - b.boundingBox().min[1]) - (a.boundingBox().max[1] - a.boundingBox().min[1]));
    const clip = parts[0];
    const pins = runtime.Manifold.union([parts[1], parts[2]]);
    const pinY = plan.bodyPin;
    const pinZ = plan.measures.reach - (plan.clipNear + plan.depth / 2);
    for (const deg of [0, 10, 20, 40, 80]) {
      const swung = clip.translate([0, -pinY, -pinZ]).rotate([deg, 0, 0]).translate([0, pinY, pinZ]);
      const inter = swung.intersect(pins);
      expect(inter.volume(), `deg=${deg}`).toBeLessThan(1e-6);
      inter.delete();
      swung.delete();
    }
    pins.delete();
    parts.forEach((part) => part.delete());
    solid.delete();
    geom.dispose();
  });

  it("depth pull leaves depth, size and position unchanged without stretching", () => {
    const start = makeLatch();
    const pulled = dragHandle(start, "near", { z: -shapeDepth(start) * 0.5 });
    const box = latchBox(pulled);
    expect(shapeWidth(pulled)).toBeCloseTo(box.width, 6);
    expect(shapeDepth(pulled)).toBeCloseTo(box.depth, 6);
    expect(pulled.height).toBeCloseTo(box.height, 6);
    expect(shapeDepth(pulled)).toBeCloseTo(shapeDepth(start), 6);
    expect(pulled.z).toBeCloseTo(start.z, 4);
  });

  it("width pull sets latchWidth within limits and anchors opposite edge", () => {
    const start = makeLatch(); // width = 17.6, left edge at -8.8
    const leftEdge = start.x - shapeWidth(start) / 2;

    const wider = dragHandle(start, "right", { x: 8 });
    const widerBox = latchBox(wider);
    expect(shapeWidth(wider)).toBeCloseTo(widerBox.width, 6);
    expect(shapeDepth(wider)).toBeCloseTo(widerBox.depth, 6);
    expect(wider.height).toBeCloseTo(widerBox.height, 6);
    expect(wider.latchWidth).toBeGreaterThan(12);
    expect(wider.x - shapeWidth(wider) / 2).toBeCloseTo(leftEdge, 4);

    // Dragged past max latchWidth (30 -> span 38.8) clamps cleanly and keeps left edge anchored.
    const clamped = dragHandle(start, "right", { x: 100 });
    expect(clamped.latchWidth).toBeCloseTo(30, 6);
    expect(shapeWidth(clamped)).toBeCloseTo(latchBox(clamped).width, 6);
    expect(clamped.x - shapeWidth(clamped) / 2).toBeCloseTo(leftEdge, 4);
  });

  it("maps clip handles cleanly (height sets latchWidth, width sets latchSpacing, depth stays)", () => {
    const clip = makeLatch({ latchPart: "clip" });
    const frame = selectionFrameForShapes([clip], [clip.id])!;

    const taller = canonicalizeShape({ ...clip, ...resizeShapeAlongFrameNormal(clip, frame, 20, false) });
    expect(taller.latchWidth).toBeCloseTo(20, 4);
    expect(taller.height).toBeCloseTo(latchBox(taller).height, 6);
    expect(shapeWidth(taller)).toBeCloseTo(latchBox(taller).width, 6);
    expect(shapeDepth(taller)).toBeCloseTo(latchBox(taller).depth, 6);

    const longer = dragHandle(clip, "right", { x: 10 });
    expect(longer.latchSpacing).toBeCloseTo(latchPlan(clip).measures.spacing + 10, 4);
    expect(shapeWidth(longer)).toBeCloseTo(latchBox(longer).width, 6);
    expect(shapeDepth(longer)).toBeCloseTo(latchBox(longer).depth, 6);

    const squeezed = dragHandle(clip, "near", { z: -shapeDepth(clip) * 0.5 });
    expect(shapeDepth(squeezed)).toBeCloseTo(shapeDepth(clip), 6);
  });

  it("ignores height pull when a lying latch has its fixed depth pointing up", () => {
    const start = makeLatch({ rotationX: 90 });
    const frame = selectionFrameForShapes([start], [start.id], horizontalPlacementWorkplane())!;
    const patch = resizeShapeAlongFrameNormal(start, frame, shapeDepth(start) * 0.5, false);
    expect(patch).toEqual({});
  });

  it("preserves the mesh of a saved stretched latch unchanged", () => {
    const base = makeLatch();
    const saved = canonicalizeShape({ ...base, height: base.height * 1.5, depth: shapeDepth(base) * 0.5 });
    expect(saved.height).toBeCloseTo(base.height * 1.5, 6);
    expect(shapeDepth(saved)).toBeCloseTo(shapeDepth(base) * 0.5, 6);
    const geom = createLatchGeometry(saved);
    const bb = geom.boundingBox!;
    expect(bb.max.y - bb.min.y).toBeCloseTo(base.height * 1.5, 4);
    expect(bb.max.z - bb.min.z).toBeCloseTo(shapeDepth(base) * 0.5, 4);
    geom.dispose();
  });
});
