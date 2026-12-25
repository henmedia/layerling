import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import type { CadModifierMeshPart } from "@/lib/cadModifierTypes";
import { shellSolid, TOO_THICK_MESSAGE } from "@/lib/cadShell";

/*
 * gp33-115: a cylinder with a rounded rim, hollowed with both ends open and a wall thicker than the rounding, came back
 * with one end shut by a skin of no thickness, and the kernel called it valid. Bodies from a file were refused as too
 * thick instead, or came back shut as well.
 */

function occtDirectory() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}

type Profile = [number, number][];
const CYLINDER: Profile = [[0, 0], [20, 0], [20, 24], [0, 24]];
const TUBE: Profile = [[6, 0], [10, 0], [10, 24], [6, 24]];
const SHAFT: Profile = [[0, 0], [20, 0], [20, 10], [12, 10], [12, 24], [0, 24]];
const UP = { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } };

/** A profile (radius, height) turned round an upright axis in `sides` steps, as a file with 32-bit numbers has it. */
function meshOf(profile: Profile, sides: number, degrees: number, x = 10, z = -10): CadModifierMeshPart {
  const positions: number[] = [];
  const indices: number[] = [];
  const rows = profile.map(([r, y]) => Array.from({ length: sides }, (_, i) => {
    if (r === 0 && i > 0) return positions.length / 3 - 1;
    const a = (2 * Math.PI * i) / sides + (degrees * Math.PI) / 180;
    positions.push(r * Math.cos(a) + x, y, r * Math.sin(a) + z);
    return positions.length / 3 - 1;
  }));
  for (let k = 0; k + 1 < rows.length; k += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const [a, b] = [rows[k], rows[k + 1]];
    for (const face of [[a[i], b[i], b[j]], [a[i], b[j], a[j]]]) if (new Set(face).size === 3) indices.push(...face);
  }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices), hole: false };
}

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init({ wasm: join(occtDirectory(), "occt-wasm.wasm") });
});

const single = (shape: ShapeHandle) => (cad.isSolid(shape) ? shape : cad.getSubShapes(shape, "solid")[0]);
const imported = (...args: Parameters<typeof meshOf>) => {
  const part = meshOf(...args);
  return exactSolidFromMesh(cad, part.positions!, part.indices!, { exactEdges: true })!.solid;
};
/** The same body from the kernel itself. */
const native = (profile: Profile) => {
  const at = ([r, y]: [number, number]) => ({ x: r, y, z: 0 });
  const wire = cad.makeWire(profile.map((p, i) => cad.makeLineEdge(at(p), at(profile[(i + 1) % profile.length]))));
  return cad.translate(cad.revolve(cad.makeFace(wire), UP, 2 * Math.PI), 10, 0, -10);
};
const rounded = (solid: ShapeHandle, levels: number[], size: number) => single(cad.fillet(solid, cad.getSubShapes(solid, "edge").filter((edge) => {
  if (cad.curveType(edge) !== "circle") return false;
  const { first, last } = cad.curveParameters(edge);
  const heights = [0, 0.5, 1].map((share) => cad.curvePointAtParam(edge, first + (last - first) * share).y);
  return levels.some((level) => heights.every((y) => Math.abs(y - level) < 1e-3));
}), size));

/** How much of the vertical through the body's middle, and of one halfway to the wall, is solid. */
function solidOnTheWayThrough(body: ShapeHandle, x: number) {
  return cad.getVolume(cad.common(body, cad.translate(cad.makeBox(0.1, 40, 0.1), x, -5, -10.05))) / 0.01;
}

/** The area of all triangles the body is drawn with: skin folded over itself is in it more than once. */
function drawnArea(body: ShapeHandle) {
  const { positions: p, indices } = cad.meshShape(cad.copy(body), { linearDeflection: 0.01, angularDeflection: 0.1 });
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((axis) => p[indices[i + k] * 3 + axis]));
    const [u, v] = [b, c].map((point) => point.map((value, axis) => value - a[axis]));
    area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return area;
}

describe("gp33-115: a cylinder with a rounded rim open at both ends", () => {
  it.each([
    ["the kernel's own body", () => native(CYLINDER), [24]],
    ["a body from a file, 48 sides, turned", () => imported(CYLINDER, 48, 17), [24]],
    ["a body from a file, 64 sides", () => imported(CYLINDER, 64, 0), [24]],
    ["a body from a file, both rims rounded", () => imported(CYLINDER, 64, 0), [0, 24]],
  ] as const)("%s: the wall may be thicker than the rounding", (_, make, levels) => {
    const solid = rounded(make(), [...levels], 1);
    for (const wall of [1.5, 2.5]) {
      const body = shellSolid(cad, solid, wall, "top-bottom");
      expect(cad.isValid(body)).toBe(true);
      expect(cad.subShapeCount(body, "shell")).toBe(1);
      for (const x of [9.95, 18]) expect(solidOnTheWayThrough(body, x)).toBeLessThan(1e-6);
      // A tube of that wall, less what the rounding takes; next to a rounding the wall may be a little thicker than the bare tube's, as with one end open.
      const tube = Math.PI * (20 ** 2 - (20 - wall) ** 2) * 24 - (cad.getVolume(native(CYLINDER)) - cad.getVolume(solid));
      expect(cad.getVolume(body) - tube).toBeGreaterThan(-0.05);
      expect(cad.getVolume(body) - tube).toBeLessThan(tube * 0.06);
    }
  });

  it("open at the top only, with both rims rounded, comes out as open at the bottom does", () => {
    const solid = rounded(imported(CYLINDER, 64, 0), [0, 24], 1);
    for (const wall of [1.5, 2.5]) expect(Math.abs(cad.getVolume(shellSolid(cad, solid, wall, "top")) - cad.getVolume(shellSolid(cad, solid, wall, "bottom")))).toBeLessThan(1e-2);
  });

  // The thick solid turned the roundings inside out there and called that valid: the drawn body had half as much skin again.
  it.each([
    ["a tube", () => native(TUBE), 24],
    ["a stepped shaft from a file", () => imported(SHAFT, 64, 0), 24],
  ] as const)("%s with its top rim rounded, open at the bottom: the walls run through nothing", (_, make, top) => {
    const solid = rounded(make(), [top], 1);
    const body = shellSolid(cad, solid, 1.5, "bottom");
    expect(cad.isValid(body)).toBe(true);
    expect(cad.subShapeCount(body, "shell")).toBe(1);
    expect(drawnArea(body) / cad.getSurfaceArea(body)).toBeCloseTo(1, 2);
    expect(cad.getVolume(body)).toBeLessThan(cad.getVolume(shellSolid(cad, solid, 1.5, "none")));
  });

  it("a wall wider than the neck of a body leaves no pit at its end, but is refused", () => {
    const solid = native([[0, 0], [3.3, 0], [1.7, 1.6], [1.7, 4.4], [3.3, 6], [0, 6]]);
    expect(() => shellSolid(cad, solid, 2, "bottom")).toThrow(TOO_THICK_MESSAGE);
    expect(cad.isValid(shellSolid(cad, solid, 1, "bottom"))).toBe(true);
  });
  it("a wall as thick as the body is still refused", () => {
    expect(() => shellSolid(cad, rounded(imported(CYLINDER, 64, 0), [24], 1), 20.5, "top-bottom")).toThrow(TOO_THICK_MESSAGE);
  });
});
