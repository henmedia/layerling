import { describe, expect, it } from "vitest";
import { applySurfaceTexture, normalizeSurfaceTexture, surfaceTexturePositions } from "@/lib/surfaceTexture";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { surfaceTextureInput } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/** Edges that are not walked once each way: none on a closed body. */
function openEdges(p: Float64Array) {
  const key = (i: number) => `${p[i].toFixed(4)},${p[i + 1].toFixed(4)},${p[i + 2].toFixed(4)}`;
  const edges = new Map<string, number>();
  for (let t = 0; t < p.length; t += 9) {
    for (let k = 0; k < 3; k += 1) {
      const a = key(t + k * 3), b = key(t + ((k + 1) % 3) * 3);
      if (a === b) continue;
      const edge = a < b ? `${a}|${b}` : `${b}|${a}`;
      edges.set(edge, (edges.get(edge) ?? 0) + (a < b ? 1 : -1));
    }
  }
  return [...edges.values()].filter((walked) => walked !== 0).length;
}

describe("grooves and knurling round a pointed cone", () => {
  // 20 mm across and high: every triangle of its side has the tip as a corner.
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "cone")!;
  const cone = surfaceTextureInput(canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0 })));

  for (const pattern of ["grooves", "knurl"] as const) {
    for (const direction of ["inward", "outward"] as const) {
      it(`${pattern} ${direction} reaches the side, keeps the tip and stays closed`, () => {
        const result = applySurfaceTexture(cone, normalizeSurfaceTexture({ pattern, direction, profile: "pointed" }), {});
        expect(result.stats.nothing).toBe(false);
        expect(result.stats.projection).toBe("cylinder");
        const positions = surfaceTexturePositions(result);
        expect(openEdges(positions)).toBe(0);
        let apex = -Infinity, low = Infinity, high = -Infinity;
        for (let i = 0; i < positions.length; i += 3) {
          const height = positions[i + 1];
          apex = Math.max(apex, height);
          // How far a point lies off the cone's side, out or in.
          const off = (Math.hypot(positions[i], positions[i + 2]) - (20 - height) / 2) * (2 / Math.sqrt(5));
          if (height > 0.5) {
            low = Math.min(low, off);
            high = Math.max(high, off);
          }
        }
        expect(apex).toBeCloseTo(20, 3);
        expect(direction === "inward" ? low : high).toBeCloseTo(direction === "inward" ? -0.6 : 0.6, 1);
        expect(direction === "inward" ? high : low).toBeCloseTo(0, 1);
      });
    }
  }

  const sized = (width: number, height: number) => surfaceTextureInput(canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), width, depth: width, size: width, height, baseRadius: width / 2 }));

  it("reaches the side of a flat cone, whose faces lean more than 37 degrees", () => {
    for (const pattern of ["grooves", "knurl"] as const) {
      const result = applySurfaceTexture(sized(34, 10), normalizeSurfaceTexture({ pattern }), {});
      expect(result.stats.nothing).toBe(false);
      expect(openEdges(surfaceTexturePositions(result))).toBe(0);
    }
  });

  it("takes squares and triangles up to the tip of a small cone", () => {
    for (const pattern of ["squares", "triangles"] as const) {
      const result = applySurfaceTexture(sized(8, 8), normalizeSurfaceTexture({ pattern }), {});
      expect(result.stats.nothing).toBe(false);
      expect(openEdges(surfaceTexturePositions(result))).toBe(0);
    }
  });
});
