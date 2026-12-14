import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, splitShapeIfCrossed } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2687: a sector with sides goes through what every body goes through - the mesh export and the
 * boolean cut use the polygons, a hole made of it cuts a polygon, a split keeps the corners.
 */

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function s(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, locked: false, hidden: false, ...extra } as unknown as WorkplaneShape;
}

function volume(shape: WorkplaneShape | null | undefined) {
  if (!shape) return Number.NaN;
  const mesh = meshForShape(shape);
  let total = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const [a, b, c] = [mesh.vertices[ia], mesh.vertices[ib], mesh.vertices[ic]];
    total += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(total);
}

const hexRing = (outer: number, inner: number, height: number) => ((3 * Math.sqrt(3)) / 2) * (outer * outer - inner * inner) * height;
const sector = (id: string, extra: Partial<WorkplaneShape> = {}) =>
  s(id, { kind: "sector", width: 40, depth: 40, height: 5, size: 40, sectorAngle: 360, sectorInnerDiameter: 20, sides: 6, ...extra });

describe("a sector with sides in the editor's operations (Discussion #2687)", () => {
  it("builds the mesh the exports and cuts use from the polygons", () => {
    expect(volume(sector("a"))).toBeCloseTo(hexRing(20, 10, 5), 1);
    expect(volume(sector("b", { sides: undefined }))).toBeCloseTo(Math.PI * (400 - 100) * 5, -1);
  });

  it("cuts a hexagon hole when set as a hole and grouped with a plate", async () => {
    const plate = s("plate", { width: 60, depth: 60, height: 5, size: 60 });
    const hole = sector("hole", { sectorInnerDiameter: 0, hole: true });
    const built = (await buildGroupedShapeFromSelection([plate, hole], 1_000_000)).group;
    expect(built).toBeTruthy();
    expect(volume(built)).toBeCloseTo(60 * 60 * 5 - ((3 * Math.sqrt(3)) / 2) * 400 * 5, -1);
  });

  it("splits through the middle into two halves of the hexagon ring", async () => {
    const result = await splitShapeIfCrossed(sector("split"), { axis: "x", normal: [1, 0, 0], position: 0 });
    const pieces = (result as { parts: WorkplaneShape[] | null }).parts!;
    expect(pieces).toHaveLength(2);
    pieces.forEach((piece) => expect(volume(piece)).toBeCloseTo(hexRing(20, 10, 5) / 2, -1));
  });
});
