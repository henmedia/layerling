import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildGroupedShapeFromSelection,
  disposeManifold,
  exportBodiesWithLooseHoles,
  paddedCutterShape,
  shapeToManifoldSolid,
  widenedCutterMesh,
} from "@/lib/editorBooleans";
import {
  clearUnplacedMeshCache,
  CUTTER_LATERAL_PADDING,
  meshForShape,
  type MeshData,
} from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeFlare } from "@/lib/shapeFlare";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import { shapeHasTaper } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp28-01 (GP27-03 held back, approved by Stefan):
 * 1. `ring`, `counterbore` and `doubleCountersink` left flush-copy skins under box-scaling
 *    (`ring` 0.3768 mm^3 / 800 tris, `counterbore` 0.0230 mm^3 / 480 tris, `doubleCountersink`
 *    680 zero-volume skin tris at default 90 deg and 0.0212 mm^3 / 1184 tris at 120 deg).
 *    Adding the three kinds to `WALL_WIDENED_PARAMETRIC_KINDS` eliminates every skin with 0
 *    `dot <= 0` normal-guard slots.
 * 2. Flared non-box kinds (`cylinder`, `ellipse`, `polygon`, `roundedBox`, `slot`) and tapered
 *    non-box kinds with explicit widths (`cylinder`, `roundedBox`, `slot`, `ellipse`, `polygon`,
 *    etc.) left flush-copy skins because `widensEvenlyWhenScaled` gated `shapeHasTaper`/`shapeFlare`
 *    on `shape.kind === "box"`. Dropping `shape.kind === "box" &&` fixes all of them to 0 mm^3 / 0 tris
 *    while leaving untapered cones (including inverted/tip-down), pyramids, `padsByMeshExtent` kinds,
 *    untapered/unflared parametric kinds, imports, groups and text bit-identical to main.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let M: ManifoldToplevel;

beforeAll(async () => {
  M = await manifoldModule();
  M.setup();
  rememberManifoldRuntime(M);
  kernel.runtime = Promise.resolve(M);
});

function makeDefault(kind: ShapeKind, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === kind);
  if (asset) {
    const built = makeShapeFromAsset(asset, 0, 0);
    return { ...built, id: `gp28-${kind}`, x: 0, z: 0, elevation: 0, ...extra };
  }
  return sceneShape({
    id: `gp28-${kind}`,
    name: kind,
    kind,
    color: "#888888",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 10,
    ...extra,
  });
}

function manifoldToMeshData(solid: ReturnType<ManifoldToplevel["Manifold"]["cube"]>, name: string): MeshData {
  const mesh = solid.getMesh();
  try {
    const vertices: [number, number, number][] = [];
    for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) {
      vertices.push([mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]]);
    }
    const faces: [number, number, number][] = [];
    for (let i = 0; i + 2 < mesh.triVerts.length; i += 3) {
      faces.push([mesh.triVerts[i], mesh.triVerts[i + 1], mesh.triVerts[i + 2]]);
    }
    return { name, vertices, faces };
  } finally {
    disposeManifold(mesh);
  }
}

/** Counts vertex slots whose angle-weighted mean normal has dot <= 0 against any incident face normal, and checks final widened displacement dot > 0. */
function checkWidenedNormals(data: MeshData): { dotLeZeroSlotsBeforeGuard: number; minFinalDot: number; zeroMovedSlots: number } {
  const { vertices: verts, faces } = data;
  const slotCount = verts.length;
  const normals = new Float64Array(slotCount * 3);
  const faceNormals = new Float64Array(faces.length * 3);
  for (let f = 0; f < faces.length; f += 1) {
    const [i0, i1, i2] = faces[f];
    const a = verts[i0], b = verts[i1], c = verts[i2];
    const ab0 = b[0] - a[0], ab1 = b[1] - a[1], ab2 = b[2] - a[2];
    const ac0 = c[0] - a[0], ac1 = c[1] - a[1], ac2 = c[2] - a[2];
    const cx = ab1 * ac2 - ab2 * ac1, cy = ab2 * ac0 - ab0 * ac2, cz = ab0 * ac1 - ab1 * ac0;
    const len = Math.hypot(cx, cy, cz);
    if (len < 1e-18) continue;
    const ux = cx / len, uy = cy / len, uz = cz / len;
    faceNormals[f * 3] = ux; faceNormals[f * 3 + 1] = uy; faceNormals[f * 3 + 2] = uz;
    const bc0 = c[0] - b[0], bc1 = c[1] - b[1], bc2 = c[2] - b[2];
    const lab = Math.hypot(ab0, ab1, ab2), lac = Math.hypot(ac0, ac1, ac2), lbc = Math.hypot(bc0, bc1, bc2);
    if (lab >= 1e-12 && lac >= 1e-12) {
      const ang = Math.acos(Math.max(-1, Math.min(1, (ab0 * ac0 + ab1 * ac1 + ab2 * ac2) / (lab * lac))));
      normals[i0 * 3] += ux * ang; normals[i0 * 3 + 1] += uy * ang; normals[i0 * 3 + 2] += uz * ang;
    }
    if (lbc >= 1e-12 && lab >= 1e-12) {
      const ang = Math.acos(Math.max(-1, Math.min(1, (bc0 * (a[0] - b[0]) + bc1 * (a[1] - b[1]) + bc2 * (a[2] - b[2])) / (lbc * lab))));
      normals[i1 * 3] += ux * ang; normals[i1 * 3 + 1] += uy * ang; normals[i1 * 3 + 2] += uz * ang;
    }
    if (lac >= 1e-12 && lbc >= 1e-12) {
      const ang = Math.acos(Math.max(-1, Math.min(1, ((a[0] - c[0]) * (b[0] - c[0]) + (a[1] - c[1]) * (b[1] - c[1]) + (a[2] - c[2]) * (b[2] - c[2])) / (lac * lbc))));
      normals[i2 * 3] += ux * ang; normals[i2 * 3 + 1] += uy * ang; normals[i2 * 3 + 2] += uz * ang;
    }
  }
  for (let s = 0; s < slotCount; s += 1) {
    const o = s * 3;
    const l = Math.hypot(normals[o], normals[o + 1], normals[o + 2]);
    if (l < 1e-9) { normals[o] = 0; normals[o + 1] = 0; normals[o + 2] = 0; }
    else { normals[o] /= l; normals[o + 1] /= l; normals[o + 2] /= l; }
  }
  const bad = new Uint8Array(slotCount);
  for (let f = 0; f < faces.length; f += 1) {
    const ux = faceNormals[f * 3], uy = faceNormals[f * 3 + 1], uz = faceNormals[f * 3 + 2];
    if (ux === 0 && uy === 0 && uz === 0) continue;
    for (const s of faces[f]) {
      const o = s * 3;
      const dx = normals[o], dy = normals[o + 1], dz = normals[o + 2];
      if ((dx !== 0 || dy !== 0 || dz !== 0) && dx * ux + dy * uy + dz * uz <= 0) bad[s] = 1;
    }
  }
  let dotLeZeroSlotsBeforeGuard = 0;
  for (let s = 0; s < slotCount; s += 1) if (bad[s]) dotLeZeroSlotsBeforeGuard += 1;

  const wide = widenedCutterMesh(data, CUTTER_LATERAL_PADDING, false);
  let zeroMovedSlots = 0;
  for (let s = 0; s < slotCount; s += 1) {
    if (wide.vertices[s][0] === verts[s][0] && wide.vertices[s][1] === verts[s][1] && wide.vertices[s][2] === verts[s][2]) {
      zeroMovedSlots += 1;
    }
  }
  let minFinalDot = Infinity;
  for (let f = 0; f < faces.length; f += 1) {
    const ux = faceNormals[f * 3], uy = faceNormals[f * 3 + 1], uz = faceNormals[f * 3 + 2];
    if (ux === 0 && uy === 0 && uz === 0) continue;
    for (const s of faces[f]) {
      const dx = (wide.vertices[s][0] - verts[s][0]) / CUTTER_LATERAL_PADDING;
      const dy = (wide.vertices[s][1] - verts[s][1]) / CUTTER_LATERAL_PADDING;
      const dz = (wide.vertices[s][2] - verts[s][2]) / CUTTER_LATERAL_PADDING;
      const dot = dx * ux + dy * uy + dz * uz;
      if (dot < minFinalDot) minFinalDot = dot;
    }
  }
  return { dotLeZeroSlotsBeforeGuard, minFinalDot, zeroMovedSlots };
}

async function expectFlushCopyCleanAndBounded(
  label: string,
  shape: WorkplaneShape,
  options: { requireZeroGuardSlots?: boolean; skipLoose?: boolean } = {},
) {
  clearUnplacedMeshCache();
  const hole: WorkplaneShape = { ...shape, id: `${shape.id}-hole`, hole: true };
  const padded = paddedCutterShape(hole);
  const created: ReturnType<ManifoldToplevel["Manifold"]["cube"]>[] = [];
  try {
    const sOrig = shapeToManifoldSolid(M, shape, created);
    const sPad = shapeToManifoldSolid(M, padded, created);
    expect(sOrig?.status(), `${label} orig status`).toBe("NoError");
    expect(sPad?.status(), `${label} pad status`).toBe("NoError");
    const diff = sOrig!.subtract(sPad!);
    created.push(diff);
    expect(diff.volume(), `${label} orig-pad volume`).toBeLessThan(1e-6);
    expect(diff.numTri(), `${label} orig-pad triangles`).toBe(0);

    const bbO = sOrig!.boundingBox();
    const bbP = sPad!.boundingBox();
    const maxSpanDelta = CUTTER_LATERAL_PADDING * 2 + 2e-5;
    for (let axis = 0; axis < 3; axis += 1) {
      const origSpan = bbO.max[axis] - bbO.min[axis];
      const padSpan = bbP.max[axis] - bbP.min[axis];
      expect(padSpan - origSpan, `${label} axis ${axis} span delta`).toBeLessThanOrEqual(maxSpanDelta);
      expect(padSpan - origSpan, `${label} axis ${axis} non-shrinking`).toBeGreaterThanOrEqual(-1e-5);
      expect(bbO.min[axis] - bbP.min[axis], `${label} axis ${axis} min expansion`).toBeLessThanOrEqual(CUTTER_LATERAL_PADDING + 1e-5);
      expect(bbP.max[axis] - bbO.max[axis], `${label} axis ${axis} max expansion`).toBeLessThanOrEqual(CUTTER_LATERAL_PADDING + 1e-5);
    }

    const normalStats = checkWidenedNormals(manifoldToMeshData(sOrig!, label));
    if (options.requireZeroGuardSlots !== false) {
      expect(normalStats.dotLeZeroSlotsBeforeGuard, `${label} dot<=0 slots before guard`).toBe(0);
    }
    expect(normalStats.zeroMovedSlots, `${label} zero-moved slots`).toBe(0);
    expect(normalStats.minFinalDot, `${label} outward normal dot`).toBeGreaterThan(0);
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }

  if (!options.skipLoose) {
    const loose = await exportBodiesWithLooseHoles([shape, hole]);
    expect(loose.holeCutsFailed, `${label} loose holeCutsFailed`).toBe(0);
    expect(loose.meshes, `${label} loose flush copy leftovers`).toHaveLength(0);
  }
}

describe("Audit gp28-01: ring, counterbore, doubleCountersink, and flared/tapered non-box cutters leave no flush-copy skin", () => {
  it("clears flush copies cleanly for ring variants with zero dot<=0 slots", async () => {
    const rings: Array<[string, WorkplaneShape]> = [
      ["ring-default", makeDefault("ring")],
      ["ring-thin", makeDefault("ring", { bevel: 0.5 })],
      ["ring-thick", makeDefault("ring", { bevel: 8 })],
      ["ring-oval", makeDefault("ring", { width: 30, depth: 18, bevel: 3 })],
      ["ring-profile-square", makeDefault("ring", { tubeProfile: "square", tubeInnerProfile: "square" })],
      ["ring-sides3", makeDefault("ring", { sides: 3, bevel: 2 })],
      ["ring-mirrored", makeDefault("ring", { mirrorX: true, rotation: 30, rotationX: 15 })],
    ];
    for (const [label, shape] of rings) {
      await expectFlushCopyCleanAndBounded(label, shape, { requireZeroGuardSlots: true });
    }
  });

  it("clears flush copies cleanly for counterbore variants with zero dot<=0 slots", async () => {
    const counterbores: Array<[string, WorkplaneShape, { skipLoose?: boolean }?]> = [
      ["counterbore-default", makeDefault("counterbore")],
      ["counterbore-chamfer", makeDefault("counterbore", { screwHoleChamfer: 1 })],
      ["counterbore-bridge", makeDefault("counterbore", { screwHoleBridge: 0.2 })],
      ["counterbore-slot", makeDefault("counterbore", { screwHoleSlot: true, width: 14, depth: 6.4 })],
      ["counterbore-drill118", makeDefault("counterbore", { hole: true, drillPointAngle: 118 }), { skipLoose: true }],
      ["counterbore-oval", makeDefault("counterbore", { width: 10, depth: 6.4 })],
    ];
    for (const [label, shape, opts] of counterbores) {
      await expectFlushCopyCleanAndBounded(label, shape, { requireZeroGuardSlots: true, ...opts });
    }
  });

  it("clears flush copies cleanly for doubleCountersink variants with zero dot<=0 slots", async () => {
    const doubleCountersinks: Array<[string, WorkplaneShape]> = [
      ["doubleCountersink-default", makeDefault("doubleCountersink")],
      ["doubleCountersink-recess", makeDefault("doubleCountersink", { screwHoleRecess: 1 })],
      ["doubleCountersink-slot", makeDefault("doubleCountersink", { screwHoleSlot: true, width: 14, depth: 6.6 })],
      ["doubleCountersink-short", makeDefault("doubleCountersink", { height: 2 })],
      ["doubleCountersink-60deg", makeDefault("doubleCountersink", { screwHoleAngle: 60 })],
      ["doubleCountersink-120deg", makeDefault("doubleCountersink", { screwHoleAngle: 120 })],
      ["doubleCountersink-150deg", makeDefault("doubleCountersink", { screwHoleAngle: 150 })],
      ["doubleCountersink-oval", makeDefault("doubleCountersink", { width: 10, depth: 6.6 })],
    ];
    for (const [label, shape] of doubleCountersinks) {
      await expectFlushCopyCleanAndBounded(label, shape, { requireZeroGuardSlots: true });
    }
  });

  it("clears flush copies cleanly for flared non-box kinds (cylinder, ellipse, polygon, roundedBox, slot)", async () => {
    const flared: Array<[string, WorkplaneShape]> = [
      ["cylinder-flareBottom", makeDefault("cylinder", { flareBottom: 2 })],
      ["cylinder-flareTop", makeDefault("cylinder", { flareTop: 2 })],
      ["cylinder-flareBoth", makeDefault("cylinder", { flareBottom: 2, flareTop: 2 })],
      ["cylinder-flareChamfer", makeDefault("cylinder", { flareBottom: 2, flareTop: 2, flareChamfer: true })],
      ["cylinder-flareMirrored", makeDefault("cylinder", { flareBottom: 2, flareTop: 2, mirrorY: true, rotationZ: 20 })],
      ["ellipse-flareBottom", makeDefault("ellipse", { flareBottom: 2 })],
      ["ellipse-flareBoth", makeDefault("ellipse", { flareBottom: 2, flareTop: 2 })],
      ["polygon-flareBottom", makeDefault("polygon", { flareBottom: 2 })],
      ["polygon-flareBothChamfer", makeDefault("polygon", { flareBottom: 2, flareTop: 2, flareChamfer: true })],
      ["polygon-3-flareBottom", makeDefault("polygon", { sides: 3, flareBottom: 2 })],
      ["roundedBox-flareBottom", makeDefault("roundedBox", { topBottomFillet: 0, flareBottom: 2 })],
      ["roundedBox-flareBoth", makeDefault("roundedBox", { topBottomFillet: 0, flareBottom: 2, flareTop: 2 })],
      ["roundedBox-flareChamfer", makeDefault("roundedBox", { topBottomFillet: 0, flareBottom: 2, flareTop: 2, flareChamfer: true })],
      ["slot-flareBottom", makeDefault("slot", { flareBottom: 2 })],
      ["slot-flareBoth", makeDefault("slot", { flareBottom: 2, flareTop: 2 })],
      ["slot-ratio0.2-flareBoth", makeDefault("slot", { slotEndRatio: 0.2, flareBottom: 2, flareTop: 2 })],
    ];
    for (const [label, shape] of flared) {
      await expectFlushCopyCleanAndBounded(label, shape, { requireZeroGuardSlots: true });
    }
  });

  it("clears flush copies cleanly for tapered non-box kinds with explicit widths", async () => {
    const tapered: Array<[string, WorkplaneShape, boolean]> = [
      ["cylinder-taper-botW", makeDefault("cylinder", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["cylinder-taper-topW", makeDefault("cylinder", { taperBottomWidth: 20, taperBottomDepth: 20, taperTopWidth: 10, taperTopDepth: 10 }), true],
      ["cylinder-taper-topWider", makeDefault("cylinder", { taperTopWidth: 30, taperTopDepth: 30 }), true],
      ["roundedBox-taper-botW", makeDefault("roundedBox", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["slot-taper-botW", makeDefault("slot", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["ellipse-taper-botW", makeDefault("ellipse", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["polygon-taper-botW", makeDefault("polygon", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["polygonRoof-taper-botW", makeDefault("polygon", { polygonRoof: true, taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["star-taper-topW", makeDefault("star", { taperTopWidth: 10, taperTopDepth: 10 }), true],
      // On tapered heart, 1 sharp cusp slot has dot = -0.027 before the GP27-03 guard and is resolved to +0.210.
      ["heart-taper-topW", makeDefault("heart", { taperTopWidth: 10, taperTopDepth: 10 }), false],
      ["sector-taper-topW", makeDefault("sector", { taperTopWidth: 10, taperTopDepth: 10 }), true],
      ["wedge-taper-botW", makeDefault("wedge", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["roof-taper-botW", makeDefault("roof", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["roundRoof-taper-botW", makeDefault("roundRoof", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["cone-upright-taperBotW", sceneShape({ id: "gp28-ct1", name: "ct1", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, baseRadius: 10, topRadius: 4, taperBottomWidth: 12, taperBottomDepth: 12, taperTopWidth: 20, taperTopDepth: 20 }), true],
      ["cone-inv-taperTopW", sceneShape({ id: "gp28-ct2", name: "ct2", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 8, depth: 8, height: 10, baseRadius: 4, topRadius: 10, taperTopWidth: 12, taperTopDepth: 12 }), true],
    ];
    for (const [label, shape, requireZeroGuardSlots] of tapered) {
      await expectFlushCopyCleanAndBounded(label, shape, { requireZeroGuardSlots });
    }
  });

  it("keeps specially padded kinds (untapered cones, pyramids, padsByMeshExtent) and untapered/unflared kinds on main's scaling path", () => {
    // Untapered cones (including inverted frustum and tip-down) stay on paddedCutterShapeBase's coneTopRadius path.
    const uprightCone = sceneShape({ id: "uc", name: "uc", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, baseRadius: 10, topRadius: 4, hole: true });
    const invCone = sceneShape({ id: "ic", name: "ic", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 8, depth: 8, height: 10, baseRadius: 4, topRadius: 10, hole: true });
    const tipDownCone = sceneShape({ id: "dc", name: "dc", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, baseRadius: 0, topRadius: 10, hole: true });
    for (const cone of [uprightCone, invCone, tipDownCone]) {
      expect(shapeHasTaper(cone)).toBe(false);
      expect(shapeFlare(cone)).toBeNull();
      const padded = paddedCutterShape(cone);
      expect(padded.width).toBeCloseTo(cone.width! + 0.002, 6);
      expect(padded.depth).toBeCloseTo(cone.depth! + 0.002, 6);
    }
    expect(paddedCutterShape(invCone).topRadius).toBeGreaterThan(10.001);
    expect(paddedCutterShape(tipDownCone).topRadius).toBeGreaterThan(10.001);

    // Pyramids and padsByMeshExtent kinds cannot trigger shapeHasTaper or shapeFlare even with stray properties.
    const invPyr = sceneShape({ id: "ip", name: "ip", kind: "pyramid", color: "#888", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10, topWidth: 20, topDepth: 20, hole: true });
    const strayPyr = { ...invPyr, taperTopWidth: 5, flareBottom: 2 };
    expect(shapeHasTaper(strayPyr)).toBe(false);
    expect(shapeFlare(strayPyr)).toBeNull();
    expect(paddedCutterShape(strayPyr).width).toBeCloseTo(10.002, 6);
    expect(paddedCutterShape(strayPyr).topWidth).toBeGreaterThan(20.002);

    for (const kind of ["bearing", "pulley", "gridfinity", "skadis", "braille"] as const) {
      const stray = makeDefault(kind, { taperTopWidth: 5, flareBottom: 2, hole: true });
      expect(shapeHasTaper(stray), `${kind} taper`).toBe(false);
      expect(shapeFlare(stray), `${kind} flare`).toBeNull();
    }

    // Untapered, unflared parametric kinds stay on the box-scaling path (+0.002 on width/depth/height).
    const unchanged: WorkplaneShape[] = [
      makeDefault("box"),
      makeDefault("roundedBox"),
      makeDefault("cylinder"),
      makeDefault("slot"),
      makeDefault("ellipse"),
      makeDefault("polygon"),
      makeDefault("countersink"),
      makeDefault("sphere"),
      makeDefault("star"),
      makeDefault("heart"),
      makeDefault("sector"),
      makeDefault("wedge"),
      makeDefault("roof"),
      makeDefault("roundRoof"),
      makeDefault("halfSphere"),
      makeDefault("paraboloid"),
      makeDefault("icosahedron"),
      makeDefault("gear"),
      makeDefault("hirth"),
      makeDefault("vesaPlate"),
    ];
    for (const shape of unchanged) {
      const padded = paddedCutterShape({ ...shape, id: `${shape.id}-h`, hole: true });
      expect(padded.width, `${shape.kind} width`).toBeCloseTo((shape.width ?? shape.size) + 0.002, 6);
      expect(padded.depth, `${shape.kind} depth`).toBeCloseTo((shape.depth ?? shape.size) + 0.002, 6);
      expect(padded.height, `${shape.kind} height`).toBeCloseTo(shape.height + 0.002, 6);
    }
  });

  it("cuts cleanly into a flush host solid with watertight closed meshes for the newly wall-widened kinds", async () => {
    const samples: Array<[string, WorkplaneShape]> = [
      ["ring", makeDefault("ring")],
      ["counterbore", makeDefault("counterbore")],
      ["counterbore-chamfer", makeDefault("counterbore", { screwHoleChamfer: 1 })],
      ["counterbore-bridge", makeDefault("counterbore", { screwHoleBridge: 0.2 })],
      ["counterbore-drill118", makeDefault("counterbore", { hole: true, drillPointAngle: 118 })],
      ["doubleCountersink", makeDefault("doubleCountersink")],
      ["doubleCountersink-120deg", makeDefault("doubleCountersink", { screwHoleAngle: 120 })],
      ["cylinder-flare", makeDefault("cylinder", { flareBottom: 2, flareTop: 2 })],
      ["ellipse-flare", makeDefault("ellipse", { flareBottom: 2 })],
      ["polygon-flare", makeDefault("polygon", { flareBottom: 2 })],
      ["roundedBox-flare", makeDefault("roundedBox", { topBottomFillet: 0, flareBottom: 2 })],
      ["slot-flare", makeDefault("slot", { flareBottom: 2 })],
      ["cylinder-taper", makeDefault("cylinder", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 })],
      ["roundedBox-taper", makeDefault("roundedBox", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 })],
      ["heart-taper", makeDefault("heart", { taperTopWidth: 10, taperTopDepth: 10 })],
    ];
    for (const [label, cutter] of samples) {
      clearUnplacedMeshCache();
      const hole = { ...cutter, id: `${cutter.id}-h`, hole: true };
      const mesh = meshForShape(hole);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [x, y, z] of mesh.vertices) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
      const host = sceneShape({
        id: `host-${label}`,
        name: `host-${label}`,
        kind: "box",
        color: "#cccccc",
        x: (minX + maxX) / 2,
        z: (minZ + maxZ) / 2,
        elevation: minY,
        width: (maxX - minX) + 12,
        depth: (maxZ - minZ) + 12,
        height: maxY - minY,
      });
      const grouped = await buildGroupedShapeFromSelection([host, hole], 400_000);
      expect(grouped.group?.importedMesh, `${label} grouped cut`).toBeTruthy();
      const stats = analyzeTriangleSoup(Array.from(grouped.group!.importedMesh!.positions));
      expect(stats.boundaryEdges, `${label} boundaryEdges`).toBe(0);
      expect(stats.nonManifoldEdges, `${label} nonManifoldEdges`).toBe(0);
      expect(stats.degenerateTriangles, `${label} degenerateTriangles`).toBe(0);
    }
  });
});
