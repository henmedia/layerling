import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { exactOfferFits } from "@/lib/exactOfferCheck";
import { segmentMesh, weldMesh } from "@/lib/meshSurfaceSegments";

/* Make exact, offered after an import, for a plate whose holes taper by a quarter of a degree (a drafted part from an STL). */

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  // A slow machine runs out of the five seconds: the clock stands still, so the answer rests on the mesh alone.
  vi.spyOn(Date, "now").mockReturnValue(1_000_000);
});

const cone = (radius: number, height: number, degrees: number, sides: number) => runtime.Manifold.cylinder(height, radius, radius - height * Math.tan((degrees * Math.PI) / 180), sides);
function onGrid(count: number, make: () => Manifold) {
  return Array.from({ length: count * count }, (_, i) => make().translate([(i % count) * 12, Math.floor(i / count) * 12, 0]));
}
const slab = (count: number, height: number, z: number) => runtime.Manifold.cube([count * 12, count * 12, height]).translate([-6, -6, z]);
const holes = (count: number, degrees: number, sides: number) => soup(runtime.Manifold.difference([slab(count, 10, 0), ...onGrid(count, () => cone(4.05, 12, degrees, sides).translate([0, 0, -1]))]));
const posts = (count: number, degrees: number, sides: number) => soup(runtime.Manifold.union([slab(count, 3, -3), ...onGrid(count, () => cone(4, 15, degrees, sides))]));
function soup(body: Manifold) {
  const { vertProperties, triVerts } = body.getMesh();
  return Float32Array.from([...triVerts].flatMap((v) => [vertProperties[v * 3], vertProperties[v * 3 + 1], vertProperties[v * 3 + 2]]));
}

describe("the offer of Make exact on slightly tapered holes", () => {
  it("is made for finely meshed ones, as for straight ones", { timeout: 60000 }, () => {
    expect(exactOfferFits(holes(3, 0, 480))).toBe(true);
    expect(exactOfferFits(holes(3, 0.25, 480))).toBe(true);
    expect(exactOfferFits(holes(3, 0.1, 480))).toBe(true);
  });

  it("is not made where the exact body would be no lighter", { timeout: 60000 }, () => {
    expect(exactOfferFits(holes(4, 0.25, 128))).toBe(false);
  });

  // More than half of it is in doubt at first, and Make exact refuses it as free-form.
  it("is not made where Make exact refuses the mesh", { timeout: 60000 }, () => {
    expect(exactOfferFits(posts(3, 0.25, 480))).toBe(false);
  });

  it("finds the same faces while it looks out for them", { timeout: 60000 }, () => {
    for (const positions of [holes(2, 0, 96), holes(2, 0.25, 96), posts(2, 0.4, 96)]) {
      const mesh = weldMesh(positions);
      const [plain, noted] = [segmentMesh(mesh)!, segmentMesh(mesh, { noteSlightCones: true })!];
      expect(noted.regions).toEqual(plain.regions);
      expect(plain.slightConeSeen).toBeUndefined();
    }
  });
});
