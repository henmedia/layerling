// @vitest-environment node
import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  buildGroupedShapeFromSelection,
  groupedShape,
  manifoldFromMeshData,
  shapeToManifoldSolid,
} from "@/lib/editorBooleans";
import { coloredSolid } from "@/lib/colorsThroughCuts";
import { runColors } from "@/lib/pieceOfPaintedBody";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase, transformMesh } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { unionSplitManifoldComponents } from "@/lib/manifoldSplit";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { paintStrokeAt, paintedWorldMesh } from "@/lib/paintMesh";
import { drawnMeshVolume } from "@/lib/touchingShells";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type Block = [number, number, number, number, number, number];

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const makeShape = (
  id: string,
  kind: string,
  width: number,
  depth: number,
  height: number,
  x: number,
  z: number,
  elevation: number,
  more: Partial<WorkplaneShape> = {},
) =>
  canonicalizeShape({
    id,
    name: id,
    kind,
    color: "#ff0000",
    x,
    z,
    elevation,
    size: width,
    width,
    depth,
    height,
    rotation: 0,
    ...more,
  } as WorkplaneShape);

function frameOf(body: WorkplaneShape) {
  const [o, x, y, z] = transformMesh(
    { name: "frame", vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], faces: [] },
    body,
  ).vertices.map((point) => new THREE.Vector3(...point));
  return new THREE.Matrix4().makeBasis(x.sub(o), y.sub(o), z.sub(o)).setPosition(o);
}

function buildScene(seed: number) {
  const next = seeded(seed);
  const between = (low: number, high: number) => Math.round((low + next() * (high - low)) * 10) / 10;
  let blocks: Block[] = [[0, 0, 0, between(20, 60), between(10, 40), between(20, 60)]];
  const wanted = 2 + Math.floor(next() * 12);
  for (let round = 0; round < 60 && blocks.length < wanted; round += 1) {
    const index = Math.floor(next() * blocks.length);
    const block = blocks[index];
    const axis = Math.floor(next() * 3);
    const length = block[axis + 3] - block[axis];
    if (length < 4) continue;
    const at = Math.round((block[axis] + length * (0.25 + next() * 0.5)) * 10) / 10;
    const left = [...block] as Block;
    const right = [...block] as Block;
    left[axis + 3] = at;
    right[axis] = at;
    blocks.splice(index, 1, left, right);
  }
  blocks = blocks.filter((_block, index) => index < 2 || next() > 0.2);
  const parts = blocks.map((b, i) =>
    makeShape(`p${i}`, "box", b[3] - b[0], b[5] - b[2], b[4] - b[1], (b[0] + b[3]) / 2 - 20, (b[2] + b[5]) / 2 - 20, b[1]),
  );
  if (next() < 0.4) {
    const b = blocks[0];
    const top = blocks.filter((o) => o[1] >= b[4] - 1e-9).length === 0;
    const w = Math.min(b[3] - b[0], b[5] - b[2]) * 0.6;
    if (top && w > 2) {
      parts.push(makeShape("cyl", "cylinder", w, w, 6, (b[0] + b[3]) / 2 - 20, (b[2] + b[5]) / 2 - 20, b[4], { sides: 24 }));
    }
  }
  const mode = seed % 3;
  const turn = {
    rotation: Math.round(next() * 359),
    rotationX: mode === 1 ? Math.round(next() * 80 - 40) : 0,
    rotationZ: mode === 1 && next() < 0.7 ? Math.round(next() * 80 - 40) : 0,
  };
  const plain = canonicalizeShape({ ...groupedShape(parts)!, ...(next() < 0.5 ? { groupOperation: "bundle" as const } : {}) });
  let selection: WorkplaneShape[];
  let meshes: ReturnType<typeof meshForShape>[];
  if (mode < 2) {
    const group = canonicalizeShape({ ...plain, ...turn });
    selection = [group];
    const matrix = frameOf(group).multiply(frameOf({ ...group, rotation: 0, rotationX: 0, rotationZ: 0 }).invert());
    meshes = parts.map((part) => {
      const mesh = meshForShape(part);
      return { ...mesh, vertices: mesh.vertices.map((v) => new THREE.Vector3(...v).applyMatrix4(matrix).toArray() as [number, number, number]) };
    });
  } else {
    const angle = (turn.rotation * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    selection = parts.map((part) =>
      canonicalizeShape({ ...part, x: part.x * cos + part.z * sin, z: -part.x * sin + part.z * cos, rotation: turn.rotation }),
    );
    meshes = selection.map((part) => meshForShape(part));
  }
  const box = new THREE.Box3();
  meshes.forEach((mesh) => mesh.vertices.forEach((v) => box.expandByPoint(new THREE.Vector3(...v))));
  const mid = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const cutter = (id: string) => {
    const w = between(2, 10);
    const d = between(2, 10);
    const up = next() < 0.6;
    const kind = next() < 0.2 ? "cylinder" : "box";
    const far = next() < 0.25;
    return makeShape(
      id,
      kind,
      w,
      kind === "cylinder" ? w : d,
      up ? size.y + 20 : between(4, 20),
      far ? (id === "h1" ? 300 : 340) : mid.x + (next() - 0.5) * size.x * 0.7,
      mid.z + (next() - 0.5) * size.z * 0.7,
      up ? box.min.y - 10 : mid.y,
      { rotation: next() < 0.5 ? turn.rotation : Math.round(next() * 359), sides: 24, hole: !far },
    );
  };
  return { selection, meshes, c1: cutter("h1"), c2: cutter("h2") };
}

beforeAll(() => {
  setManifoldAssetBase(`${pathToFileURL(path.resolve("apps/web/public")).href}/`);
});

describe("Audit gp56-10: turned touching groups keep volume through union and second cut", () => {
  it.each([317, 2195, 4138, 5539, 5642])("preserves volume on scene %i across both cuts", async (seed) => {
    const rt = await getManifoldRuntime();
    rememberManifoldRuntime(rt);
    const { selection, meshes, c1, c2 } = buildScene(seed);
    const free: Array<{ delete?: () => void }> = [];
    try {
      const solids = meshes.map((m) => manifoldFromMeshData(rt, m));
      const k1 = manifoldFromMeshData(rt, meshForShape({ ...c1, hole: false }));
      const k2 = manifoldFromMeshData(rt, meshForShape({ ...c2, hole: false }));
      free.push(...solids, k1, k2);
      const common = (ks: typeof solids) =>
        solids.reduce((sum, s) => {
          let at = s;
          for (const k of ks) {
            at = rt.Manifold.intersection(at, k);
            free.push(at);
          }
          return sum + at.volume();
        }, 0);
      const all = solids.reduce((sum, s) => sum + s.volume(), 0);
      const e1 = all + (c1.hole ? -common([k1]) : k1.volume());
      const both = c2.hole && c1.hole ? common([k1, k2]) : 0;
      let e2 = e1 + (c2.hole ? -common([k2]) + both : k2.volume());
      if (!c1.hole && !c2.hole) {
        const q = rt.Manifold.intersection(k1, k2);
        free.push(q);
        e2 -= q.volume();
      }

      const g1 = await buildGroupedShapeFromSelection([...selection, c1], 500_000);
      expect(g1.group).toBeTruthy();
      const s1 = manifoldFromMeshData(rt, meshForShape(g1.group!));
      const norm1 = unionSplitManifoldComponents(rt, s1);
      free.push(s1, ...norm1.created);
      expect(norm1.solid).toBeTruthy();
      expect(Math.abs(norm1.solid!.volume() - s1.volume())).toBeLessThan(0.5);

      const g2 = await buildGroupedShapeFromSelection([canonicalizeShape(g1.group!), c2], 500_000);
      expect(g2.group).toBeTruthy();
      const m2 = meshForShape(g2.group!);
      const s2 = manifoldFromMeshData(rt, m2);
      free.push(s2);
      // Allow up to 2 mm³ for deliberate 0.001 mm cutter padding on cut faces; previously errors were 5..1218 mm³.
      expect(Math.abs(drawnMeshVolume(m2) - e2)).toBeLessThan(2.0);
      expect(Math.abs(s2.volume() - e2)).toBeLessThan(2.0);
    } finally {
      new Set(free).forEach((item) => item.delete?.());
    }
  });

  it("keeps the colour of every face where the shells are joined again (GP56-11)", async () => {
    const rt = await getManifoldRuntime();
    rememberManifoldRuntime(rt);
    const { selection, c1 } = buildScene(317);
    const g1 = await buildGroupedShapeFromSelection([...selection, c1], 500_000);
    const mesh = meshForShape(g1.group!);
    const colors = mesh.faces.map((_, index) => (index % 2 ? "#00ff00" : "#0000ff"));
    const free: Array<{ delete?: () => void }> = [];
    try {
      const runs = new Map<number, string>();
      const solid = coloredSolid(rt, { mesh, colors }, runs, free as never[])!;
      const plain = rt.Manifold.union(solid.decompose());
      const joined = unionSplitManifoldComponents(rt, solid);
      free.push(plain, ...joined.created);
      // The plain join is off here, so this is the second one.
      expect(Math.abs(joined.solid!.volume() - plain.volume())).toBeGreaterThan(5);
      const read = joined.solid!.getMesh();
      const known = runColors(read, runs);
      expect(known.length).toBeGreaterThan(100);
      expect(known.filter((color) => !color)).toEqual([]);
      expect(new Set(known).size).toBe(2);
    } finally {
      new Set(free).forEach((item) => item.delete?.());
    }
  });

  it("keeps real 0.001 mm and 0.05 mm gaps separate and preserves internal cavities and paint", async () => {
    const rt = await getManifoldRuntime();
    rememberManifoldRuntime(rt);
    const free: Array<{ delete?: () => void }> = [];
    try {
      for (const gap of [0.001, 0.05]) {
        const a = makeShape("a", "box", 12, 12, 12, -6 - gap / 2, 0, 0);
        const b = makeShape("b", "box", 12, 12, 12, 6 + gap / 2, 0, 0);
        const group = canonicalizeShape({ ...groupedShape([a, b])!, rotation: 37, rotationX: 19, rotationZ: -11 });
        const solid = shapeToManifoldSolid(rt, group, free as never[], true);
        const comps = solid.decompose();
        free.push(...comps);
        expect(comps.length).toBe(2);
        expect(Math.abs(solid.volume() - 3456)).toBeLessThan(0.05);
      }

      // Internal cavity with loose body inside
      const outer = rt.Manifold.cube([20, 20, 20], true);
      const cav = rt.Manifold.cube([12, 12, 12], true);
      const hollow = outer.subtract(cav);
      const inner = rt.Manifold.cube([6, 6, 6], true);
      const combined = rt.Manifold.compose([hollow, inner]).rotate([23, 41, -17]);
      free.push(outer, cav, hollow, inner, combined);
      const norm = unionSplitManifoldComponents(rt, combined);
      free.push(...norm.created);
      expect(norm.solid).toBeTruthy();
      expect(Math.abs(norm.solid!.volume() - (8000 - 1728 + 216))).toBeLessThan(0.1);

      // Painted rotated group keeps paint after grouping
      const a = makeShape("pa", "box", 16, 16, 16, -8, 0, 0, { color: "#ff0000" });
      const b = makeShape("pb", "box", 16, 16, 16, 8, 0, 0, { color: "#0000ff" });
      const g0 = canonicalizeShape({ ...groupedShape([a, b])!, rotation: 37 });
      const h1 = makeShape("ph", "box", 4, 4, 30, 0, 0, -5, { hole: true, rotation: 15 });
      const g1 = await buildGroupedShapeFromSelection([g0, h1], 500_000);
      expect(g1.group).toBeTruthy();
      const stroke = paintStrokeAt(g1.group!, { x: 6, y: 16, z: 0 }, { x: 0, y: 1, z: 0 }, { ...DEFAULT_PAINT_TOOL, mode: "circle", color: "#00ff00", diameter: 6 });
      expect(stroke).toBeTruthy();
      const painted = canonicalizeShape({ ...g1.group!, paint: [stroke!] });
      const paintedMesh = paintedWorldMesh(painted);
      expect(paintedMesh).toBeTruthy();
      expect(new Set(paintedMesh!.faceColors).size).toBeGreaterThanOrEqual(2);
    } finally {
      new Set(free).forEach((item) => item.delete?.());
    }
  });
});
