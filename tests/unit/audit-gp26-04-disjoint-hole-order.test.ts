import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildGroupedShapeFromSelection,
  disposeManifold,
  exportBodiesWithLooseHoles,
  exportBundleScopeOf,
  manifoldFromMeshData,
  paddedCutterShape,
  shapeToManifoldSolid,
} from "@/lib/editorBooleans";
import {
  CUTTER_LATERAL_PADDING,
  meshForShape,
  type ManifoldSolid,
  type MeshData,
  type Vec3,
} from "@/lib/editorMeshCore";
import { boundsOverlap, meshBounds } from "@/lib/exportUnion";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { unionSplitManifoldComponents } from "@/lib/manifoldSplit";
import { meshIsConvex } from "@/lib/meshConvexity";
import { paintedWorldMesh } from "@/lib/paintMesh";
import { sceneShape } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { isNonSolidShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp26-04 round 2: `widenedCutter` must only take the unioned solid when multi-shell cutters actually
 * touch or overlap (pinch corner, pinch edge, touching/overlapping shells). Disjoint multi-shell loose holes
 * (3+ separate letters like "A#8" / "Hello", "%" with overlapping shell AABBs, or a group of 3 disjoint
 * cylinders) must keep the un-unioned widened mesh so `exportBodiesWithLooseHoles(..., { painted: true })`
 * preserves main's exact triangle order face by face and `cutterMeshData` keeps the un-unioned mesh.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let M: ManifoldToplevel;

beforeAll(async () => {
  await loadTextFonts();
  M = await manifoldModule();
  M.setup();
  rememberManifoldRuntime(M);
  kernel.runtime = Promise.resolve(M);
});

// --- Verbatim copy of main's (e86c8cb80) widenedCutter / exportBodiesWithLooseHoles for face-by-face comparison ---

function mainWidenedCutterMesh(data: MeshData, distance: number): MeshData {
  const keyOf = (v: Vec3) => `${Math.round(v[0] * 1e5)},${Math.round(v[1] * 1e5)},${Math.round(v[2] * 1e5)}`;
  const welded = new Map<string, number>();
  const slot = data.vertices.map((v) => {
    const key = keyOf(v);
    let id = welded.get(key);
    if (id === undefined) { id = welded.size; welded.set(key, id); }
    return id;
  });
  const normals: Vec3[] = Array.from({ length: welded.size }, () => [0, 0, 0] as Vec3);
  for (const face of data.faces) {
    const [a, b, c] = face.map((index) => data.vertices[index]);
    const ab: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cross: Vec3 = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    const length = Math.hypot(cross[0], cross[1], cross[2]);
    if (length < 1e-18) continue;
    const unit: Vec3 = [cross[0] / length, cross[1] / length, cross[2] / length];
    const corners = [a, b, c];
    for (let corner = 0; corner < 3; corner += 1) {
      const p = corners[corner];
      const e1 = corners[(corner + 1) % 3];
      const e2 = corners[(corner + 2) % 3];
      const u: Vec3 = [e1[0] - p[0], e1[1] - p[1], e1[2] - p[2]];
      const w: Vec3 = [e2[0] - p[0], e2[1] - p[1], e2[2] - p[2]];
      const lu = Math.hypot(u[0], u[1], u[2]);
      const lw = Math.hypot(w[0], w[1], w[2]);
      if (lu < 1e-12 || lw < 1e-12) continue;
      const angle = Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (lu * lw))));
      const sum = normals[slot[face[corner]]];
      sum[0] += unit[0] * angle;
      sum[1] += unit[1] * angle;
      sum[2] += unit[2] * angle;
    }
  }
  const vertices = data.vertices.map((v, index) => {
    const n = normals[slot[index]];
    const length = Math.hypot(n[0], n[1], n[2]);
    if (length < 1e-9) return v;
    return [v[0] + (n[0] / length) * distance, v[1] + (n[1] / length) * distance, v[2] + (n[2] / length) * distance] as Vec3;
  });
  return { ...data, vertices };
}

function mainWidensEvenlyWhenScaled(shape: WorkplaneShape): boolean {
  if (shape.groupedShapes?.length || shape.kind === "text") return false;
  if (!shape.importedMesh && !shape.sketchProfile) return true;
  return !!shape.importedMesh && meshIsConvex(shape.importedMesh.positions);
}

function mainWidenedCutter(runtime: ManifoldToplevel, original: WorkplaneShape): { data: MeshData; solid: ManifoldSolid } | null {
  if (mainWidensEvenlyWhenScaled(original)) return null;
  const created: ManifoldSolid[] = [];
  try {
    const data = meshForShape(original);
    const plain = manifoldFromMeshData(runtime, data);
    created.push(plain);
    if (plain.status() !== "NoError" || plain.numTri() < 1) return null;
    const mesh = plain.getMesh();
    let wide: MeshData;
    try {
      const vertices: Vec3[] = [];
      for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) vertices.push([mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]]);
      const faces: [number, number, number][] = [];
      for (let i = 0; i + 2 < mesh.triVerts.length; i += 3) faces.push([mesh.triVerts[i], mesh.triVerts[i + 1], mesh.triVerts[i + 2]]);
      wide = mainWidenedCutterMesh({ ...data, vertices, faces }, CUTTER_LATERAL_PADDING);
    } finally {
      disposeManifold(mesh);
    }
    const solid = manifoldFromMeshData(runtime, wide);
    if (solid.status() !== "NoError" || solid.numTri() < 1) {
      disposeManifold(solid);
      return null;
    }
    return { data: wide, solid };
  } catch {
    return null;
  } finally {
    created.forEach(disposeManifold);
  }
}

function mainNormalizedMeshManifold(runtime: ManifoldToplevel, data: MeshData, created: ManifoldSolid[]): ManifoldSolid | null {
  const solid = manifoldFromMeshData(runtime, data);
  created.push(solid);
  if (solid.status() !== "NoError" || solid.numTri() < 1) return null;
  const normalized = unionSplitManifoldComponents(runtime, solid);
  created.push(...normalized.created);
  const joined = normalized.solid;
  if (!joined || joined === solid) return solid;
  const volume = solid.volume();
  return volume - joined.volume() > Math.abs(volume) * 1e-9 ? joined : solid;
}

function mainManifoldMeshToMeshData(mesh: InstanceType<ManifoldToplevel["Mesh"]>, name: string): MeshData {
  const numProp = mesh.numProp;
  const vertices: Vec3[] = [];
  for (let offset = 0; offset + 2 < mesh.vertProperties.length; offset += numProp) {
    vertices.push([mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]]);
  }
  const faces: [number, number, number][] = [];
  for (let offset = 0; offset + 2 < mesh.triVerts.length; offset += 3) {
    faces.push([mesh.triVerts[offset], mesh.triVerts[offset + 1], mesh.triVerts[offset + 2]]);
  }
  return { name, vertices, faces };
}

function mainExportBodiesWithLooseHolesPainted(runtime: ManifoldToplevel, visible: readonly WorkplaneShape[]) {
  const solids = visible.filter((shape) => !shape.hole && !isNonSolidShape(shape));
  const meshes = solids.map((shape) => paintedWorldMesh(shape)?.mesh ?? meshForShape(shape));
  const holes = visible.filter((shape) => shape.hole && !isNonSolidShape(shape));
  const cutters = holes.map((hole) => {
    const wide = mainWidenedCutter(runtime, hole);
    if (!wide) return meshForShape(paddedCutterShape(hole));
    disposeManifold(wide.solid);
    return wide.data;
  });
  const cutterBounds = cutters.map((mesh) => meshBounds(mesh.vertices));
  const holeScopes = holes.map(exportBundleScopeOf);
  const reaching = meshes.map((mesh, solidIndex) => {
    const bounds = meshBounds(mesh.vertices);
    const scope = exportBundleScopeOf(solids[solidIndex]);
    return cutters.filter((_, index) => (scope === undefined || holeScopes[index] !== scope)
      && Boolean(bounds && cutterBounds[index] && boundsOverlap(bounds, cutterBounds[index]!, -1e-4)));
  });
  const keptMeshes: MeshData[] = [];
  const cachedCutters = new Map<MeshData, ManifoldSolid | null>();
  const sharedCutterCreated: ManifoldSolid[] = [];
  const cutterManifold = (source: MeshData): ManifoldSolid | null => {
    if (cachedCutters.has(source)) return cachedCutters.get(source)!;
    const built = mainNormalizedMeshManifold(runtime, source, sharedCutterCreated);
    cachedCutters.set(source, built);
    return built;
  };
  try {
    meshes.forEach((mesh, index) => {
      const cutting = reaching[index];
      if (cutting.length === 0) {
        keptMeshes.push(mesh);
        return;
      }
      const created: ManifoldSolid[] = [];
      let result: MeshData | null = null;
      try {
        const body = mainNormalizedMeshManifold(runtime, mesh, created);
        const tools = cutting.map(cutterManifold);
        if (body && tools.every(Boolean)) {
          const cutter = tools.length === 1 ? tools[0]! : runtime.Manifold.union(tools as ManifoldSolid[]);
          if (tools.length > 1) created.push(cutter);
          const rest = body.subtract(cutter);
          created.push(rest);
          if (rest.status() === "NoError" && rest.numTri() > 0) {
            const outMesh = rest.getMesh();
            try {
              result = mainManifoldMeshToMeshData(outMesh, mesh.name);
            } finally {
              disposeManifold(outMesh);
            }
          }
        }
      } finally {
        Array.from(new Set(created)).forEach(disposeManifold);
      }
      keptMeshes.push(result ?? mesh);
    });
  } finally {
    Array.from(new Set(sharedCutterCreated)).forEach(disposeManifold);
  }
  return keptMeshes;
}

function makeTextHole(id: string, text: string): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "text",
    color: "#ef4444",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 60,
    depth: 20,
    height: 10,
    rotation: 0,
    text,
    hole: true,
  } as WorkplaneShape;
}

function expectFaceByFaceEqual(actual: MeshData, expected: MeshData) {
  expect(actual.vertices.length).toBe(expected.vertices.length);
  expect(actual.faces.length).toBe(expected.faces.length);
  expect(actual.vertices).toEqual(expected.vertices);
  expect(actual.faces).toEqual(expected.faces);
}

describe("Audit gp26-04 round 2: preserve main triangle order for disjoint multi-shell loose holes", () => {
  it("matches main face by face for loose multi-letter text holes ('A#8', 'Hello', '%') with painted: true", async () => {
    const plate = sceneShape({
      id: "plate",
      name: "plate",
      kind: "box",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      width: 90,
      depth: 40,
      height: 10,
    });

    for (const label of ["A#8", "Hello", "%"]) {
      const hole = makeTextHole(`txt-${label}`, label);
      const expected = mainExportBodiesWithLooseHolesPainted(M, [plate, hole]);
      const unionSpy = vi.spyOn(M.Manifold, "union");
      try {
        const actual = await exportBodiesWithLooseHoles([plate, hole], { painted: true });
        expect(actual.holeCutsFailed).toBe(0);
        expect(actual.cut).toEqual([true]);
        expect(actual.meshes).toHaveLength(1);
        expectFaceByFaceEqual(actual.meshes[0], expected[0]);
        if (label !== "%") {
          // Disjoint shell AABBs skip Manifold.union completely.
          expect(unionSpy).toHaveBeenCalledTimes(0);
        }
      } finally {
        unionSpy.mockRestore();
      }
    }

    // Two solids cut by the same loose multi-letter text hole also match main face by face.
    const leftPlate = sceneShape({ id: "lp", name: "lp", kind: "box", color: "#3b82f6", x: -20, z: 0, elevation: 0, width: 40, depth: 40, height: 10 });
    const rightPlate = sceneShape({ id: "rp", name: "rp", kind: "box", color: "#10b981", x: 25, z: 0, elevation: 0, width: 40, depth: 40, height: 10 });
    const sharedText = makeTextHole("txt-shared", "A#8");
    const expectedShared = mainExportBodiesWithLooseHolesPainted(M, [leftPlate, rightPlate, sharedText]);
    const actualShared = await exportBodiesWithLooseHoles([leftPlate, rightPlate, sharedText], { painted: true });
    expect(actualShared.holeCutsFailed).toBe(0);
    expect(actualShared.meshes).toHaveLength(expectedShared.length);
    for (let i = 0; i < expectedShared.length; i += 1) {
      expectFaceByFaceEqual(actualShared.meshes[i], expectedShared[i]);
    }
  });

  it("matches main face by face for a group of 3 disjoint cylinders as a loose hole with painted: true", async () => {
    const plate = sceneShape({
      id: "plate-cyl",
      name: "plate-cyl",
      kind: "box",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      width: 80,
      depth: 30,
      height: 10,
    });
    const c1 = sceneShape({ id: "c1", name: "c1", kind: "cylinder", color: "#ef4444", x: -20, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const c2 = sceneShape({ id: "c2", name: "c2", kind: "cylinder", color: "#ef4444", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const c3 = sceneShape({ id: "c3", name: "c3", kind: "cylinder", color: "#ef4444", x: 20, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const built = await buildGroupedShapeFromSelection([c1, c2, c3], 400_000);
    const cylGroupHole: WorkplaneShape = { ...built.group!, id: "cyl-group-hole", hole: true };

    const expected = mainExportBodiesWithLooseHolesPainted(M, [plate, cylGroupHole]);
    const unionSpy = vi.spyOn(M.Manifold, "union");
    try {
      const actual = await exportBodiesWithLooseHoles([plate, cylGroupHole], { painted: true });
      expect(actual.holeCutsFailed).toBe(0);
      expect(actual.cut).toEqual([true]);
      expect(actual.meshes).toHaveLength(1);
      expectFaceByFaceEqual(actual.meshes[0], expected[0]);
      expect(unionSpy).toHaveBeenCalledTimes(0);
    } finally {
      unionSpy.mockRestore();
    }
  });

  it("still joins non-shared-vertex pinch edges, 2-pinch+1-disjoint groups, and touching boxes cleanly while keeping inverted loose shells (#1781)", async () => {
    // Pinch edge WITHOUT coincident vertices: Box A y in [0..10], Box B y in [2..8], sharing edge x=5, z=5.
    const a = sceneShape({ id: "ea", name: "ea", kind: "box", color: "#888", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const b = sceneShape({ id: "eb", name: "eb", kind: "box", color: "#888", x: 10, z: 10, elevation: 2, width: 10, depth: 10, height: 6 });
    const offsetEdgeGroup = (await buildGroupedShapeFromSelection([a, b], 400_000)).group!;
    const offsetEdgeHole: WorkplaneShape = { ...offsetEdgeGroup, id: "offset-edge-h", hole: true };

    const loose = await exportBodiesWithLooseHoles([offsetEdgeGroup, { ...offsetEdgeHole, x: offsetEdgeGroup.x + 1e-5 }]);
    expect(loose.holeCutsFailed).toBe(0);
    expect(loose.meshes).toHaveLength(0);

    // 3-body group where 2 bodies meet at a pinch corner and 1 is disjoint: joinedBodies (2) < bodies.length (3).
    const p1 = sceneShape({ id: "p1", name: "p1", kind: "box", color: "#888", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const p2 = sceneShape({ id: "p2", name: "p2", kind: "box", color: "#888", x: 10, z: 10, elevation: 10, width: 10, depth: 10, height: 10 });
    const p3 = sceneShape({ id: "p3", name: "p3", kind: "box", color: "#888", x: 50, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const mixedPinchGroup = (await buildGroupedShapeFromSelection([p1, p2, p3], 400_000)).group!;
    const mixedPinchHole: WorkplaneShape = { ...mixedPinchGroup, id: "mixed-pinch-h", hole: true };
    const mixedLoose = await exportBodiesWithLooseHoles([mixedPinchGroup, { ...mixedPinchHole, x: mixedPinchGroup.x + 1e-5 }]);
    expect(mixedLoose.holeCutsFailed).toBe(0);
    expect(mixedLoose.meshes).toHaveLength(0);

    // Touching face-to-face boxes (case 16): flush copy cancels cleanly without specks.
    const t1 = sceneShape({ id: "ta", name: "ta", kind: "box", color: "#888", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const t2 = sceneShape({ id: "tb", name: "tb", kind: "box", color: "#888", x: 10, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const touchGroup = (await buildGroupedShapeFromSelection([t1, t2], 400_000)).group!;
    const touchHole: WorkplaneShape = { ...touchGroup, id: "touch-h", hole: true };
    const touchLoose = await exportBodiesWithLooseHoles([touchGroup, touchHole]);
    expect(touchLoose.holeCutsFailed).toBe(0);
    expect(touchLoose.meshes).toHaveLength(0);

    const created: ManifoldSolid[] = [];
    try {
      const solid = shapeToManifoldSolid(M, paddedCutterShape(offsetEdgeHole), created)!;
      const comps = solid.decompose();
      comps.forEach((c) => created.push(c));
      expect(comps).toHaveLength(1);
    } finally {
      Array.from(new Set(created)).forEach(disposeManifold);
    }
  });
});
