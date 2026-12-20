import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import Module, { type ManifoldToplevel } from "manifold-3d";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { skadisPartSolid } from "@/lib/skadisSolid";
import {
  skadisCadPart,
  createSkadisGeometry,
  type SkadisGeometryOptions,
  type SkadisHookStyle,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { pipeClampDoubleGeometry } from "@/lib/pipeClampDouble";
import { pipeClampPlan, type PipeClampFields } from "@/lib/pipeClampPlan";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { exportMeshesTo3mf } from "@/lib/threemfExport";

let cad: OcctKernel;
let manifold: ManifoldToplevel;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
  manifold = await Module();
  manifold.setup();
  rememberManifoldRuntime(manifold);
});

function meshStats(geom: THREE.BufferGeometry) {
  const pos = geom.getAttribute("position");
  const idx = geom.getIndex();
  let nonFinite = 0;
  for (let i = 0; i < pos.count; i += 1) {
    if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) nonFinite += 1;
  }
  const quant = (v: number) => Math.round(v * 1e4);
  const vMap = new Map<string, number>();
  const vertId = new Int32Array(pos.count);
  const coords: Array<[number, number, number]> = [];
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${quant(x)},${quant(y)},${quant(z)}`;
    let id = vMap.get(key);
    if (id === undefined) {
      id = coords.length;
      vMap.set(key, id);
      coords.push([x, y, z]);
    }
    vertId[i] = id;
  }
  const parent = new Int32Array(coords.length);
  for (let i = 0; i < parent.length; i += 1) parent[i] = i;
  const find = (a: number): number => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const edges = new Map<string, number>();
  let signedVol = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const [x, y, z] of coords) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  for (let t = 0; t < triCount; t += 1) {
    const a = vertId[idx ? idx.getX(t * 3) : t * 3];
    const b = vertId[idx ? idx.getX(t * 3 + 1) : t * 3 + 1];
    const c = vertId[idx ? idx.getX(t * 3 + 2) : t * 3 + 2];
    if (a === b || b === c || c === a) continue;
    unite(a, b);
    unite(b, c);
    const [ax, ay, az] = coords[a];
    const [bx, by, bz] = coords[b];
    const [cx, cy, cz] = coords[c];
    signedVol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = `${u}->${v}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  let openEdges = 0;
  let nonManifoldEdges = 0;
  for (const [key, count] of edges) {
    if (count > 1) nonManifoldEdges += 1;
    const [u, v] = key.split("->");
    if ((edges.get(`${v}->${u}`) ?? 0) !== count) openEdges += 1;
  }
  const roots = new Set<number>();
  for (let i = 0; i < coords.length; i += 1) roots.add(find(i));
  return { nonFinite, openEdges, nonManifoldEdges, signedVol, components: roots.size, bbox: { minX, minY, minZ, maxX, maxY, maxZ } };
}

function edgeSignatures(shape: ShapeHandle) {
  const edges = cad.getSubShapes(shape, "edge");
  try {
    return edges.map((e) => {
      const box = cad.getBoundingBox(e);
      return `${cad.curveType(e)}@${box.xmin.toFixed(3)},${box.ymin.toFixed(3)},${box.zmin.toFixed(3)}..${box.xmax.toFixed(3)},${box.ymax.toFixed(3)},${box.zmax.toFixed(3)}`;
    });
  } finally {
    edges.forEach((e) => cad.release(e));
  }
}

describe("Audit gp21-06: skadisSolid and pipeClampDouble (real OCCT + Manifold)", () => {
  it("builds valid exact skadis hooks, rails, and railPeg matching display meshes with stable edge order and STEP roundtrip", () => {
    const styles: SkadisHookStyle[] = ["standard", "j", "double", "fork", "shelf", "pins"];
    const cases: SkadisGeometryOptions[] = [
      ...styles.map((style) => ({
        skadisPart: "hook" as const,
        skadisHookStyle: style,
        width: 30,
        height: 30,
        depth: 25,
        skadisArm: 20,
        skadisArmThickness: 4,
        skadisOpening: 10,
        skadisTip: 6,
        skadisFillet: 1,
      })),
      { skadisPart: "rail", skadisRailSlot: "round", width: 50, height: 30, depth: 6 },
      { skadisPart: "rail", skadisRailSlot: "octagon", width: 50, height: 30, depth: 6 },
      { skadisPart: "railPeg", width: 20, height: 5, depth: 20 },
    ];

    for (const opts of cases) {
      const fields = skadisCadPart(opts);
      expect(fields).not.toBeNull();
      const s1 = skadisPartSolid(cad, fields!);
      const s2 = skadisPartSolid(cad, fields!);
      try {
        expect(cad.isValid(s1)).toBe(true);
        expect(cad.isSolid(s1)).toBe(true);
        const exactVol = cad.getVolume(s1);
        expect(exactVol).toBeGreaterThan(0);
        expect(edgeSignatures(s1)).toEqual(edgeSignatures(s2));

        const geom = createSkadisGeometry(opts);
        const m = meshStats(geom);
        geom.dispose();
        expect(m.nonFinite).toBe(0);
        expect(m.openEdges).toBe(0);
        expect(m.nonManifoldEdges).toBe(0);
        expect(Math.abs(exactVol - m.signedVol) / exactVol).toBeLessThan(0.03);

        const box = cad.getBoundingBox(s1);
        expect(Math.abs(box.xmin - m.bbox.minX)).toBeLessThan(0.25);
        expect(Math.abs(box.xmax - m.bbox.maxX)).toBeLessThan(0.25);
        expect(Math.abs(box.ymin - m.bbox.minY)).toBeLessThan(0.25);
        expect(Math.abs(box.ymax - m.bbox.maxY)).toBeLessThan(0.25);
        expect(Math.abs(box.zmin - m.bbox.minZ)).toBeLessThan(0.25);
        expect(Math.abs(box.zmax - m.bbox.maxZ)).toBeLessThan(0.25);

        const step = cad.exportStep(s1);
        const re = cad.importStep(step);
        try {
          expect(cad.isValid(re)).toBe(true);
          expect(Math.abs(cad.getVolume(re) - exactVol) / exactVol).toBeLessThan(0.002);
        } finally {
          cad.release(re);
        }
      } finally {
        cad.release(s1);
        cad.release(s2);
      }
    }
  });

  it("builds closed manifold pipeClampDouble meshes matching exact OCCT solids with stable edges, STEP, and 3MF export", () => {
    const cases: PipeClampFields[] = [
      { pipeClampDiameter: 25, pipeClampDiameter2: 25, pipeClampParts: "onePiece" },
      { pipeClampDiameter: 25, pipeClampDiameter2: 25, pipeClampParts: "twoHalves" },
      { pipeClampDiameter: 4, pipeClampDiameter2: 200, pipeClampWall: 1.2, pipeClampGap: 20, pipeClampScrewSize: "M8", pipeClampParts: "onePiece" },
      { pipeClampDiameter: 4, pipeClampDiameter2: 200, pipeClampWall: 1.2, pipeClampGap: 20, pipeClampScrewSize: "M8", pipeClampParts: "twoHalves" },
      { pipeClampDiameter: 4, pipeClampDiameter2: 4, pipeClampWall: 20, pipeClampGap: 20, pipeClampScrewSize: "M3", pipeClampParts: "twoHalves", pipeClampScrewRows: 2 },
    ];

    for (const fields of cases) {
      const plan = pipeClampPlan(fields);
      const geom = pipeClampDoubleGeometry(manifold, plan);
      expect(geom).not.toBeNull();
      const m = meshStats(geom!);
      const expectedParts = plan.parts === "twoHalves" ? 2 : 1;
      expect(m.nonFinite).toBe(0);
      expect(m.openEdges).toBe(0);
      expect(m.nonManifoldEdges).toBe(0);
      expect(m.components).toBe(expectedParts);
      expect(m.signedVol).toBeGreaterThan(0);

      const pos = geom!.getAttribute("position");
      const positions = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i += 1) {
        positions[i * 3] = pos.getX(i);
        positions[i * 3 + 1] = pos.getY(i);
        positions[i * 3 + 2] = pos.getZ(i);
      }
      const indices = Uint32Array.from({ length: pos.count }, (_, i) => i);
      const bytes = exportMeshesTo3mf([{ name: "pipeClampDouble", color: "#0098c7", positions, indices }]);
      expect(bytes.length).toBeGreaterThan(100);
      expect(bytes[0]).toBe(0x50);
      expect(bytes[1]).toBe(0x4b);
      geom!.dispose();

      const part = { kind: "pipeClamp" as const, fields: { ...fields, width: plan.width, depth: plan.depth, height: plan.height } };
      const s1 = enclosurePartSolid(cad, part);
      const s2 = enclosurePartSolid(cad, part);
      try {
        expect(cad.isValid(s1)).toBe(true);
        const exactVol = cad.getVolume(s1);
        expect(Math.abs(exactVol - m.signedVol) / exactVol).toBeLessThan(0.02);
        expect(edgeSignatures(s1)).toEqual(edgeSignatures(s2));

        const step = cad.exportStep(s1);
        const re = cad.importStep(step);
        try {
          expect(cad.isValid(re)).toBe(true);
          expect(Math.abs(cad.getVolume(re) - exactVol) / exactVol).toBeLessThan(0.002);
        } finally {
          cad.release(re);
        }
      } finally {
        cad.release(s1);
        cad.release(s2);
      }
    }
  });
});
