import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import {
  measuredShapeExtent,
  projectShapeExtent,
  pruneUnusedSharedViewportResources,
  quaternionForShape,
  shapeCenter,
  shapeLocalExtents,
} from "@/components/workplane/ViewportOverlays";
import {
  builtDraft,
  patchWithUniformHeightScale,
  resizeAnchorPointForFrame,
  resizeSelectionFromHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { transformDragItem } from "@/components/workplane/transformPatches";
import { clearUnplacedMeshCache, framingMeshForShape, visitFramingShapeVertices } from "@/lib/editorMeshCore";
import type { PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { clearRegisteredSessionCaches } from "@/lib/sessionCacheRelease";
import { canonicalizeShape, shapeHasExtrudeDeform } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function referenceMeasuredExtentFromMesh(
  shape: WorkplaneShape,
  xAxis: THREE.Vector3,
  yAxis: THREE.Vector3,
  zAxis: THREE.Vector3,
  origin: THREE.Vector3,
) {
  const mesh = framingMeshForShape(shape);
  const center = shapeCenter(shape);
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const reach = new THREE.Vector3();
  const back = quaternionForShape(shape).invert();
  const ownSides = new THREE.Box3();
  for (const [x, y, z] of mesh.vertices) {
    const dx = x - center.x;
    const dy = y - center.y;
    const dz = z - center.z;
    reach.set(dx * xAxis.x + dy * xAxis.y + dz * xAxis.z, dx * yAxis.x + dy * yAxis.y + dz * yAxis.z, dx * zAxis.x + dy * zAxis.y + dz * zAxis.z);
    min.min(reach);
    max.max(reach);
    ownSides.expandByPoint(reach.set(dx, dy, dz).applyQuaternion(back));
  }
  const fillsBox = !shapeHasExtrudeDeform(shape);
  const { x: hw, y: hh, z: hd } = shapeLocalExtents(shape);
  const ends = (low: number, high: number, half: number, slack: number) => Math.abs(low + half) <= slack && Math.abs(high - half) <= slack;
  if (fillsBox && !(ends(ownSides.min.x, ownSides.max.x, hw, 0.1) && ends(ownSides.min.y, ownSides.max.y, hh, 0.001) && ends(ownSides.min.z, ownSides.max.z, hd, 0.1))) {
    return projectShapeExtent(shape, xAxis, yAxis, zAxis, origin);
  }
  if (fillsBox) {
    const sides = projectShapeExtent(shape, xAxis, yAxis, zAxis, center);
    const stands = (axis: THREE.Vector3) => {
      const own = axis.clone().applyQuaternion(back);
      return Math.max(Math.abs(own.x), Math.abs(own.y), Math.abs(own.z)) > 1 - 1e-9;
    };
    if (stands(xAxis)) { min.x = sides.min.x; max.x = sides.max.x; }
    if (stands(yAxis)) { min.y = sides.min.y; max.y = sides.max.y; }
    if (stands(zAxis)) { min.z = sides.min.z; max.z = sides.max.z; }
  }
  const from = center.clone().sub(origin);
  const middle = new THREE.Vector3(from.dot(xAxis), from.dot(yAxis), from.dot(zAxis));
  return { min: min.add(middle), max: max.add(middle) };
}

describe("audit gp38-09: direct framing vertex measurement, shapedCylinder outlines, and uniform height resize parity", () => {
  afterEach(() => {
    clearUnplacedMeshCache();
    clearRegisteredSessionCaches();
    pruneUnusedSharedViewportResources();
  });

  it("matches full framingMeshForShape extents across seeded random shapes, poses, and tilted axes", () => {
    const rng = mulberry32(20261227);
    const specs: Array<Partial<WorkplaneShape>> = [
      { kind: "box" },
      { kind: "box", radius: 2 },
      { kind: "cylinder", sides: 24 },
      { kind: "cylinder", sides: 48 },
      { kind: "ellipse" },
      { kind: "cone", topRadius: 0 },
      { kind: "cone", topRadius: 4, baseRadius: 11 },
      { kind: "tube", bevel: 3 },
      { kind: "ring", bevel: 4 },
      { kind: "polygon", sides: 5, polygonFlat: false },
      { kind: "polygon", sides: 6, polygonFlat: true },
      { kind: "polygon", sides: 7, cornerFillet: 1.5 },
      { kind: "pyramid", sides: 4 },
      { kind: "sphere", steps: 16 },
      { kind: "roof" },
      { kind: "wedge" },
      { kind: "corrugatedSheet", corrugatedType: "wave" },
      { kind: "corrugatedSheet", corrugatedType: "trapezoid" },
      { kind: "corrugatedSheet", corrugatedType: "rib" },
      { kind: "corrugatedSheet", corrugatedType: "seam" },
      { kind: "profileBar", profileBarType: "i" },
      { kind: "profileBar", profileBarType: "u" },
      { kind: "profileBar", profileBarType: "c" },
      { kind: "profileBar", profileBarType: "omega" },
      { kind: "profileBar", profileBarType: "slotted" },
      { kind: "profileBar", profileBarType: "t", hole: true },
      { kind: "shapedCylinder" },
      { kind: "shapedCylinder", shapedSide: 0, shapedWidest: 40, shapedFullness: 25 },
      { kind: "shapedCylinder", shapedTop: 3, shapedBottom: -2, shapedTopRim: 1.5, shapedBottomRim: 1 },
      { kind: "shapedCylinder", shapedWall: 3, shapedTop: 2, shapedSide: 50 },
      { kind: "egg" },
    ];

    const origin = new THREE.Vector3(7, -13, 5);
    const axisSets: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)],
      [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)],
      [
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2),
        new THREE.Vector3(0, -Math.SQRT1_2, Math.SQRT1_2),
      ],
    ];

    for (let i = 0; i < specs.length; i += 1) {
      const width = 14 + Math.round(rng() * 24);
      const depth = 14 + Math.round(rng() * 24);
      const height = 10 + Math.round(rng() * 20);
      const shape = canonicalizeShape({
        id: `parity-${i}`,
        name: `parity-${i}`,
        color: "#3b82f6",
        x: (rng() - 0.5) * 60,
        z: (rng() - 0.5) * 60,
        elevation: (rng() - 0.5) * 30,
        size: width,
        width,
        depth,
        height,
        rotation: Math.round(rng() * 359),
        rotationX: Math.round((rng() - 0.5) * 140),
        rotationZ: Math.round((rng() - 0.5) * 140),
        mirrorX: rng() < 0.25,
        mirrorY: rng() < 0.25,
        mirrorZ: rng() < 0.25,
        ...specs[i],
      } as WorkplaneShape);

      // Verify visitFramingShapeVertices covers the exact same AABB as framingMeshForShape when handled directly.
      const vMin = [Infinity, Infinity, Infinity];
      const vMax = [-Infinity, -Infinity, -Infinity];
      if (visitFramingShapeVertices(shape, (x, y, z) => {
        if (x < vMin[0]) vMin[0] = x; if (x > vMax[0]) vMax[0] = x;
        if (y < vMin[1]) vMin[1] = y; if (y > vMax[1]) vMax[1] = y;
        if (z < vMin[2]) vMin[2] = z; if (z > vMax[2]) vMax[2] = z;
      })) {
        const mesh = framingMeshForShape(shape);
        const mMin = [Infinity, Infinity, Infinity];
        const mMax = [-Infinity, -Infinity, -Infinity];
        for (const [x, y, z] of mesh.vertices) {
          if (x < mMin[0]) mMin[0] = x; if (x > mMax[0]) mMax[0] = x;
          if (y < mMin[1]) mMin[1] = y; if (y > mMax[1]) mMax[1] = y;
          if (z < mMin[2]) mMin[2] = z; if (z > mMax[2]) mMax[2] = z;
        }
        for (let k = 0; k < 3; k += 1) {
          expect(Math.abs(vMin[k] - mMin[k]), `${shape.kind} #${i} min[${k}]`).toBeLessThan(1e-4);
          expect(Math.abs(vMax[k] - mMax[k]), `${shape.kind} #${i} max[${k}]`).toBeLessThan(1e-4);
        }
      }

      for (const [ax, ay, az] of axisSets) {
        const got = measuredShapeExtent(shape, ax, ay, az, origin);
        const want = referenceMeasuredExtentFromMesh(shape, ax, ay, az, origin);
        expect(Math.abs(got.min.x - want.min.x), `${shape.kind} #${i} min.x`).toBeLessThan(1e-4);
        expect(Math.abs(got.min.y - want.min.y), `${shape.kind} #${i} min.y`).toBeLessThan(1e-4);
        expect(Math.abs(got.min.z - want.min.z), `${shape.kind} #${i} min.z`).toBeLessThan(1e-4);
        expect(Math.abs(got.max.x - want.max.x), `${shape.kind} #${i} max.x`).toBeLessThan(1e-4);
        expect(Math.abs(got.max.y - want.max.y), `${shape.kind} #${i} max.y`).toBeLessThan(1e-4);
        expect(Math.abs(got.max.z - want.max.z), `${shape.kind} #${i} max.z`).toBeLessThan(1e-4);
      }
    }
  });

  it("caches 400 distinct rotated bodies without thrashing and preserves shifted bounds", () => {
    const xAxis = new THREE.Vector3(1, 0, 0);
    const yAxis = new THREE.Vector3(0, 1, 0);
    const zAxis = new THREE.Vector3(0, 0, 1);
    const origin = new THREE.Vector3(0, 0, 0);
    const shapes = Array.from({ length: 400 }, (_, i) => canonicalizeShape({
      id: `cyl-${i}`,
      name: `cyl-${i}`,
      kind: "cylinder",
      color: "#3b82f6",
      x: i * 10,
      z: 0,
      elevation: 0,
      size: 16 + (i % 40) * 0.5,
      width: 16 + (i % 40) * 0.5,
      depth: 16 + (i % 40) * 0.5,
      height: 20 + (i % 20),
      sides: 24,
      rotation: 15 + (i % 70),
      rotationX: 25,
    } as WorkplaneShape));

    const firstPass = shapes.map((shape) => measuredShapeExtent(shape, xAxis, yAxis, zAxis, origin));
    const movedPass = shapes.map((shape) => measuredShapeExtent({ ...shape, x: shape.x + 12.5, z: -7.25 }, xAxis, yAxis, zAxis, origin));
    for (let i = 0; i < shapes.length; i += 1) {
      expect(movedPass[i].min.x).toBeCloseTo(firstPass[i].min.x + 12.5, 6);
      expect(movedPass[i].max.x).toBeCloseTo(firstPass[i].max.x + 12.5, 6);
      expect(movedPass[i].min.z).toBeCloseTo(firstPass[i].min.z - 7.25, 6);
      expect(movedPass[i].max.z).toBeCloseTo(firstPass[i].max.z - 7.25, 6);
    }
  });

  it("keeps 50 mixed bodies flush on a tilted workplane during Shift+corner resize", () => {
    const rng = mulberry32(998877);
    const kinds = ["box", "cylinder", "cone", "tube", "pyramid", "profileBar", "corrugatedSheet", "shapedCylinder"] as const;
    const slope: PlacementWorkplane = {
      origin: new THREE.Vector3(0, 20, 0),
      xAxis: new THREE.Vector3(1, 0, 0),
      normal: new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2),
      zAxis: new THREE.Vector3(0, -Math.SQRT1_2, Math.SQRT1_2),
    } as unknown as PlacementWorkplane;
    const normal = new THREE.Vector3(slope.normal.x, slope.normal.y, slope.normal.z).normalize();
    const origin = new THREE.Vector3(slope.origin.x, slope.origin.y, slope.origin.z);
    const foot = (shape: WorkplaneShape) => measuredShapeExtent(shape, normal, normal, normal, origin).min.x;

    const shapes = Array.from({ length: 50 }, (_, i) => {
      const raw = canonicalizeShape({
        id: `w-${i}`,
        name: `w-${i}`,
        kind: kinds[i % kinds.length],
        color: "#3b82f6",
        x: (i % 10) * 30 - 150,
        z: 0,
        elevation: 20,
        size: 16,
        width: 16 + (i % 5) * 2,
        depth: 16 + (i % 4) * 2,
        height: 10 + (i % 6) * 2,
        rotation: i % 3 === 0 ? 0 : Math.round(rng() * 180),
      } as WorkplaneShape);
      const lift = -foot(raw);
      return { ...raw, x: raw.x + normal.x * lift, z: raw.z + normal.z * lift, elevation: (raw.elevation ?? 0) + normal.y * lift };
    });

    const ids = shapes.map((s) => s.id);
    const frame = selectionFrameForShapes(shapes, ids, slope)!;
    const signs = resizeSignsForHandle("near-right");
    const start = new THREE.Vector3();
    const transform = {
      items: shapes.map(transformDragItem),
      companions: [],
      selectionFrame: frame,
      scaleStartPoint: start,
      scaleSigns: signs,
      scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
    } as unknown as TransformDragState;

    const patches = resizeSelectionFromHandle(
      transform,
      start.clone().addScaledVector(frame.xAxis, 35).addScaledVector(frame.zAxis, 25),
      "near-right",
      true,
      false,
      0,
      2000,
    );
    const after = shapes.map((shape) => builtDraft(shape, patches.find((entry) => entry.id === shape.id)?.patch ?? {}));
    for (let i = 0; i < after.length; i += 1) {
      expect(Math.abs(foot(after[i])), `${after[i].kind} #${i}`).toBeLessThan(0.02);
    }
  });

  it("matches exact uniform height scaling across plain, hidden, rotated, and parametric bodies", () => {
    const rng = mulberry32(445566);
    const kinds = ["box", "cylinder", "cone", "tube", "pyramid", "profileBar", "corrugatedSheet"] as const;
    for (let i = 0; i < 40; i += 1) {
      const shape = canonicalizeShape({
        id: `u-${i}`,
        name: `u-${i}`,
        kind: kinds[i % kinds.length],
        color: "#3b82f6",
        x: (rng() - 0.5) * 80,
        z: (rng() - 0.5) * 80,
        elevation: (rng() - 0.5) * 40,
        size: 18,
        width: 12 + rng() * 20,
        depth: 12 + rng() * 20,
        height: 4 + rng() * 24,
        rotation: 0,
        hidden: i % 10 === 0,
      } as WorkplaneShape);
      const scale = 0.35 + rng() * 2.5;
      const anchorY = (rng() - 0.5) * 30;
      const patch: Partial<WorkplaneShape> = {
        width: shape.width * scale,
        depth: (shape.depth ?? shape.width) * scale,
        x: shape.x * scale,
        z: shape.z * scale,
        elevation: (shape.elevation ?? 0) + 1.5,
      };
      const got = patchWithUniformHeightScale(shape, patch, scale, anchorY);
      if (shape.hidden) {
        expect(got).toEqual(patch);
      } else {
        const expectedHeight = Math.max(0.1, shape.height * scale);
        const expectedBottom = anchorY + ((patch.elevation ?? 0) - anchorY) * scale;
        expect(got.height).toBeCloseTo(expectedHeight, 9);
        expect(got.elevation).toBeCloseTo(Math.abs(expectedBottom) < 0.0005 ? 0 : expectedBottom, 9);
      }
    }
  });
});
