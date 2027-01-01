import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { offsetSolid, offsetSolidSideways, shellSolid } from "@/lib/cadShell";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

/*
 * A second step on a body with a free wall moved by an earlier one. The kernel takes half a minute and more for each volume,
 * area or middle over such a wall, and seconds for a precise box of one written out: hollowing a grown block waited for
 * minutes. The steps measure by meshes there, and the kernel is not asked.
 */

/** An upright block, 40 x 30 x 30 mm, whose back wall is a free curve, grown by 2 mm with sharp corners. */
function grownBlock(cad: OcctKernel) {
  const wall = cad.makeBSplineEdge([-20, 0, 15, -8, 0, 24, 8, 0, 8, 20, 0, 15], [], [0, 1], [4, 4], 3);
  const line = (a: [number, number], b: [number, number]) => cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
  const outline = cad.makeWire([wall, line([20, 15], [20, -15]), line([20, -15], [-20, -15]), line([-20, -15], [-20, 15])]);
  return offsetSolid(cad, cad.extrude(cad.makeFace(outline), 0, 30, 0), 2, false, "sharp");
}

/** Volume and area of a body by its mesh. */
function meshed(cad: OcctKernel, shape: ShapeHandle) {
  const { positions: p, indices } = cad.tessellate(cad.copy(shape), { linearDeflection: 0.01, angularDeflection: 0.1 });
  let volume = 0;
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    volume += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
    const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return { volume: Math.abs(volume) / 6, area };
}

/** What the kernel was asked over a slow wall; answered by the mesh, so that a step that does ask does not take minutes here. */
function askedOver(cad: OcctKernel, slow: (shape: ShapeHandle) => boolean) {
  const asked: string[] = [];
  const volume = cad.getVolume.bind(cad);
  vi.spyOn(cad, "getVolume").mockImplementation((shape) => (slow(shape) ? (asked.push("volume"), meshed(cad, shape).volume) : volume(shape)));
  const area = cad.getSurfaceArea.bind(cad);
  vi.spyOn(cad, "getSurfaceArea").mockImplementation((shape) => (slow(shape) ? (asked.push("area"), meshed(cad, shape).area) : area(shape)));
  const middle = cad.getSurfaceCenterOfMass.bind(cad);
  vi.spyOn(cad, "getSurfaceCenterOfMass").mockImplementation((face) => {
    if (!slow(face)) return middle(face);
    asked.push("middle");
    const box = cad.getBoundingBox(face, false);
    return { x: (box.xmin + box.xmax) / 2, y: (box.ymin + box.ymax) / 2, z: (box.zmin + box.zmax) / 2 };
  });
  return asked;
}

const hasMoved = (cad: OcctKernel) => (shape: ShapeHandle) => cad.getSubShapes(shape, "face").some((face) => cad.surfaceType(face) === "offset");

describe("a second step on a body with a moved free wall", () => {
  afterEach(() => vi.restoreAllMocks());

  it("hollows it without asking the kernel over that wall", async () => {
    const cad = await initOffsetSidewaysKernel();
    const body = grownBlock(cad);
    const asked = askedOver(cad, hasMoved(cad));
    const hollow = shellSolid(cad, body, 1, ["top"], "round");
    expect(asked).toEqual([]);
    expect(cad.isValid(hollow)).toBe(true);
    // The walls and the floor of 1 mm, as the kernel's own figures gave them after minutes.
    expect(Math.abs(meshed(cad, hollow).volume - 6613)).toBeLessThan(10);
  });

  it("says without that wait that it can neither be hollowed nor slimmed with a hole in its floor", async () => {
    const cad = await initOffsetSidewaysKernel();
    const body = cad.cut(grownBlock(cad), cad.makeBoxFromCorners({ x: -2, y: -3, z: -2 }, { x: 3, y: 7, z: 3 }));
    const asked = askedOver(cad, hasMoved(cad));
    expect(() => shellSolid(cad, body, 1, ["top"], "round")).toThrow();
    expect(asked).toEqual([]);
    expect(() => offsetSolidSideways(cad, body, 1, true, "round")).toThrow();
    expect(asked).toEqual([]);
  });

  it("says at once that it cannot be grown a second time", async () => {
    const cad = await initOffsetSidewaysKernel();
    const body = grownBlock(cad);
    const asked = askedOver(cad, hasMoved(cad));
    expect(() => offsetSolid(cad, body, 1, false, "round")).toThrow();
    expect(() => offsetSolidSideways(cad, body, 1, false, "round")).toThrow();
    expect(asked).toEqual([]);
  });
});
