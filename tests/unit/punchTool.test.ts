import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { defaultPunchDepth, meshIsClosed, meshSilhouette, punchAxisBetween, punchEntrySide, punchPlan, punchSideName } from "@/lib/punchTool";
import type { SketchProfile } from "@/types/layerling";

/** A box from its two corners, as a loose mesh; several of them overlap without being joined, as a model with stray shells. */
function boxes(...corners: Array<[Vec3, Vec3]>): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (const [[x0, y0, z0], [x1, y1, z1]] of corners) {
    const base = vertices.length;
    vertices.push([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]];
    for (const [a, b, c, d] of quads) faces.push([base + a, base + b, base + c], [base + a, base + c, base + d]);
  }
  return { name: "test", vertices, faces };
}

function rotateMeshY(mesh: MeshData, degrees: number): MeshData {
  const rad = (degrees * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    name: mesh.name,
    vertices: mesh.vertices.map(([x, y, z]) => [x * c - z * s, y, x * s + z * c]),
    faces: mesh.faces,
  };
}

function combineMeshes(...meshes: MeshData[]): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (const mesh of meshes) {
    const base = vertices.length;
    for (const vertex of mesh.vertices) vertices.push(vertex);
    for (const [a, b, c] of mesh.faces) faces.push([base + a, base + b, base + c]);
  }
  return { name: "combined", vertices, faces };
}

/** A flat horizontal top plate subdivided into `n x n` quads (`2*n*n` small triangles) at `y = topY`. */
function fineGridPlate(x0: number, x1: number, z0: number, z1: number, bottomY: number, topY: number, n: number): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  const dx = (x1 - x0) / n;
  const dz = (z1 - z0) / n;
  for (let iz = 0; iz <= n; iz += 1) {
    for (let ix = 0; ix <= n; ix += 1) {
      vertices.push([x0 + ix * dx, topY, z0 + iz * dz]);
    }
  }
  const stride = n + 1;
  for (let iz = 0; iz < n; iz += 1) {
    for (let ix = 0; ix < n; ix += 1) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      faces.push([a, c, b], [b, c, d]);
    }
  }
  const base = vertices.length;
  vertices.push([x0, bottomY, z0], [x1, bottomY, z0], [x1, bottomY, z1], [x0, bottomY, z1]);
  faces.push([base, base + 1, base + 2], [base, base + 2, base + 3]);
  return { name: "fine-plate", vertices, faces };
}

/** The area a sketch of straight lines encloses: outer rings count, rings inside them take away. */
function sketchArea(profile: SketchProfile) {
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  const rings = new Map<string, Array<{ x: number; z: number }>>();
  for (const segment of profile.segments) {
    const ring = segment.startId.replace(/-\d+$/, "");
    const start = byId.get(segment.startId)!;
    rings.set(ring, [...(rings.get(ring) ?? []), start]);
  }
  const areas = [...rings.values()].map((ring) => Math.abs(ring.reduce((sum, point, index) => {
    const next = ring[(index + 1) % ring.length];
    return sum + point.x * next.z - next.x * point.z;
  }, 0)) / 2);
  const largest = Math.max(...areas);
  return areas.reduce((sum, area) => sum + (area === largest ? area : -area), 0);
}

describe("punch", () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  // A plate 40 x 40 x 3 lying flat, and an L of two overlapping bars standing 20 mm above it.
  const plate = boxes([[-20, 0, -20], [20, 3, 20]]);
  const ell = boxes([[-10, 20, -10], [10, 22, -6]], [[-10, 20, -10], [-6, 22, 10]]);

  it("goes along the axis the punch stands apart from the target", () => {
    expect(punchAxisBetween(ell, plate)).toBe("y");
    expect(punchAxisBetween(boxes([[30, 0, -5], [34, 3, 5]]), plate)).toBe("x");
    expect(punchAxisBetween(plate, plate)).toBe("y");
  });

  it("keeps a concave outline and joins overlapping shells", () => {
    const outline = meshSilhouette(runtime, ell, "y");
    expect(outline.area()).toBeCloseTo(20 * 4 + 16 * 4, 3);
    outline.delete();
    const plan = punchPlan(runtime, ell, plate, "y", 0);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.outlines).toBe(1);
    expect(sketchArea(plan.profile)).toBeCloseTo(144, 2);
    // From just below the plate to just above it, wherever the punch stands.
    expect(plan.workplane.origin.y).toBeCloseTo(-1, 6);
    expect(plan.workplane.normal.y).toBeCloseTo(1, 6);
    expect(plan.height).toBeCloseTo(5, 6);
  });

  it("keeps the hole of a ring", () => {
    const ring = boxes([[-10, 10, -10], [10, 12, -6]], [[-10, 10, 6], [10, 12, 10]], [[-10, 10, -10], [-6, 12, 10]], [[6, 10, -10], [10, 12, 10]]);
    const plan = punchPlan(runtime, ring, plate, "y", 0);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.outlines).toBe(2);
    expect(sketchArea(plan.profile)).toBeCloseTo(400 - 144, 2);
  });

  it("grows the outline by the clearance", () => {
    const square = boxes([[-5, 10, -5], [5, 12, 5]]);
    const plan = punchPlan(runtime, square, plate, "y", 0.5);
    if (!plan.ok) throw new Error(plan.problem);
    const xs = plan.profile.points.map((point) => point.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(11, 2);
  });

  it("punches with an open surface, whichever way its triangles face", () => {
    const closed = boxes([[-5, 10, -5], [5, 12, 5]]);
    expect(meshIsClosed(closed)).toBe(true);
    expect(meshIsClosed(ell)).toBe(true);
    // Only the bottom of the box, facing down and away from above: a sheet with gaps all round.
    const sheet: MeshData = { name: "sheet", vertices: closed.vertices, faces: closed.faces.slice(4, 6) };
    expect(meshIsClosed(sheet)).toBe(false);
    const outline = meshSilhouette(runtime, sheet, "y");
    expect(outline.area()).toBeCloseTo(100, 3);
    outline.delete();
    const edgeOn = meshSilhouette(runtime, sheet, "x");
    expect(edgeOn.isEmpty()).toBe(true);
    edgeOn.delete();
    expect(punchPlan(runtime, sheet, plate, "x", 0)).toEqual({ ok: false, problem: "empty" });
  });

  it("says when the outline misses the target", () => {
    const aside = boxes([[30, 10, 30], [34, 12, 34]]);
    expect(punchPlan(runtime, aside, plate, "y", 0)).toEqual({ ok: false, problem: "miss" });
  });

  it("punches sideways through a standing plate", () => {
    const wall = boxes([[-2, 0, -20], [2, 30, 20]]);
    const peg = boxes([[20, 10, -3], [30, 16, 3]]);
    expect(punchAxisBetween(peg, wall)).toBe("x");
    const plan = punchPlan(runtime, peg, wall, "x", 0);
    if (!plan.ok) throw new Error(plan.problem);
    expect(sketchArea(plan.profile)).toBeCloseTo(36, 2);
    expect(plan.workplane.origin.x).toBeCloseTo(-3, 6);
    expect(plan.height).toBeCloseTo(6, 6);
  });

  it("stays unchanged when depth is omitted or null", () => {
    const withoutDepth = punchPlan(runtime, ell, plate, "y", 0);
    const withUndefined = punchPlan(runtime, ell, plate, "y", 0, undefined);
    const withNull = punchPlan(runtime, ell, plate, "y", 0, null);
    if (!withoutDepth.ok || !withUndefined.ok || !withNull.ok) throw new Error("expected ok");
    expect(withoutDepth.workplane).toEqual(withUndefined.workplane);
    expect(withoutDepth.workplane).toEqual(withNull.workplane);
    expect(withoutDepth.height).toBe(5);
    expect(withUndefined.height).toBe(5);
    expect(withNull.height).toBe(5);
    expect(withoutDepth.profile).toEqual(withUndefined.profile);
    expect(withoutDepth.profile).toEqual(withNull.profile);
    expect(withoutDepth.through).toBe(true);
    expect(withNull.through).toBe(true);
    expect(punchPlan(runtime, ell, plate, "y", 0, 0)).toEqual({ ok: false, problem: "empty" });
    expect(punchPlan(runtime, ell, plate, "y", 0, -2)).toEqual({ ok: false, problem: "empty" });
    expect(punchPlan(runtime, ell, plate, "y", 0, Number.NaN)).toEqual({ ok: false, problem: "empty" });
  });

  it("cuts a pocket to exact floor from above, below, and along x and y (scene z) from both sides", () => {
    const thickPlate = boxes([[-20, 0, -20], [20, 10, 20]]);
    const above = boxes([[-5, 20, -5], [5, 22, 5]]);
    const below = boxes([[-5, -20, -5], [5, -18, 5]]);

    const fromTop = punchPlan(runtime, above, thickPlate, "y", 0, 4);
    if (!fromTop.ok) throw new Error(fromTop.problem);
    expect(fromTop.through).toBe(false);
    expect(fromTop.side).toBe("max");
    expect(punchSideName("y", fromTop.side)).toBe("top");
    expect(fromTop.workplane.origin.y).toBeCloseTo(6, 6);
    expect(fromTop.workplane.origin.y + fromTop.height).toBeCloseTo(11, 6);

    const fromBottom = punchPlan(runtime, below, thickPlate, "y", 0, 4);
    if (!fromBottom.ok) throw new Error(fromBottom.problem);
    expect(fromBottom.through).toBe(false);
    expect(fromBottom.side).toBe("min");
    expect(punchSideName("y", fromBottom.side)).toBe("bottom");
    expect(fromBottom.workplane.origin.y).toBeCloseTo(-1, 6);
    expect(fromBottom.workplane.origin.y + fromBottom.height).toBeCloseTo(4, 6);

    const wallX = boxes([[-5, 0, -20], [5, 20, 20]]);
    const rightPunch = boxes([[20, 5, -5], [22, 15, 5]]);
    const leftPunch = boxes([[-22, 5, -5], [-20, 15, 5]]);

    const fromRight = punchPlan(runtime, rightPunch, wallX, "x", 0, 3);
    if (!fromRight.ok) throw new Error(fromRight.problem);
    expect(fromRight.through).toBe(false);
    expect(fromRight.side).toBe("max");
    expect(punchSideName("x", fromRight.side)).toBe("right");
    expect(fromRight.workplane.origin.x).toBeCloseTo(2, 6);
    expect(fromRight.workplane.origin.x + fromRight.height).toBeCloseTo(6, 6);

    const fromLeft = punchPlan(runtime, leftPunch, wallX, "x", 0, 3);
    if (!fromLeft.ok) throw new Error(fromLeft.problem);
    expect(fromLeft.through).toBe(false);
    expect(fromLeft.side).toBe("min");
    expect(punchSideName("x", fromLeft.side)).toBe("left");
    expect(fromLeft.workplane.origin.x).toBeCloseTo(-6, 6);
    expect(fromLeft.workplane.origin.x + fromLeft.height).toBeCloseTo(-2, 6);

    // Slicer Y runs opposite to scene z: +z is front, -z is back.
    const wallZ = boxes([[-20, 0, -5], [20, 20, 5]]);
    const frontPunch = boxes([[-5, 5, 20], [5, 15, 22]]);
    const backPunch = boxes([[-5, 5, -22], [5, 15, -20]]);

    const fromFront = punchPlan(runtime, frontPunch, wallZ, "z", 0, 3);
    if (!fromFront.ok) throw new Error(fromFront.problem);
    expect(fromFront.through).toBe(false);
    expect(fromFront.side).toBe("max");
    expect(punchSideName("z", fromFront.side)).toBe("front");
    expect(fromFront.workplane.origin.z).toBeCloseTo(2, 6);
    expect(fromFront.workplane.origin.z + fromFront.height).toBeCloseTo(6, 6);

    const fromBack = punchPlan(runtime, backPunch, wallZ, "z", 0, 3);
    if (!fromBack.ok) throw new Error(fromBack.problem);
    expect(fromBack.through).toBe(false);
    expect(fromBack.side).toBe("min");
    expect(punchSideName("z", fromBack.side)).toBe("back");
    expect(fromBack.workplane.origin.z).toBeCloseTo(-6, 6);
    expect(fromBack.workplane.origin.z + fromBack.height).toBeCloseTo(-2, 6);
  });

  it("measures depth from the surface under the outline on a stepped block", () => {
    const stepped = boxes([[-20, 0, -20], [0, 10, 20]], [[0, 0, -20], [20, 30, 20]]);
    const overLowStep = boxes([[-15, 40, -5], [-5, 42, 5]]);
    const plan = punchPlan(runtime, overLowStep, stepped, "y", 0, 4);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.through).toBe(false);
    // Floor at 10 - 4 = 6 (not 30 - 4 = 26), top past the whole body (30 + 1 = 31).
    expect(plan.workplane.origin.y).toBeCloseTo(6, 6);
    expect(plan.workplane.origin.y + plan.height).toBeCloseTo(31, 6);

    // Depth equal to the low step's thickness goes straight through with margins on both sides.
    const throughLow = punchPlan(runtime, overLowStep, stepped, "y", 0, 10);
    if (!throughLow.ok) throw new Error(throughLow.problem);
    expect(throughLow.through).toBe(true);
    expect(throughLow.workplane.origin.y).toBeCloseTo(-1, 6);
    expect(throughLow.workplane.origin.y + throughLow.height).toBeCloseTo(31, 6);
  });

  it("measures from the highest point under the outline on a curved top", () => {
    const sphereGeom = new THREE.SphereGeometry(10, 64, 32);
    const pos = sphereGeom.getAttribute("position");
    const vertices: Vec3[] = [];
    for (let i = 0; i < pos.count; i += 1) vertices.push([pos.getX(i), pos.getY(i) + 10, pos.getZ(i)]);
    const index = sphereGeom.getIndex()!;
    const faces: [number, number, number][] = [];
    for (let i = 0; i < index.count; i += 3) faces.push([index.getX(i), index.getX(i + 1), index.getX(i + 2)]);
    const dome: MeshData = { name: "dome", vertices, faces };

    // Off-center punch x in [5, 9], z in [-2, 2]: highest point under outline is near (5, 10 + sqrt(75), 0) = 18.660.
    const offCenter = boxes([[5, 30, -2], [9, 32, 2]]);
    const plan = punchPlan(runtime, offCenter, dome, "y", 0, 4);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.through).toBe(false);
    expect(plan.workplane.origin.y).toBeCloseTo(10 + Math.sqrt(75) - 4, 1);
    expect(plan.workplane.origin.y).toBeLessThan(15);

    // Centered over the apex: highest point is 20, floor is 16.
    const overApex = boxes([[-2, 30, -2], [2, 32, 2]]);
    const apexPlan = punchPlan(runtime, overApex, dome, "y", 0, 4);
    if (!apexPlan.ok) throw new Error(apexPlan.problem);
    expect(apexPlan.workplane.origin.y).toBeCloseTo(16, 2);
  });

  it("measures before clearance beside a taller step, and falls back to grown outline if raw misses", () => {
    const stepped = boxes([[-20, 0, -20], [0, 10, 20]], [[0, 0, -20], [20, 30, 20]]);
    // Stands 0.2 mm away from the high step; clearance 1 mm overlaps the high step, but depth starts on the low step.
    const besideHigh = boxes([[-10, 40, -5], [-0.2, 42, 5]]);
    const plan = punchPlan(runtime, besideHigh, stepped, "y", 1, 4);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.through).toBe(false);
    expect(plan.workplane.origin.y).toBeCloseTo(6, 6);
    // Clearance grows sideways only (width 9.8 + 2 = 11.8), never depth.
    const xs = plan.profile.points.map((point) => point.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(11.8, 2);

    // Flush against x = 0 also does not pick up the taller step.
    const flushBeside = boxes([[-10, 40, -5], [0, 42, 5]]);
    const flushPlan = punchPlan(runtime, flushBeside, stepped, "y", 0.5, 4);
    if (!flushPlan.ok) throw new Error(flushPlan.problem);
    expect(flushPlan.workplane.origin.y).toBeCloseTo(6, 6);

    // Flush with 1e-5 mm rounding overhang over the taller step (a 1e-4 mm² sliver over 10 mm) still measures the low step.
    const flushNoisy = boxes([[-10, 40, -5], [1e-5, 42, 5]]);
    const flushNoisyPlan = punchPlan(runtime, flushNoisy, stepped, "y", 0, 4);
    if (!flushNoisyPlan.ok) throw new Error(flushNoisyPlan.problem);
    expect(flushNoisyPlan.through).toBe(false);
    expect(flushNoisyPlan.workplane.origin.y).toBeCloseTo(6, 6);

    // Punch and stepped block turned together by 30° so the punch's edge sits flush along the rotated step face.
    const stepped30 = rotateMeshY(stepped, 30);
    const flush30 = rotateMeshY(flushBeside, 30);
    const flush30Plan = punchPlan(runtime, flush30, stepped30, "y", 0, 4);
    if (!flush30Plan.ok) throw new Error(flush30Plan.problem);
    expect(flush30Plan.through).toBe(false);
    expect(flush30Plan.workplane.origin.y).toBeCloseTo(6, 6);

    // Raw outline misses the target completely, grown outline hits the high step: falls back to grown outline.
    const barelyOutside = boxes([[20.2, 40, -5], [24, 42, 5]]);
    const fallbackPlan = punchPlan(runtime, barelyOutside, stepped, "y", 1, 4);
    if (!fallbackPlan.ok) throw new Error(fallbackPlan.problem);
    expect(fallbackPlan.through).toBe(false);
    expect(fallbackPlan.workplane.origin.y).toBeCloseTo(26, 6);
  });

  it("finds the exact surface on a fine mesh and falls back when a tiny outline vanishes on inset", () => {
    // 100 x 100 grid over 2 x 2 mm -> 20,000 triangles of 0.02 mm edge length (area 2e-4 mm² each).
    const fineTarget = fineGridPlate(-1, 1, -1, 1, 0, 10, 100);
    const smallStamp = boxes([[-0.5, 20, -0.5], [0.5, 22, 0.5]]);
    const finePlan = punchPlan(runtime, smallStamp, fineTarget, "y", 0, 4);
    if (!finePlan.ok) throw new Error(finePlan.problem);
    expect(finePlan.through).toBe(false);
    expect(finePlan.workplane.origin.y).toBeCloseTo(6, 6);

    // A sliver punch 0.001 mm wide vanishes when inset by 0.001 mm; fallback to raw outline still finds the flat face.
    const thickPlate = boxes([[-20, 0, -20], [20, 10, 20]]);
    const hairlineStamp = boxes([[-0.0005, 20, -5], [0.0005, 22, 5]]);
    const hairlinePlan = punchPlan(runtime, hairlineStamp, thickPlate, "y", 0.2, 4);
    if (!hairlinePlan.ok) throw new Error(hairlinePlan.problem);
    expect(hairlinePlan.through).toBe(false);
    expect(hairlinePlan.workplane.origin.y).toBeCloseTo(6, 6);
  });

  it("skips a tall finely meshed column sitting inside a concave L-outline's bounding box", () => {
    const basePlate = boxes([[-20, 0, -20], [20, 10, 20]]);
    const ellPunch = boxes([[-10, 40, -10], [10, 42, -6]], [[-10, 40, -10], [-6, 42, 10]]);
    // 160 x 160 sphere (~50,880 triangles) sitting in the empty corner of the L, taller than the plate (y up to 30).
    const colGeom = new THREE.SphereGeometry(6, 160, 160);
    const colPos = colGeom.getAttribute("position");
    const colVertices: Vec3[] = [];
    for (let i = 0; i < colPos.count; i += 1) colVertices.push([colPos.getX(i) + 2, colPos.getY(i) * 1.6 + 20, colPos.getZ(i) + 2]);
    const colIndex = colGeom.getIndex()!;
    const colFaces: [number, number, number][] = [];
    for (let i = 0; i < colIndex.count; i += 3) colFaces.push([colIndex.getX(i), colIndex.getX(i + 1), colIndex.getX(i + 2)]);
    const tallColumn: MeshData = { name: "tall-column", vertices: colVertices, faces: colFaces };
    expect(tallColumn.faces.length).toBeGreaterThan(50_000);

    const target = combineMeshes(basePlate, tallColumn);
    const started = performance.now();
    const plan = punchPlan(runtime, ellPunch, target, "y", 0, 4);
    const elapsedMs = performance.now() - started;
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.through).toBe(false);
    expect(plan.workplane.origin.y).toBeCloseTo(6, 6);
    expect(elapsedMs).toBeLessThan(3_000);
  });

  it("treats depth >= thickness (within 1e-3 mm) as straight through", () => {
    const thickPlate = boxes([[-20, 0, -20], [20, 10, 20]]);
    const stamp = boxes([[-5, 20, -5], [5, 22, 5]]);

    for (const depth of [10, 15, 9.9995]) {
      const plan = punchPlan(runtime, stamp, thickPlate, "y", 0, depth);
      if (!plan.ok) throw new Error(plan.problem);
      expect(plan.through).toBe(true);
      expect(plan.workplane.origin.y).toBeCloseTo(-1, 6);
      expect(plan.height).toBeCloseTo(12, 6);
    }

    const almost = punchPlan(runtime, stamp, thickPlate, "y", 0, 9.99);
    if (!almost.ok) throw new Error(almost.problem);
    expect(almost.through).toBe(false);
    expect(almost.workplane.origin.y).toBeCloseTo(0.01, 6);
    expect(almost.workplane.origin.y + almost.height).toBeCloseTo(11, 6);
  });

  it("treats equal middles along the axis as the max side", () => {
    const target = boxes([[-20, 0, -20], [20, 10, 20]]);
    const sameMiddle = boxes([[-5, 2, -5], [5, 8, 5]]);
    expect(punchEntrySide(sameMiddle, target, "y")).toBe("max");
    expect(punchEntrySide(sameMiddle, target, "x")).toBe("max");
    expect(punchEntrySide(sameMiddle, target, "z")).toBe("max");
    const plan = punchPlan(runtime, sameMiddle, target, "y", 0, 4);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.side).toBe("max");
    expect(plan.workplane.origin.y).toBeCloseTo(6, 6);
    expect(defaultPunchDepth(10)).toBe(2);
    expect(defaultPunchDepth(3)).toBe(1.5);
    expect(defaultPunchDepth(0.04)).toBe(0.05);
  });

  it("works on an open target mesh", () => {
    const closedBox = boxes([[-20, 0, -20], [20, 10, 20]]);
    // Remove one side face (two triangles) so the target is open.
    const openBox: MeshData = { name: "open-box", vertices: closedBox.vertices, faces: closedBox.faces.slice(0, -2) };
    expect(meshIsClosed(openBox)).toBe(false);
    const stamp = boxes([[-5, 20, -5], [5, 22, 5]]);
    const plan = punchPlan(runtime, stamp, openBox, "y", 0, 4);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.through).toBe(false);
    expect(plan.workplane.origin.y).toBeCloseTo(6, 6);
    expect(plan.workplane.origin.y + plan.height).toBeCloseTo(11, 6);
  });

  it("stays quick on a target of about 100,000 triangles", () => {
    // 224 x 224 sphere has ~100,000 triangles (224 * 223 * 2 = 99,904 triangles).
    const geom = new THREE.SphereGeometry(20, 224, 224);
    const pos = geom.getAttribute("position");
    const vertices: Vec3[] = [];
    for (let i = 0; i < pos.count; i += 1) vertices.push([pos.getX(i), pos.getY(i) + 20, pos.getZ(i)]);
    const index = geom.getIndex()!;
    const faces: [number, number, number][] = [];
    for (let i = 0; i < index.count; i += 3) faces.push([index.getX(i), index.getX(i + 1), index.getX(i + 2)]);
    const bigTarget: MeshData = { name: "big-sphere", vertices, faces };
    expect(bigTarget.faces.length).toBeGreaterThan(95_000);

    const stamp = boxes([[-5, 50, -5], [5, 52, 5]]);
    const started = performance.now();
    const plan = punchPlan(runtime, stamp, bigTarget, "y", 0, 4);
    const elapsedMs = performance.now() - started;
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.through).toBe(false);
    expect(plan.workplane.origin.y).toBeCloseTo(36, 2);
    expect(elapsedMs).toBeLessThan(10_000);
  });

  it("cuts a 40 x 40 x 10 plate with a 10 x 10 punch at depth 4 to 15600 mm³", () => {
    const thickPlate = boxes([[-20, 0, -20], [20, 10, 20]]);
    const stamp = boxes([[-5, 20, -5], [5, 22, 5]]);
    const plan = punchPlan(runtime, stamp, thickPlate, "y", 0, 4);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.through).toBe(false);
    expect(plan.workplane.origin.y).toBeCloseTo(6, 6);

    // Extrude the planned profile at plan.workplane.origin.y to height plan.height and subtract from the 40x40x10 plate.
    const byId = new Map(plan.profile.points.map((point) => [point.id, point]));
    const ring: [number, number][] = plan.profile.segments.map((segment) => {
      const pt = byId.get(segment.startId)!;
      return [pt.x, pt.z];
    });
    const section = new runtime.CrossSection([ring], "NonZero");
    const hole = runtime.Manifold.extrude(section, plan.height).translate([0, 0, plan.workplane.origin.y]);
    const targetSolid = runtime.Manifold.cube([40, 40, 10], true).translate([0, 0, 5]);
    const cut = targetSolid.subtract(hole);
    try {
      expect(cut.volume()).toBeCloseTo(15600, 2);
    } finally {
      cut.delete();
      targetSolid.delete();
      hole.delete();
      section.delete();
    }
  });
});
