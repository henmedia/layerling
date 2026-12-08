import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { meshForShape } from "@/lib/editorMeshCore";
import { noteAnchorWorld } from "@/lib/noteAnchoring";
import { shapeIsTurned, shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { groupedShape, quaternionForShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { canTakeGroupRotationAsZero, canTakeRotationAsZero, frameAlignedToFace, groupAlignedToFrame, groupPartsForAlignedFrame, groupPartsForRotationAsZero, groupTakenAsZero, meshAlignedToFace, notesOnNewFrame, rotationTakenAsZero, shapeAlignedToFrame } from "@/lib/rotationZero";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/** A lopsided tetrahedron standing on y = 0, its box centred in x and z. */
const CORNERS = [[-5, 0, -10], [5, 0, -10], [-5, 0, 10], [2, 8, 3]];
const positions = [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]].flatMap((face) => face.flatMap((index) => CORNERS[index]));

function turnedMesh(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "a", name: "Lightning", kind: "mesh", color: "#ffffff", x: 12, z: -7, elevation: 3, size: 20, width: 10, depth: 20, height: 8,
    rotation: 45, rotationX: 30, rotationZ: -20,
    importedMesh: { positions, baseWidth: 10, baseDepth: 20, baseHeight: 8, triangleCount: 4, sourceFormat: "stl", assetId: "file" },
    ...patch,
  } as WorkplaneShape);
}

function expectSameSpot(before: WorkplaneShape, after: WorkplaneShape) {
  const a = meshForShape(before);
  const b = meshForShape(after);
  expect(b.faces.length).toBe(a.faces.length);
  a.faces.forEach((face, f) => face.forEach((index, corner) => {
    const there = b.vertices[b.faces[f][corner]];
    a.vertices[index].forEach((value, axis) => expect(there[axis]).toBeCloseTo(value, 5));
  }));
}

describe("a mesh's rotation taken as zero (Discussion #2067)", () => {
  it("leaves the body where it stands, with its angles 0 and its handles along the plate", () => {
    const before = turnedMesh();
    const after = canonicalizeShape(rotationTakenAsZero(before)!);
    expect(shapeIsTurned(after)).toBe(false);
    expectSameSpot(before, after);
    const frame = selectionFrameForShapes([after], ["a"])!;
    [[frame.xAxis, [1, 0, 0]], [frame.yAxis, [0, 1, 0]], [frame.zAxis, [0, 0, 1]]].forEach(([axis, want]) =>
      (axis as { toArray(): number[] }).toArray().forEach((value, i) => expect(value).toBeCloseTo((want as number[])[i], 9)));
    // The file it came from is the unturned mesh, so it is no longer this body.
    expect(after.importedMesh?.assetId).toBeUndefined();
  });

  it("takes in a resize and a mirror", () => {
    const before = turnedMesh({ width: 25, height: 12, mirrorX: true });
    const after = canonicalizeShape(rotationTakenAsZero(before)!);
    expect(after.mirrorX).toBeFalsy();
    expectSameSpot(before, after);
  });

  it("turns the mesh's own normals with it", () => {
    const normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
    const before = turnedMesh({ rotation: 0, rotationX: 90, rotationZ: 0 });
    const after = rotationTakenAsZero({ ...before, importedMesh: { ...before.importedMesh!, normals } })!;
    [0, 0, 1].forEach((value, i) => expect(after.importedMesh!.normals![i]).toBeCloseTo(value, 9));
  });

  it("keeps the pivot and pinned notes on their spot", () => {
    const plain = turnedMesh();
    const before = { ...plain, rotationPivot: shapePivotFromWorld(plain, { x: 20, y: 5, z: 1 } as never) };
    const after = rotationTakenAsZero(before)!;
    const pivot = shapePivotWorld(after)!;
    [pivot.x, pivot.y, pivot.z].forEach((value, i) => expect(value).toBeCloseTo([20, 5, 1][i], 5));
    const note = { id: "n", text: "x", x: 0, y: 0, z: 0, anchor: { shapeId: "a", normalized: [0.3, 0.5, -0.2] } } as WorkplaneNote;
    const free = { id: "f", text: "y", x: 0, y: 0, z: 0 } as WorkplaneNote;
    const [moved, kept] = notesOnNewFrame([note, free], before, after);
    const was = noteAnchorWorld(before, note.anchor!.normalized);
    const now = noteAnchorWorld(after, moved.anchor!.normalized);
    (["x", "y", "z"] as const).forEach((axis) => expect(now[axis]).toBeCloseTo(was[axis], 5));
    expect(kept).toBe(free);
  });

  it("refuses what would lose something", () => {
    expect(canTakeRotationAsZero(turnedMesh())).toBe(true);
    expect(rotationTakenAsZero(turnedMesh({ rotation: 0, rotationX: 0, rotationZ: 0 }))).toBeNull();
    const box = turnedMesh({ kind: "box", importedMesh: undefined });
    const group = turnedMesh({ groupedShapes: [turnedMesh()] });
    const painted = { ...turnedMesh(), paint: [{}] } as unknown as WorkplaneShape;
    const textured = { ...turnedMesh(), surfaceTexture: {} } as unknown as WorkplaneShape;
    const exact = { ...turnedMesh(), cadBrep: "x" };
    const wrapped = { ...turnedMesh(), cylinderWrap: { diameter: 20 } };
    [box, group, painted, textured, exact, wrapped].forEach((shape) => {
      expect(canTakeRotationAsZero(shape)).toBe(false);
      expect(rotationTakenAsZero(shape)).toBeNull();
    });
  });
});

describe("a group's rotation taken as zero (Discussion #2321)", () => {
  const part = (id: string, kind: string, patch: Partial<WorkplaneShape>) => canonicalizeShape({
    id, name: id, kind, color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...patch,
  } as WorkplaneShape);

  /** Boxes, a cylinder and a wedge grouped, then laid on a slant as "Lay flat on face" leaves a group. */
  function turnedGroup(patch: Partial<WorkplaneShape> = {}) {
    const group = groupedShape([
      part("box1", "box", { x: -15, width: 10, depth: 120, height: 14 }),
      part("box2", "box", { x: 15, width: 10, depth: 120, height: 14 }),
      part("tube", "cylinder", { width: 16, depth: 16, height: 120, rotationX: 90, elevation: 0, z: 0 }),
      part("wedge", "wedge", { x: 0, z: 70, width: 40, depth: 20, height: 14 }),
    ])!;
    return canonicalizeShape({ ...group, name: "Profile", rotation: 20, rotationX: 48.37, ...patch });
  }

  const regroup = (before: WorkplaneShape) => groupTakenAsZero(before, canonicalizeShape(groupedShape(groupPartsForRotationAsZero(before)!)!));

  it("groups the parts again where they stand, with the frame along the plate and their measures kept", () => {
    const before = turnedGroup();
    expect(canTakeGroupRotationAsZero(before)).toBe(true);
    const after = regroup(before);
    expect(shapeIsTurned(after)).toBe(false);
    expect(after.id).toBe(before.id);
    expect(after.name).toBe("Profile");
    const frame = selectionFrameForShapes([after], [after.id])!;
    [[frame.xAxis, [1, 0, 0]], [frame.yAxis, [0, 1, 0]], [frame.zAxis, [0, 0, 1]]].forEach(([axis, want]) =>
      (axis as { toArray(): number[] }).toArray().forEach((value, i) => expect(value).toBeCloseTo((want as number[])[i], 9)));
    // Opened again, every part is the same shape, with the same measures, at the same spot and turned the same way.
    const was = restoreGroupedChildren(before);
    const is = restoreGroupedChildren(after);
    expect(is.map((shape) => shape.kind)).toEqual(was.map((shape) => shape.kind));
    is.forEach((shape, i) => {
      (["x", "z", "elevation", "width", "depth", "height"] as const).forEach((key) => expect(shape[key] ?? 0).toBeCloseTo(was[i][key] ?? 0, 6));
      expect(Math.abs(quaternionForShape(shape).dot(quaternionForShape(was[i])))).toBeCloseTo(1, 9);
    });
  });

  it("keeps the pivot and pinned notes on their spot", () => {
    const plain = turnedGroup();
    const before = { ...plain, rotationPivot: shapePivotFromWorld(plain, { x: 3, y: 9, z: -4 } as never) };
    const after = regroup(before);
    const pivot = shapePivotWorld(after)!;
    expect(pivot.x).toBeCloseTo(3, 6);
    expect(pivot.y).toBeCloseTo(9, 6);
    expect(pivot.z).toBeCloseTo(-4, 6);
    const note = { id: "n", text: "here", anchor: { shapeId: before.id, normalized: [0.2, 0.9, -0.4] } } as unknown as WorkplaneNote;
    const [moved] = notesOnNewFrame([note], before, after);
    const spot = noteAnchorWorld(before, note.anchor!.normalized);
    const now = noteAnchorWorld(after, moved.anchor!.normalized);
    (["x", "y", "z"] as const).forEach((axis) => expect(now[axis]).toBeCloseTo(spot[axis], 6));
  });

  it("refuses groups that would lose something, and one that is not turned", () => {
    expect(groupPartsForRotationAsZero(turnedGroup({ rotation: 0, rotationX: 0 }))).toBeNull();
    const plain = turnedGroup();
    [
      { ...plain, groupOperation: "bundle" },
      { ...plain, groupOperation: "hull" },
      { ...plain, locked: true },
      { ...plain, edgeTreatments: [{}] },
      { ...plain, groupedShapes: plain.groupedShapes!.map((shape, i) => (i === 0 ? { ...shape, locked: true } : shape)) },
    ].forEach((shape) => expect(canTakeGroupRotationAsZero(shape as unknown as WorkplaneShape)).toBe(false));
    expect(canTakeRotationAsZero(plain)).toBe(false);
  });
});

describe("align frame to face", () => {
  function worldTriangles(shape: WorkplaneShape): Float64Array {
    const mesh = meshForShape(shape);
    const out = new Float64Array(mesh.faces.length * 9);
    let offset = 0;
    for (const [a, b, c] of mesh.faces) {
      const va = mesh.vertices[a];
      const vb = mesh.vertices[b];
      const vc = mesh.vertices[c];
      out[offset++] = va[0]; out[offset++] = va[1]; out[offset++] = va[2];
      out[offset++] = vb[0]; out[offset++] = vb[1]; out[offset++] = vb[2];
      out[offset++] = vc[0]; out[offset++] = vc[1]; out[offset++] = vc[2];
    }
    return out;
  }

  /** Creates a plain mesh shaped like a box of (w, h, d) baked at a given tilt inside a 0/0/0 frame (like a split part). */
  function crookedBoxMesh(w: number, h: number, d: number, tilt: { x: number; y: number; z: number }): {
    shape: WorkplaneShape;
    topPoint: { x: number; y: number; z: number };
    topNormal: { x: number; y: number; z: number };
  } {
    const box = canonicalizeShape({
      id: "b", name: "SplitPart", kind: "box", color: "#5588cc", x: 10, z: -5, elevation: 4,
      size: Math.max(w, d), width: w, depth: d, height: h,
      rotation: tilt.y, rotationX: tilt.x, rotationZ: tilt.z,
    } as WorkplaneShape);
    const mesh = meshForShape(box);
    const b3 = new THREE.Box3();
    const v = new THREE.Vector3();
    mesh.vertices.forEach(([x, y, z]) => b3.expandByPoint(v.set(x, y, z)));
    const sz = b3.getSize(new THREE.Vector3());
    const mid = b3.getCenter(new THREE.Vector3());
    const pos: number[] = [];
    mesh.faces.forEach((f) => f.forEach((idx) => {
      const [x, y, z] = mesh.vertices[idx];
      pos.push(x - mid.x, y - b3.min.y, z - mid.z);
    }));
    const shape = canonicalizeShape({
      id: "m", name: "SplitPart", kind: "mesh", color: "#5588cc",
      x: mid.x, z: mid.z, elevation: b3.min.y,
      width: sz.x, depth: sz.z, height: sz.y, size: Math.max(sz.x, sz.z),
      rotation: 0, rotationX: 0, rotationZ: 0,
      importedMesh: { positions: pos, baseWidth: sz.x, baseDepth: sz.z, baseHeight: sz.y, triangleCount: mesh.faces.length, sourceFormat: "json" },
    } as WorkplaneShape);
    const q = quaternionForShape(box);
    const topNormal = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize();
    const topPoint = new THREE.Vector3(0, h / 2, 0).applyQuaternion(q).add(new THREE.Vector3(box.x, (box.elevation ?? 0) + h / 2, box.z));
    return {
      shape,
      topPoint: { x: topPoint.x, y: topPoint.y, z: topPoint.z },
      topNormal: { x: topNormal.x, y: topNormal.y, z: topNormal.z },
    };
  }

  it("aligns a crooked box sitting inside a 0/0/0 frame so dimensions match true edge lengths and no world vertex moves", () => {
    const { shape: before, topPoint, topNormal } = crookedBoxMesh(40, 12, 24, { x: 25, y: 35, z: -15 });
    expect(shapeIsTurned(before)).toBe(false);
    // Before aligning, the AABB is much larger than the true box (40 x 12 x 24).
    expect(before.height).toBeGreaterThan(18);

    const res = meshAlignedToFace(before, topPoint, topNormal);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const after = canonicalizeShape(res.shape);

    expectSameSpot(before, after);
    const sortedDims = [shapeWidth(after), after.height, shapeDepth(after)].sort((a, b) => a - b);
    expect(sortedDims[0]).toBeCloseTo(12, 3);
    expect(sortedDims[1]).toBeCloseTo(24, 3);
    expect(sortedDims[2]).toBeCloseTo(40, 3);
    expect(shapeIsTurned(after)).toBe(true);
  });

  it("gives 0/0/0 for an already upright cuboid", () => {
    const { shape: before, topPoint, topNormal } = crookedBoxMesh(30, 10, 20, { x: 0, y: 0, z: 0 });
    const res = meshAlignedToFace(before, topPoint, topNormal);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.frame.rotation).toBe(0);
    expect(res.frame.rotationX).toBe(0);
    expect(res.frame.rotationZ).toBe(0);
    expectSameSpot(before, canonicalizeShape(res.shape));
  });

  it("handles a mirrored and stretched mesh without moving world vertices", () => {
    const { shape: base } = crookedBoxMesh(30, 10, 20, { x: 20, y: 30, z: 0 });
    const before = canonicalizeShape({ ...base, width: base.width! * 1.4, height: base.height * 0.8, mirrorX: true });
    const tris = worldTriangles(before);
    // Pick the first triangle's centroid and normal
    const a = new THREE.Vector3(tris[0], tris[1], tris[2]);
    const b = new THREE.Vector3(tris[3], tris[4], tris[5]);
    const c = new THREE.Vector3(tris[6], tris[7], tris[8]);
    const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();

    const res = meshAlignedToFace(before, mid, n);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const after = canonicalizeShape(res.shape);
    expect(after.mirrorX).toBeFalsy();
    expectSameSpot(before, after);
  });

  it("aligns a round flat face (cylinder cap) to the world/workplane direction instead of an arbitrary facet edge", () => {
    const cyl = canonicalizeShape({
      id: "c", name: "Cyl", kind: "cylinder", color: "#888", x: 0, z: 0, elevation: 0,
      size: 20, width: 20, depth: 20, height: 30, sides: 64,
      rotation: 17, rotationX: 25, rotationZ: 0,
    } as WorkplaneShape);
    const tris = worldTriangles(cyl);
    const q = quaternionForShape(cyl);
    const topNormal = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize();
    const topPoint = new THREE.Vector3(0, 15, 0).applyQuaternion(q).add(new THREE.Vector3(0, 15, 0));

    const read = frameAlignedToFace(tris, topPoint, topNormal);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    // Cylinder cap tilted 25° around X (with arbitrary 17° yaw around cylinder axis): aligned frame should be pure X=25°, Y=0°, Z=0°!
    expect(read.frame.rotationX).toBeCloseTo(25, 1);
    expect(read.frame.rotation).toBe(0);
    expect(read.frame.rotationZ).toBe(0);
  });

  it("rejects curved faces with reason 'curved'", () => {
    const cyl = canonicalizeShape({
      id: "c", name: "Cyl", kind: "cylinder", color: "#888", x: 0, z: 0, elevation: 0,
      size: 20, width: 20, depth: 20, height: 30, sides: 64, rotation: 0,
    } as WorkplaneShape);
    const tris = worldTriangles(cyl);
    // Find a side-wall triangle (horizontal normal, |ny| < 0.1) and click its centroid with its exact facet normal.
    let point = { x: 0, y: 0, z: 0 };
    let normal = { x: 1, y: 0, z: 0 };
    for (let i = 0; i + 8 < tris.length; i += 9) {
      const a = new THREE.Vector3(tris[i], tris[i + 1], tris[i + 2]);
      const b = new THREE.Vector3(tris[i + 3], tris[i + 4], tris[i + 5]);
      const c = new THREE.Vector3(tris[i + 6], tris[i + 7], tris[i + 8]);
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
      if (Math.abs(n.y) < 0.1) {
        const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3);
        point = { x: mid.x, y: mid.y, z: mid.z };
        normal = { x: n.x, y: n.y, z: n.z };
        break;
      }
    }
    const read = frameAlignedToFace(tris, point, normal);
    expect(read).toEqual({ ok: false, reason: "curved" });
  });

  it("aligns a plain group (even at 0/0/0) while keeping parts' measures, world positions, pivot and notes", () => {
    const p1 = canonicalizeShape({
      id: "p1", name: "p1", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 10,
      size: 40, width: 40, depth: 20, height: 10, rotation: 30, rotationX: 20, rotationZ: 0,
    } as WorkplaneShape);
    const p2 = canonicalizeShape({
      id: "p2", name: "p2", kind: "box", color: "#2174d4", x: 0, z: 0, elevation: 10,
      size: 16, width: 16, depth: 10, height: 24, rotation: 30, rotationX: 20, rotationZ: 0,
    } as WorkplaneShape);
    const rawGroup = canonicalizeShape({ ...groupedShape([p1, p2])!, name: "TiltedGroup" });
    const before: WorkplaneShape = {
      ...rawGroup,
      rotationPivot: shapePivotFromWorld(rawGroup, { x: 5, y: 12, z: -3 } as never),
      pinnedSizes: { width: true },
    };
    expect(shapeIsTurned(before)).toBe(false);

    const frame = { rotation: 30, rotationX: 20, rotationZ: 0 };
    const plan = groupPartsForAlignedFrame(before, frame)!;
    expect(plan).not.toBeNull();
    const rebuilt = canonicalizeShape(groupedShape(plan.parts)!);
    const after = canonicalizeShape(groupAlignedToFrame(before, rebuilt, plan.frame, plan.pivot));

    expect(after.id).toBe(before.id);
    expect(after.name).toBe("TiltedGroup");
    expect(after.pinnedSizes).toEqual({ width: true });
    expect(after.rotation).toBeCloseTo(30, 1);
    expect(after.rotationX).toBeCloseTo(20, 1);
    expect(after.rotationZ).toBe(0);
    // Group bounding box should now tightly match 40 x 24 x 20!
    expect(shapeWidth(after)).toBeCloseTo(40, 2);
    expect(after.height).toBeCloseTo(24, 2);
    expect(shapeDepth(after)).toBeCloseTo(20, 2);

    // Every child keeps its measures, world center, and world orientation.
    const was = restoreGroupedChildren(before);
    const is = restoreGroupedChildren(after);
    expect(is.map((s) => s.kind)).toEqual(was.map((s) => s.kind));
    is.forEach((s, i) => {
      (["x", "z", "elevation", "width", "depth", "height"] as const).forEach((key) => expect(s[key] ?? 0).toBeCloseTo(was[i][key] ?? 0, 4));
      expect(Math.abs(quaternionForShape(s).dot(quaternionForShape(was[i])))).toBeCloseTo(1, 6);
    });

    // Pivot and pinned notes stay at their world spots.
    const pivot = shapePivotWorld(after)!;
    expect(pivot.x).toBeCloseTo(5, 4);
    expect(pivot.y).toBeCloseTo(12, 4);
    expect(pivot.z).toBeCloseTo(-3, 4);
    const note = { id: "n", text: "pin", anchor: { shapeId: before.id, normalized: [0.1, 0.7, -0.3] } } as unknown as WorkplaneNote;
    const [moved] = notesOnNewFrame([note], before, after);
    const wasSpot = noteAnchorWorld(before, note.anchor!.normalized);
    const nowSpot = noteAnchorWorld(after, moved.anchor!.normalized);
    (["x", "y", "z"] as const).forEach((axis) => expect(nowSpot[axis]).toBeCloseTo(wasSpot[axis], 4));
  });

  it("preserves shading normals in the aligned frame", () => {
    const normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
    const before = turnedMesh({ rotation: 0, rotationX: 0, rotationZ: 0 });
    const after = shapeAlignedToFrame({ ...before, importedMesh: { ...before.importedMesh!, normals } }, { rotation: 0, rotationX: 90, rotationZ: 0 })!;
    // World normal (0, 1, 0) expressed in a frame rotated +90° around X is (0, 0, -1).
    [0, 0, -1].forEach((value, i) => expect(after.importedMesh!.normals![i]).toBeCloseTo(value, 6));
  });
});
