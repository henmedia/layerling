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
import { meshConvexContainsBoxCenter, meshIsConvex } from "@/lib/meshConvexity";
import {
  archPartLibraryAssets,
  makeShapeFromAsset,
  sceneShape,
  toolbarShapeAssets,
} from "@/lib/shapeCatalog";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp27-03 (GP26-04 held back, approved by Stefan):
 * `widensEvenlyWhenScaled` previously returned true for 21 hollow or concave parametric kinds
 * (tube, pictureFrame, windowFrame, gratingPlatform, cove, crescent, torus > 180, bentTube, brick,
 * archPart, hinge, patties, cagedLadder, entryStairs, vase, spring, snapFit, latch, curvedCone,
 * thread, pipeClamp), tapered/flared boxes, and convex imports whose AABB centre lies outside
 * (or on the boundary of) the solid. Box scaling shifted inner walls inward and left flush-copy
 * skins (0.05-5.45 mm^3). Routing those cases through wall-widening eliminates the skins while
 * keeping every dimension within the 0.002 mm padding (plus float32 quantization on large meshes)
 * and leaving every other kind bit-identical to main.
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

function makeDefault(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === kind);
  if (asset) {
    const built = makeShapeFromAsset(asset, 0, 0);
    return { ...built, id: `gp27-${kind}`, x: 0, z: 0, elevation: 0, ...extra };
  }
  return sceneShape({
    id: `gp27-${kind}`,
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

function makeImported(
  id: string,
  positions: number[],
  baseWidth: number,
  baseHeight: number,
  baseDepth: number,
  extra: Partial<WorkplaneShape> = {},
): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#888888",
    x: 0,
    z: 0,
    elevation: 0,
    width: baseWidth,
    depth: baseDepth,
    height: baseHeight,
    size: Math.max(baseWidth, baseDepth),
    rotation: 0,
    importedMesh: {
      format: "stl",
      sourceName: `${id}.stl`,
      positions,
      triangleCount: Math.floor(positions.length / 9),
      baseWidth,
      baseHeight,
      baseDepth,
    },
    ...extra,
  } as WorkplaneShape;
}

/** Corner tetrahedron in [-5,5]x[0,10]x[-5,5]: convex, but AABB centre (0,5,0) lies outside slant face x+y+z=0. */
function cornerTetPositions(): number[] {
  const o: [number, number, number] = [-5, 0, -5];
  const a: [number, number, number] = [5, 0, -5];
  const b: [number, number, number] = [-5, 10, -5];
  const c: [number, number, number] = [-5, 0, 5];
  return [...o, ...a, ...c, ...o, ...b, ...a, ...o, ...c, ...b, ...a, ...b, ...c];
}

/** Right-triangular prism in [-w/2,w/2]x[0,h]x[-d/2,d/2]: convex, AABB centre lies ON the diagonal face. */
function rightTriPrismPositions(w: number, h: number, d: number): number[] {
  const hw = w / 2;
  const hd = d / 2;
  const o0: [number, number, number] = [-hw, 0, -hd];
  const a0: [number, number, number] = [hw, 0, -hd];
  const c0: [number, number, number] = [-hw, 0, hd];
  const o1: [number, number, number] = [-hw, h, -hd];
  const a1: [number, number, number] = [hw, h, -hd];
  const c1: [number, number, number] = [-hw, h, hd];
  return [
    ...o0, ...a0, ...c0,
    ...o1, ...c1, ...a1,
    ...o0, ...o1, ...a1, ...o0, ...a1, ...a0,
    ...c0, ...c1, ...o1, ...c0, ...o1, ...o0,
    ...a0, ...a1, ...c1, ...a0, ...c1, ...c0,
  ];
}

/** Regular tetrahedron inscribed in [-5,5]x[0,10]x[-5,5]: convex with AABB centre (0,5,0) strictly inside. */
function centeredRegularTetPositions(): number[] {
  const v0: [number, number, number] = [-5, 0, -5];
  const v1: [number, number, number] = [5, 0, 5];
  const v2: [number, number, number] = [5, 10, -5];
  const v3: [number, number, number] = [-5, 10, 5];
  return [...v0, ...v2, ...v1, ...v0, ...v1, ...v3, ...v0, ...v3, ...v2, ...v1, ...v2, ...v3];
}

/** Asserts that a flush copy leaves zero skin (orig - pad == 0 and loose export empties) and dimensions stay within +/-CUTTER_LATERAL_PADDING (+ float32 ULP slack). */
async function expectFlushCopyCleanAndBounded(label: string, shape: WorkplaneShape) {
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
    // Each vertex moves by at most CUTTER_LATERAL_PADDING (0.001 mm), so overall span grows by at most 0.002 mm
    // (plus up to 2e-5 mm float32 quantization slack for 180 mm bodies in Manifold's Float32Array).
    const maxSpanDelta = CUTTER_LATERAL_PADDING * 2 + 2e-5;
    for (let axis = 0; axis < 3; axis += 1) {
      const origSpan = bbO.max[axis] - bbO.min[axis];
      const padSpan = bbP.max[axis] - bbP.min[axis];
      expect(padSpan - origSpan, `${label} axis ${axis} span delta`).toBeLessThanOrEqual(maxSpanDelta);
      expect(padSpan - origSpan, `${label} axis ${axis} non-shrinking`).toBeGreaterThanOrEqual(-1e-5);
      expect(bbO.min[axis] - bbP.min[axis], `${label} axis ${axis} min expansion`).toBeLessThanOrEqual(CUTTER_LATERAL_PADDING + 1e-5);
      expect(bbP.max[axis] - bbO.max[axis], `${label} axis ${axis} max expansion`).toBeLessThanOrEqual(CUTTER_LATERAL_PADDING + 1e-5);
    }
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }

  const loose = await exportBodiesWithLooseHoles([shape, hole]);
  expect(loose.holeCutsFailed, `${label} loose holeCutsFailed`).toBe(0);
  expect(loose.meshes, `${label} loose flush copy leftovers`).toHaveLength(0);
}

describe("Audit gp27-03: hollow/concave parametric kinds, tapered/flared boxes, and off-centre convex imports leave no flush-copy skin", () => {
  it("clears flush copies cleanly for batch 1 of 21 kinds (tube, pictureFrame, windowFrame, gratingPlatform, cove, crescent, torus > 180)", async () => {
    const batch: Array<[string, WorkplaneShape]> = [
      ["tube", makeDefault("tube")],
      ["tube-square", makeDefault("tube", { tubeProfile: "square", tubeInnerProfile: "square" })],
      ["pictureFrame", makeDefault("pictureFrame")],
      ["windowFrame", makeDefault("windowFrame")],
      ["gratingPlatform", makeDefault("gratingPlatform")],
      ["cove", makeDefault("cove")],
      ["crescent", makeDefault("crescent")],
      ["torus-270", makeDefault("torus", { torusAngle: 270 })],
      ["torus-360", makeDefault("torus", { torusAngle: 360 })],
    ];
    for (const [label, shape] of batch) {
      await expectFlushCopyCleanAndBounded(label, shape);
    }
  });

  it("clears flush copies cleanly for batch 2 of 21 kinds (bentTube, brick, archPart, hinge, patties, cagedLadder, entryStairs)", async () => {
    const batch: Array<[string, WorkplaneShape]> = [
      ["bentTube", makeDefault("bentTube")],
      ["brick", makeDefault("brick")],
      ["archPart", makeDefault("archPart")],
      ["hinge", makeDefault("hinge")],
      ["patties", makeDefault("patties")],
      ["cagedLadder", makeDefault("cagedLadder")],
      ["entryStairs", makeDefault("entryStairs")],
    ];
    for (const [label, shape] of batch) {
      await expectFlushCopyCleanAndBounded(label, shape);
    }
    // Also verify the other archPart library models without pre-existing 5nm crease folds.
    for (const id of ["archPart-cottage", "archPart-brick", "archPart-victorian", "archPart-industrial", "archPart-western", "archPart-gothic", "archPart-signs"]) {
      const asset = archPartLibraryAssets.find((a) => a.id === id)!;
      const shape = { ...makeShapeFromAsset(asset, 0, 0), x: 0, z: 0, elevation: 0 };
      await expectFlushCopyCleanAndBounded(id, shape);
    }
  });

  it("clears flush copies cleanly for batch 3a of 21 kinds (vase, spring, snapFit, latch)", async () => {
    const batch: Array<[string, WorkplaneShape]> = [
      ["vase", makeDefault("vase")],
      ["spring", makeDefault("spring")],
      ["snapFit", makeDefault("snapFit")],
      ["latch", makeDefault("latch")],
    ];
    for (const [label, shape] of batch) {
      await expectFlushCopyCleanAndBounded(label, shape);
    }
  });

  it("clears flush copies cleanly for batch 3b of 21 kinds (curvedCone, thread, pipeClamp)", async () => {
    const batch: Array<[string, WorkplaneShape]> = [
      ["curvedCone", makeDefault("curvedCone")],
      ["curvedCone-concave", makeDefault("curvedCone", { curvedConeBend: -0.7 })],
      ["thread-bolt", makeDefault("thread")],
      ["thread-nut", makeDefault("thread", { threadRole: "nut" })],
      ["pipeClamp", makeDefault("pipeClamp")],
    ];
    for (const [label, shape] of batch) {
      await expectFlushCopyCleanAndBounded(label, shape);
    }
  });

  it("clears flush copies cleanly for tapered and flared boxes", async () => {
    const boxes: Array<[string, WorkplaneShape]> = [
      ["box-taper-botWidth", makeDefault("box", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 })],
      ["box-taper-topWidth-both", makeDefault("box", { taperBottomWidth: 20, taperBottomDepth: 20, taperTopWidth: 10, taperTopDepth: 10 })],
      ["box-taper-topWider", makeDefault("box", { taperTopWidth: 30, taperTopDepth: 30 })],
      ["box-flare-bottom", makeDefault("box", { flareBottom: 2 })],
      ["box-flare-top", makeDefault("box", { flareTop: 2 })],
      ["box-flare-both", makeDefault("box", { flareBottom: 2, flareTop: 2 })],
      ["box-flare-chamfer", makeDefault("box", { flareBottom: 2, flareTop: 2, flareChamfer: true })],
    ];
    for (const [label, shape] of boxes) {
      await expectFlushCopyCleanAndBounded(label, shape);
    }
  });

  it("routes convex imports whose AABB centre lies outside or on a face through wall-widening while keeping meshIsConvex true", async () => {
    const tetPos = cornerTetPositions();
    const rtpPos = rightTriPrismPositions(20, 10, 10);
    const regTetPos = centeredRegularTetPositions();

    // Pure geometric convexity stays unchanged (audit-13 contract), while AABB-centre containment rejects off-centre / face-centred hulls.
    expect(meshIsConvex(tetPos)).toBe(true);
    expect(meshConvexContainsBoxCenter(tetPos)).toBe(false);
    expect(meshIsConvex(rtpPos)).toBe(true);
    expect(meshConvexContainsBoxCenter(rtpPos)).toBe(false);
    expect(meshIsConvex(regTetPos)).toBe(true);
    expect(meshConvexContainsBoxCenter(regTetPos)).toBe(true);

    // Reversed-winding (mirrored) corner tet is still rejected; reversed-winding centered tet is still accepted.
    const reverseWinding = (pos: number[]) => {
      const out: number[] = [];
      for (let i = 0; i + 8 < pos.length; i += 9) {
        out.push(pos[i], pos[i + 1], pos[i + 2], pos[i + 6], pos[i + 7], pos[i + 8], pos[i + 3], pos[i + 4], pos[i + 5]);
      }
      return out;
    };
    expect(meshConvexContainsBoxCenter(reverseWinding(tetPos))).toBe(false);
    expect(meshConvexContainsBoxCenter(reverseWinding(regTetPos))).toBe(true);

    // Off-centre convex imports leave zero skin and stay bounded.
    const tet = makeImported("corner-tet", tetPos, 10, 10, 10);
    const tetMirrored = makeImported("corner-tet-mirror", tetPos, 10, 10, 10, { mirrorX: true });
    const rtp = makeImported("right-tri-prism", rtpPos, 20, 10, 10);

    await expectFlushCopyCleanAndBounded("corner-tet", tet);
    await expectFlushCopyCleanAndBounded("corner-tet-mirror", tetMirrored);
    await expectFlushCopyCleanAndBounded("right-tri-prism", rtp);

    // Centered convex import stays on the box-scaling path (padded width grows by +0.002).
    const regTet = makeImported("centered-reg-tet", regTetPos, 10, 10, 10);
    const paddedReg = paddedCutterShape({ ...regTet, hole: true });
    expect(paddedReg.width).toBeCloseTo(10.002, 6);
    expect(paddedReg.depth).toBeCloseTo(10.002, 6);
    expect(paddedReg.height).toBeCloseTo(10.002, 6);
  });

  it("keeps unchanged parametric kinds and centered convex imports on the existing scaling path", () => {
    const unchanged: WorkplaneShape[] = [
      makeDefault("box"),
      makeDefault("box", { extrudeTwist: 45 }),
      makeDefault("box", { extrudeTopOffsetX: 4 }),
      makeDefault("box", { boxFrameWall: 2 }),
      makeDefault("roundedBox"),
      makeDefault("cylinder"),
      makeDefault("cylinder", { flareBottom: 2 }),
      makeDefault("slot"),
      makeDefault("ellipse"),
      makeDefault("sphere"),
      makeDefault("cone"),
      makeDefault("pyramid"),
      makeDefault("star"),
      makeDefault("heart"),
      makeDefault("sector"),
      makeDefault("gear"),
      makeDefault("hirth"),
      makeDefault("vesaPlate"),
      makeDefault("ring"),
      makeDefault("wedge"),
      makeDefault("roof"),
      makeDefault("roundRoof"),
      makeDefault("halfSphere"),
      makeDefault("paraboloid"),
      makeDefault("polygon"),
      makeDefault("icosahedron"),
    ];
    for (const shape of unchanged) {
      const hole = { ...shape, id: `${shape.id}-h`, hole: true };
      const padded = paddedCutterShape(hole);
      expect(padded.width, `${shape.kind} width`).toBeCloseTo((shape.width ?? shape.size) + 0.002, 6);
      expect(padded.depth, `${shape.kind} depth`).toBeCloseTo((shape.depth ?? shape.size) + 0.002, 6);
      expect(padded.height, `${shape.kind} height`).toBeCloseTo(shape.height + 0.002, 6);
    }

    // Acute corner where a 270 deg wall (0,0,-1) overwhelms a 45 deg face (-0.707,0,0.707) moves outward on every incident face.
    const acuteCornerMesh: MeshData = {
      name: "acute",
      vertices: [
        [0, 0, 0], // v0: shared corner
        [1, 0, 0], // v1
        [0, 1, 0], // v2
        [-1, 0, 0], // v3
        [0, -1, 0], // v4
        [0, 0, 1], // v5
        [1, 0, 1], // v6
      ],
      faces: [
        // Three quadrants of z=0 with normal (0,0,-1) summing to 270 deg at v0:
        [0, 2, 1],
        [0, 3, 2],
        [0, 4, 3],
        // One 90 deg face at 45 deg with normal (-0.707, 0, 0.707): (v6-v0)x(v2-v0) = (1,0,1)x(0,1,0) = (-1,0,1)
        [0, 6, 2],
        // Top face with normal (0, 1, 0): (v5-v0)x(v6-v0) = (0,0,1)x(1,0,1) = (0,1,0)
        [0, 5, 6],
      ],
    };
    const widened = widenedCutterMesh(acuteCornerMesh, 0.001, false);
    const d0 = [widened.vertices[0][0], widened.vertices[0][1], widened.vertices[0][2]];
    expect(Math.hypot(d0[0], d0[1], d0[2])).toBeCloseTo(0.001, 6);
    expect(-d0[2]).toBeGreaterThan(0);
    expect(d0[1]).toBeGreaterThan(0);
    expect(-Math.SQRT1_2 * d0[0] + Math.SQRT1_2 * d0[2]).toBeGreaterThan(0);

    // Unbalanced knife edge (opposite normals (0,1,0) and (0,-1,0) with unequal angles) stays put instead of punching through.
    const knifeMesh: MeshData = {
      name: "knife",
      vertices: [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1], [-1, 0, 1]],
      faces: [
        [0, 2, 3], // normal (0, 1, 0), 45 deg
        [0, 4, 2], // normal (0, 1, 0), 45 deg -> total 90 deg for (0,1,0)
        [0, 1, 3], // normal (0, -1, 0), 45 deg -> unbalanced opposite normal
      ],
    };
    const widenedKnife = widenedCutterMesh(knifeMesh, 0.001, false);
    expect(widenedKnife.vertices[0]).toEqual([0, 0, 0]);
  });

  it("cuts cleanly into a flush host solid with watertight closed meshes for changed kinds", async () => {
    const samples: Array<[string, WorkplaneShape]> = [
      ["tube", makeDefault("tube")],
      ["torus-360", makeDefault("torus", { torusAngle: 360 })],
      ["archPart", makeDefault("archPart")],
      ["box-flare", makeDefault("box", { flareBottom: 2, flareTop: 2 })],
      ["box-taper", makeDefault("box", { taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 20, taperTopDepth: 20 })],
      ["corner-tet", makeImported("host-tet", cornerTetPositions(), 10, 10, 10)],
    ];
    for (const [label, cutter] of samples) {
      clearUnplacedMeshCache();
      const mesh = meshForShape(cutter);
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
      const grouped = await buildGroupedShapeFromSelection([host, { ...cutter, id: `${cutter.id}-h`, hole: true }], 400_000);
      expect(grouped.group?.importedMesh, `${label} grouped cut`).toBeTruthy();
      const stats = analyzeTriangleSoup(Array.from(grouped.group!.importedMesh!.positions));
      expect(stats.boundaryEdges, `${label} boundaryEdges`).toBe(0);
      expect(stats.nonManifoldEdges, `${label} nonManifoldEdges`).toBe(0);
      expect(stats.degenerateTriangles, `${label} degenerateTriangles`).toBe(0);
    }
  });
});
