import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function makeShape(overrides: Partial<WorkplaneShape> & { id: string }): WorkplaneShape {
  const width = overrides.width ?? 20;
  const depth = overrides.depth ?? 20;
  const height = overrides.height ?? 20;
  return {
    name: overrides.id,
    kind: "box",
    color: "#3b82f6",
    hole: false,
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  } as WorkplaneShape;
}

function makeFlatOpenSheet(id: string): WorkplaneShape {
  // Two triangles forming one flat 20x20 face of a box (zero volume; hole repair caps it into a 0-volume shell).
  const base = makeShape({ id: `${id}-base`, kind: "box", width: 20, depth: 20, height: 20 });
  const mesh = meshForShape(base);
  const faces = mesh.faces.slice(0, 2);
  const positions: number[] = [];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const [a, b, c] of faces) {
    for (const idx of [a, b, c]) {
      const [vx, vy, vz] = mesh.vertices[idx]!;
      minX = Math.min(minX, vx); minY = Math.min(minY, vy); minZ = Math.min(minZ, vz);
      maxX = Math.max(maxX, vx); maxY = Math.max(maxY, vy); maxZ = Math.max(maxZ, vz);
    }
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  for (const [a, b, c] of faces) {
    for (const idx of [a, b, c]) {
      const [vx, vy, vz] = mesh.vertices[idx]!;
      positions.push(vx - cx, vy - minY, vz - cz);
    }
  }
  const w = Math.max(0.01, maxX - minX);
  const h = Math.max(0.01, maxY - minY);
  const d = Math.max(0.01, maxZ - minZ);
  return makeShape({
    id,
    kind: "mesh",
    x: cx,
    z: cz,
    elevation: minY,
    width: w,
    depth: d,
    height: h,
    importedMesh: {
      positions,
      baseWidth: w,
      baseDepth: d,
      baseHeight: h,
      triangleCount: faces.length,
      sourceFormat: "stl",
    },
  });
}

describe("audit gp48-49: degenerate zero-volume repaired sheets are not reported as consumed", () => {
  it("does not report consumed=true when a hole is flush with or only grazes a zero-volume open sheet", async () => {
    const sheet = makeFlatOpenSheet("open-sheet");
    const flushHole = makeShape({ id: "flush-hole", kind: "box", hole: true, width: 10, depth: 20, height: 20, x: 15, z: 0, elevation: 0 });
    const cornerHole = makeShape({ id: "corner-hole", kind: "box", hole: true, width: 12, depth: 12, height: 24, x: 10, z: 10, elevation: -2 });

    const flushRes = await buildGroupedShapeFromSelection([sheet, flushHole], 200_000);
    expect(flushRes.group).toBeNull();
    expect(flushRes.consumed).toBe(false);

    const cornerRes = await buildGroupedShapeFromSelection([sheet, cornerHole], 200_000);
    expect(cornerRes.group).toBeNull();
    expect(cornerRes.consumed).toBe(false);
  });

  it("still reports consumed=true when a hole truly consumes a positive-volume solid", async () => {
    const solid = makeShape({ id: "solid-cyl", kind: "cylinder", width: 20, depth: 20, height: 20 });
    const engulfingHole = makeShape({ id: "big-hole", kind: "box", hole: true, width: 40, depth: 40, height: 40, elevation: -10 });

    const res = await buildGroupedShapeFromSelection([solid, engulfingHole], 200_000);
    expect(res.group).toBeNull();
    expect(res.consumed).toBe(true);
  });
});
