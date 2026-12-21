import { describe, expect, it } from "vitest";
import { segmentMesh, weldMesh } from "@/lib/meshSurfaceSegments";

/**
 * A closed cylinder of radius `r`, split horizontally at `y = splitY` into two bands:
 * a short band `[0, splitY]` and a tall band `[splitY, height]`. Both bands share the
 * exact same cylinder surface (`r`), but the tall band's triangles have larger area.
 *
 * When `segmentMesh` seeds on the tall band, both `cylinder` and `sphere` fit the
 * 2-ring band and hit the 300-triangle trial limit (`full = true`). Because `cylinder`
 * expands across `y = splitY` into the shorter band's smaller triangles, its partial
 * area at 300 triangles is smaller than `sphere`'s. Filtering out `full` contenders
 * by partial area eliminated `cylinder` and turned the cylinder wall into a bulging
 * sphere (+0.636 mm on a 50 mm bayonet lid).
 */
function twoBandCylinderMesh(r: number, splitY: number, height: number, sides: number) {
  const positions: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...b, ...c);
  };
  const ring = (y: number, i: number): [number, number, number] => {
    const a = (i % sides) * ((2 * Math.PI) / sides);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  const bottomCenter: [number, number, number] = [0, 0, 0];
  const topCenter: [number, number, number] = [0, height, 0];
  for (let i = 0; i < sides; i += 1) {
    const b0 = ring(0, i), b1 = ring(0, i + 1);
    const m0 = ring(splitY, i), m1 = ring(splitY, i + 1);
    const t0 = ring(height, i), t1 = ring(height, i + 1);
    // Lower band [0, splitY]
    pushTri(b0, m0, b1);
    pushTri(b1, m0, m1);
    // Upper band [splitY, height]
    pushTri(m0, t0, m1);
    pushTri(m1, t0, t1);
    // Bottom cap (normal -Y)
    pushTri(bottomCenter, b0, b1);
    // Top cap (normal +Y)
    pushTri(topCenter, t1, t0);
  }
  return weldMesh(new Float64Array(positions));
}

describe("segmentMesh keeps full contenders across trial limits (Audit gp8-02)", () => {
  it("fits a cylinder, not a bulging sphere, to a two-band cylinder wall", () => {
    const welded = twoBandCylinderMesh(25, 2, 10, 316);
    const seg = segmentMesh(welded, { tolerance: 0.002 });
    expect(seg).not.toBeNull();
    const curved = seg!.regions.filter((r) => r.surface.kind !== "plane");
    expect(curved.map((r) => r.surface.kind)).toEqual(["cylinder"]);
    const cyl = curved[0].surface;
    if (cyl.kind === "cylinder") {
      expect(cyl.radius).toBeCloseTo(25, 3);
    }
  });
});
