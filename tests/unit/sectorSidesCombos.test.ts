import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, splitShapeIfCrossed } from "@/lib/editorBooleans";
import { sectorProfileLoops } from "@/lib/cadProfileExtrusion";
import { createSectorGeometry } from "@/lib/sectorGeometry";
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

/*
 * Review of #2697: the cap of a polygon sector was wound triangle by triangle, and a sliver along a straight edge
 * flipped on a rounding error (open and doubled edges, the split failed). The CAD profile ignored the sides.
 */
describe("sector with sides, review round", () => {
  it("splits half-ring hexagons of many sizes into two parts", async () => {
    for (const d of [30, 50, 60, 100, 40, 20]) {
      const shape = s("half", { kind: "sector", width: d, depth: d, height: 5, sectorAngle: 180, sectorInnerDiameter: d / 2, sides: 6 } as Partial<WorkplaneShape>);
      const result = await splitShapeIfCrossed(shape, { axis: "x", normal: [1, 0, 0], position: 0 });
      expect((result as { parts: WorkplaneShape[] | null }).parts, `d=${d}`).not.toBeNull();
    }
  });

  it("the exact profile of a sector with sides is a polygon, not the circle", () => {
    const round = sectorProfileLoops(40, 40, { sectorAngle: 360, sectorInnerDiameter: 20 });
    const hex = sectorProfileLoops(40, 40, { sectorAngle: 360, sectorInnerDiameter: 20, sides: 6 });
    expect(JSON.stringify(hex)).not.toBe(JSON.stringify(round));
    expect(hex).toHaveLength(2);
    expect(hex[0].segments).toHaveLength(6);
  });

  it("closes the cap of a half-ring hexagon at every size (no open or doubled edges)", () => {
  let bad = 0;
  for (let d = 10; d <= 100; d += 2) {
    const g = createSectorGeometry({ width: d, depth: d, height: 5, sectorAngle: 180, sectorInnerDiameter: d / 2, sectorEndRadius: 0, sides: 6 } as never);
    const pos = g.getAttribute("position"); const key = (i: number) => [0, 1, 2].map((k) => Math.round(((pos as unknown as { array: Float32Array }).array[i * 3 + k]) * 1e4)).join(",");
    const m = new Map<string, number>(); const n = pos.count;
    for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e++) { const a = key(t + e), b = key(t + (e + 1) % 3); const k = a + "|" + b; const r = b + "|" + a; if (m.get(r)) m.set(r, m.get(r)! - 1); else m.set(k, (m.get(k) ?? 0) + 1); }
    if ([...m.values()].some((v) => v !== 0)) bad++;
  }
  expect(bad).toBe(0);
  });

  it("rounds the cut ends of the exact profile with true arcs, not many short lines", () => {
    const [loop] = sectorProfileLoops(40, 30, { sectorAngle: 180, sectorInnerDiameter: 16, sectorEndRadius: 2, sides: 6 });
    expect(loop.segments.filter((segment) => segment.kind === "arc")).toHaveLength(4);
    expect(loop.segments.length).toBeLessThan(20);
  });

  it("takes a side count out of range or fractional as the mesh does", () => {
    const base = { sectorAngle: 180, sectorInnerDiameter: 16, sectorEndRadius: 2 };
    [[2, 3], [3.6, 4], [100, 64], [6.7, 7]].forEach(([raw, normal]) => {
      expect(JSON.stringify(sectorProfileLoops(40, 40, { ...base, sides: raw })), `sides ${raw}`).toBe(JSON.stringify(sectorProfileLoops(40, 40, { ...base, sides: normal })));
    });
    expect(() => sectorProfileLoops(40, 40, { ...base, sides: -2 })).not.toThrow();
  });
});
