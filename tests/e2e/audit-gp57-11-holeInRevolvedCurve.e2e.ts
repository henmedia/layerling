import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { checkedFuse, checkedHoleCut } from "@/lib/cadFuzzyCut";
import { buildRevolvedSketchSolid } from "@/lib/cadSketchRevolve";
import { sketchPrimitiveGeometry } from "@/lib/sketchPrimitives";
import type { SketchProfile } from "@/types/layerling";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

/*
 * A hole in a sketch with a free curve turned about its axis (a dome, a vase). Each cut is held against what the hole and the
 * body share, and over a piece of such a wall the kernel took ten seconds for the surface and nine for the volume, which came
 * out up to a third too small. The cut then looked wrong and was tried at other sizes: 114 seconds for one hole, and 214 for a
 * group of the two to be ready for the edge tool, which waits one to three minutes.
 */

/** A dome 12 mm wide and 5 mm high: a straight side on the axis and one free curve. */
const dome: SketchProfile = {
  points: [
    { id: "a", x: 0, z: 0, mode: "corner", handleIn: { x: -8, z: 0 } },
    { id: "b", x: 0, z: 5, mode: "corner", handleOut: { x: -8, z: 5 } },
  ],
  segments: [
    { id: "s", startId: "a", endId: "b", kind: "line" },
    { id: "t", startId: "b", endId: "a", kind: "bezier" },
  ],
};

/** Volume and area of a body by a fine mesh. */
function meshed(cad: OcctKernel, shape: ShapeHandle) {
  const { positions: p, indices } = cad.tessellate(cad.copy(shape), { linearDeflection: 0.002, angularDeflection: 0.05 });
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

/** What the kernel was asked over a turned free wall; answered by the mesh, so that asking does not take minutes here. */
function askedOver(cad: OcctKernel) {
  const asked: number[] = [];
  const turned = (shape: ShapeHandle) => cad.getSubShapes(shape, "face").some((face) => cad.surfaceType(face) === "revolution");
  const area = cad.getSurfaceArea.bind(cad);
  vi.spyOn(cad, "getSurfaceArea").mockImplementation((shape) => {
    if (!turned(shape)) return area(shape);
    const held = meshed(cad, shape);
    asked.push(held.volume);
    return held.area;
  });
  const volume = cad.getVolume.bind(cad);
  vi.spyOn(cad, "getVolume").mockImplementation((shape) => {
    if (!turned(shape)) return volume(shape);
    const held = meshed(cad, shape).volume;
    asked.push(held);
    return held;
  });
  return asked;
}

describe("a hole in a turned free curve", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([3, 1, -1])("is cut without asking the kernel for a volume or a surface over that wall (hole from x = %s)", async (from) => {
    const cad = await initOffsetSidewaysKernel();
    const body = buildRevolvedSketchSolid(cad, dome, 0, 360);
    const hole = cad.translate(cad.makeBox(2, 20, 2), from, -5, -1);
    const before = meshed(cad, body).volume;
    const shared = meshed(cad, cad.common(cad.copy(body), cad.copy(hole))).volume;
    const asked = askedOver(cad);
    const cut = checkedHoleCut(cad, body, hole, (kernel, shape) => kernel.isValid(shape));
    expect(asked).toEqual([]);
    expect(shared).toBeGreaterThan(10);
    expect(Math.abs(before - meshed(cad, cut).volume - shared)).toBeLessThan(0.1);
  });

  it("is not asked about either when a part is joined to a round body (48 seconds)", async () => {
    let id = 0;
    const ellipse = sketchPrimitiveGeometry("ellipse", { x: -5, z: 0 }, (prefix) => `${prefix}${id++}`, 10, { depth: 5 }) as SketchProfile;
    const cad = await initOffsetSidewaysKernel();
    const body = buildRevolvedSketchSolid(cad, ellipse, 0, 360);
    const part = cad.translate(cad.makeBox(2, 20, 2), -1, -5, -1);
    const shared = meshed(cad, cad.common(cad.copy(body), cad.copy(part))).volume;
    const should = meshed(cad, body).volume + 80 - shared;
    const asked = askedOver(cad);
    const joined = checkedFuse(cad, body, part, (kernel, shape) => kernel.isValid(shape));
    expect(asked).toEqual([]);
    expect(Math.abs(meshed(cad, joined).volume - should)).toBeLessThan(0.1);
  });
});
