import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { CAD_PROFILE_SHAPE_KINDS, cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { createKeyholeGeometry, keyholeMeasures } from "@/lib/keyholeShape";
import { shellSolid } from "@/lib/cadShell";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { meshYawDegrees, mirrorSign } from "@/lib/workplaneShapes";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

type Vec3 = [number, number, number];

let brep: typeof import("brepjs");
let cad: OcctKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let stepSourceForShape: typeof import("@/lib/stepExport").stepSourceForShape;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

function makeKeyhole(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `kh-${Math.random().toString(36).slice(2)}`,
    name: "Keyhole",
    kind: "keyhole",
    x: 0,
    z: 0,
    elevation: 0,
    size: 8.5,
    width: 8.5,
    depth: 14.5,
    height: 5.5,
    keyholeShank: 4.5,
    keyholeLip: 2,
    rotation: 0,
    color: "#0098c7",
    ...extra,
  } as WorkplaneShape;
}

function makeBox(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `box-${Math.random().toString(36).slice(2)}`,
    name: "Plate",
    kind: "box",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 10,
    rotation: 0,
    color: "#0098c7",
    ...extra,
  } as WorkplaneShape;
}

function worldMesh(source: WorkplaneShape, sidesOverride?: number) {
  const geometry = createKeyholeGeometry({
    width: source.width,
    depth: source.depth,
    height: source.height,
    keyholeShank: source.keyholeShank,
    keyholeLip: source.keyholeLip,
    sides: sidesOverride ?? source.sides,
  });
  const position = geometry.getAttribute("position");
  const index = geometry.index;
  const raw: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) raw.push([position.getX(i), position.getY(i), position.getZ(i)]);
  const faces: [number, number, number][] = [];
  if (index) {
    for (let i = 0; i + 2 < index.count; i += 3) faces.push([index.getX(i), index.getX(i + 1), index.getX(i + 2)]);
  } else {
    for (let i = 0; i + 2 < raw.length; i += 3) faces.push([i, i + 1, i + 2]);
  }
  const centerY = source.height / 2;
  const matrix = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(source.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(source)),
      THREE.MathUtils.degToRad(source.rotationZ ?? 0),
      "XYZ",
    ),
  );
  const vertices: Vec3[] = raw.map(([x, y, z]) => {
    const v = new THREE.Vector3(
      x * mirrorSign(source.mirrorX),
      (y - centerY) * mirrorSign(source.mirrorY),
      z * mirrorSign(source.mirrorZ),
    ).applyMatrix4(matrix);
    return [v.x + source.x, v.y + (source.elevation ?? 0) + centerY, v.z + source.z];
  });
  geometry.dispose();
  return { vertices, faces };
}

function analyticVolume(shape: WorkplaneShape) {
  const m = keyholeMeasures(shape);
  const r = m.head / 2;
  const s = m.shank / 2;
  const meet = Math.sqrt(Math.max(0, r * r - s * s));
  const flat = m.travel < 1e-3 || m.chamber < 1e-3;
  const openingArea = m.travel > meet + 1e-3
    ? Math.PI * r * r + 2 * s * m.travel + (Math.PI * s * s) / 2 - (s * meet + r * r * Math.asin(Math.min(1, s / r)))
    : Math.PI * r * r;
  if (flat) return openingArea * (m.lip + m.chamber);
  const chamberArea = Math.PI * r * r + m.head * m.travel;
  return openingArea * m.lip + chamberArea * m.chamber;
}

function buildPlacedSolid(shape: WorkplaneShape): ShapeHandle {
  const profile = cadModifierProfileForShape(shape);
  expect(profile).not.toBeNull();
  const local = profileExtrusionSolid(cad, profile as CadModifierProfilePart);
  const t = profile!.transform;
  if (!t) return local;
  const placed = cadTransformRequiresGeneralTransform(t) ? cad.generalTransform(local, t) : cad.transform(local, t);
  cad.release(local);
  return placed;
}

async function reimportVolume(blob: Blob): Promise<number> {
  const r = await brep.importSTEP(blob);
  if (!r.ok) throw new Error(`reimport failed: ${String(r.error?.message ?? r.error)}`);
  const v = brep.measureVolume(r.value);
  if (!v.ok) throw new Error("measureVolume failed");
  return v.value;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("keyhole hanger exact CAD body", () => {
  it("is registered in CAD_PROFILE_SHAPE_KINDS and stepSourceForShape returns profile", () => {
    expect(CAD_PROFILE_SHAPE_KINDS.has("keyhole")).toBe(true);
    expect(stepSourceForShape(makeKeyhole())).toBe("profile");
  });

  it("matches display mesh volume and bounding box across 35 random sizes and smallest allowed values", () => {
    const rand = mulberry32(20261218);
    const cases: Array<Partial<WorkplaneShape>> = [
      // Smallest allowed values
      { width: 0.01, depth: 0.01, height: 0.01, keyholeShank: 0.005, keyholeLip: 0.005 },
      { width: 0.01, depth: 0.02, height: 0.01, keyholeShank: 0.005, keyholeLip: 0.005 },
      { width: 0.2, depth: 0.5, height: 0.4, keyholeShank: 0.1, keyholeLip: 0.2 },
      { width: 0.5, depth: 1.0, height: 0.5, keyholeShank: 0.2, keyholeLip: 0.2 },
      // Short travel (slot ends inside head hole)
      { width: 8, depth: 9, height: 4, keyholeShank: 2, keyholeLip: 1.5 },
      // Box shorter than wide (no travel, round hole)
      { width: 12, depth: 8, height: 5, keyholeShank: 4, keyholeLip: 2 },
    ];
    for (let i = 0; i < 35; i += 1) {
      const head = 1 + rand() * 50;
      const travel = i % 7 === 0 ? 0 : i % 7 === 1 ? rand() * head * 0.4 : head * 0.2 + rand() * 60;
      const depth = head + travel;
      const height = 0.5 + rand() * 40;
      const shank = 0.1 + rand() * Math.max(0.1, head - 0.3);
      const lip = 0.2 + rand() * Math.max(0.1, height - 0.4);
      cases.push({ width: head, depth, height, keyholeShank: shank, keyholeLip: lip });
    }

    for (const fields of cases) {
      const kh = makeKeyhole(fields);
      const solid = buildPlacedSolid(kh);
      try {
        expect(cad.isValid(solid)).toBe(true);
        const exactVol = cad.getVolume(solid);
        const expectedExact = analyticVolume(kh);
        expect(Math.abs(exactVol - expectedExact) / expectedExact).toBeLessThan(1e-5);

        const mesh = worldMesh(kh);
        const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
        expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();

        const box = cad.getBoundingBox(solid, false);
        const actualBounds = [box.xmin, box.ymin, box.zmin, box.xmax, box.ymax, box.zmax];
        const maxBoundDiff = Math.max(...actualBounds.map((v, idx) => Math.abs(v - expected.bounds[idx])));
        expect(maxBoundDiff).toBeLessThan(0.05);
      } finally {
        cad.release(solid);
      }
    }
  });

  it("exports STEP for standalone keyhole, box with keyhole hole, turned/mirrored, and inside a group", async () => {
    const kh = makeKeyhole();
    const khVol = analyticVolume(kh);

    // 1. Standalone keyhole
    const alone = await exportShapesToStep([kh]);
    expect(alone.skipped).toEqual([]);
    expect(alone.exportedCount).toBe(1);
    const aloneVol = await reimportVolume(alone.blob);
    expect(Math.abs(aloneVol - khVol) / khVol).toBeLessThan(1e-4);

    // 2. Box with keyhole hole (turned & mirrored)
    const plate = makeBox({ width: 40, depth: 40, height: 10 });
    const hole = makeKeyhole({
      hole: true,
      x: 5,
      z: -3,
      elevation: 0,
      rotation: 37,
      mirrorX: true,
    });
    const withHole = await exportShapesToStep([plate, hole]);
    expect(withHole.skipped).toEqual([]);
    expect(withHole.exportedCount).toBe(1);
    const withHoleVol = await reimportVolume(withHole.blob);
    const expectedCutVol = 40 * 40 * 10 - khVol;
    expect(Math.abs(withHoleVol - expectedCutVol) / expectedCutVol).toBeLessThan(1e-4);

    // 3. Turned in 3D and mirrored in Y/Z standalone
    const turnedMirrored = makeKeyhole({
      x: 10,
      z: -5,
      elevation: 3,
      rotation: 45,
      rotationX: 30,
      rotationZ: -20,
      mirrorY: true,
      mirrorZ: true,
    });
    const tmRes = await exportShapesToStep([turnedMirrored]);
    expect(tmRes.skipped).toEqual([]);
    expect(tmRes.exportedCount).toBe(1);
    const tmVol = await reimportVolume(tmRes.blob);
    expect(Math.abs(tmVol - khVol) / khVol).toBeLessThan(1e-4);

    // 4. Inside a group (turned & mirrored group)
    const group: WorkplaneShape = {
      id: "grp-kh",
      name: "Plate with Keyhole",
      kind: "group",
      x: 8,
      z: -4,
      elevation: 2,
      size: 40,
      width: 40,
      depth: 40,
      height: 10,
      rotation: 25,
      mirrorX: true,
      color: "#0098c7",
      groupedShapes: [plate, makeKeyhole({ hole: true, x: 0, z: 0, elevation: 0 })],
    };
    const grpRes = await exportShapesToStep([group]);
    expect(grpRes.skipped).toEqual([]);
    expect(grpRes.exportedCount).toBe(1);
    const grpVol = await reimportVolume(grpRes.blob);
    expect(Math.abs(grpVol - expectedCutVol) / expectedCutVol).toBeLessThan(1e-4);
  }, 60_000);

  it("supports fillet and chamfer on its edges and hollowing via shellSolid", () => {
    const kh = makeKeyhole({ width: 10, depth: 20, height: 25, keyholeShank: 5, keyholeLip: 5 });
    const solid = buildPlacedSolid(kh);
    try {
      const baseVol = cad.getVolume(solid);
      const edges = cad.getSubShapes(solid, "edge");
      // Top chamber rim edges (lying in y = 25)
      const topEdges = edges.filter((e) => {
        const b = cad.getBoundingBox(e);
        return Math.abs(b.ymin - 25) < 1e-4 && Math.abs(b.ymax - 25) < 1e-4;
      });
      expect(topEdges.length).toBeGreaterThan(0);

      const filleted = cad.fillet(solid, topEdges, 0.8);
      expect(cad.isValid(filleted)).toBe(true);
      expect(cad.getVolume(filleted)).toBeLessThan(baseVol);
      expect(cad.getVolume(filleted)).toBeGreaterThan(baseVol * 0.9);
      cad.release(filleted);

      const chamfered = cad.chamfer(solid, topEdges, 0.8);
      expect(cad.isValid(chamfered)).toBe(true);
      expect(cad.getVolume(chamfered)).toBeLessThan(baseVol);
      expect(cad.getVolume(chamfered)).toBeGreaterThan(baseVol * 0.9);
      cad.release(chamfered);

      // Hollowing
      const hollowed = shellSolid(cad, solid, 1.0, "top");
      expect(cad.isValid(hollowed)).toBe(true);
      expect(cad.getVolume(hollowed)).toBeLessThan(baseVol);
      expect(cad.getVolume(hollowed)).toBeGreaterThan(0);
      cad.release(hollowed);

      edges.forEach((e) => cad.release(e));
    } finally {
      cad.release(solid);
    }
  });

  it("opens a 1.206.0 project with a keyhole keeping the same sizes", async () => {
    const original = makeKeyhole({
      id: "kh-1206",
      hole: true,
      x: 3,
      z: -2,
      elevation: 0,
      width: 8.5,
      depth: 14.5,
      height: 5.5,
      keyholeShank: 4.5,
      keyholeLip: 2,
      rotation: 15,
    });
    const exported = await exportLylProject({
      projectId: "proj-1206",
      projectName: "Keyhole 1.206.0",
      appVersion: "1.206.0",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [original],
      history: [editorHistoryEntry([original], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const restored = await importLylProject(exported);
    expect(restored.shapes).toHaveLength(1);
    const shape = restored.shapes[0];
    expect(shape.kind).toBe("keyhole");
    expect(shape.width).toBe(8.5);
    expect(shape.depth).toBe(14.5);
    expect(shape.height).toBe(5.5);
    expect(shape.keyholeShank).toBe(4.5);
    expect(shape.keyholeLip).toBe(2);
    expect(stepSourceForShape(shape)).toBe("profile");
  });
});
