import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { shellSolid, TOO_THICK_MESSAGE } from "@/lib/cadShell";

/*
 * gp33-115: a cylinder with a rounded rim, hollowed with both ends open and a wall thicker than the rounding, came back
 * with one end shut by a skin of no thickness, and the kernel called it valid. Bodies from a file were refused as too
 * thick instead, or came back shut as well.
 */

function occtDirectory() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDirectory()).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDirectory(), "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Profile = [number, number][];
const CYLINDER: Profile = [[0, 0], [20, 0], [20, 24], [0, 24]];
const TUBE: Profile = [[6, 0], [10, 0], [10, 24], [6, 24]];
const WIDE: Profile = [[12, 0], [20, 0], [20, 24], [12, 24]];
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
const rims = (solid: ShapeHandle, levels: number[]) => cad.getSubShapes(solid, "edge").filter((edge) => {
  if (cad.curveType(edge) !== "circle") return false;
  const { first, last } = cad.curveParameters(edge);
  const heights = [0, 0.5, 1].map((share) => cad.curvePointAtParam(edge, first + (last - first) * share).y);
  return levels.some((level) => heights.every((y) => Math.abs(y - level) < 1e-3));
});
const rounded = (solid: ShapeHandle, levels: number[], size: number) => single(cad.fillet(solid, rims(solid, levels), size));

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

  it("a chamfered tube from a file with a wall it has no room for is called too thick, not impossible to hollow", async () => {
    type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
    const replies: CadModifierWorkerResponse[] = [];
    const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
    vi.stubGlobal("self", self);
    await import("@/workers/cadModifier.worker");
    let requestId = 0;
    const ask = async (request: object) => {
      requestId += 1;
      replies.length = 0;
      await self.onmessage!({ data: { ...request, requestId } as CadModifierWorkerRequest });
      const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === requestId);
      if (!reply || reply.type === "error") throw new Error(reply?.type === "error" ? reply.message : "no reply");
      return reply;
    };
    const ready = await ask({ type: "prepare", parts: [meshOf([...WIDE, WIDE[0]], 64, 0, 0, 0)], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error("not ready");
    const top = ready.edges.filter((edge) => edge.points.every((value, i) => i % 3 !== 1 || Math.abs(value - 24) < 1e-3)).map((edge) => edge.id);
    const chamfer = await ask({ type: "preview", kind: "chamfer", edgeIds: top, amount: 0.5, quality: "standard", chamferAngle: 45 });
    if (chamfer.type !== "preview") throw new Error("no chamfer");
    await ask({ type: "prepare", parts: [{ brep: chamfer.brep, hole: false }], sharpAngle: 25 });
    for (const shellOpenings of ["bottom", "top-bottom"]) {
      await expect(ask({ type: "preview", kind: "shell", edgeIds: [], amount: 4, quality: "standard", chamferAngle: 45, shellOpenings })).rejects.toThrow(TOO_THICK_MESSAGE);
    }
  });

  it.each([
    ["the kernel's own tube", () => native(WIDE)],
    ["a tube from a file", () => imported([...WIDE, WIDE[0]], 64, 0)],
    ["a tube from a coarse file", () => imported([...WIDE, WIDE[0]], 24, 0)],
  ] as const)("%s closed all round is refused once two walls fill it, and hollowed just before", (_, make) => {
    const tube = make();
    for (const wall of [4.01, 4.5, 7]) expect(() => shellSolid(cad, tube, wall, "none"), `${wall}`).toThrow(TOO_THICK_MESSAGE);
    const thin = shellSolid(cad, tube, 3.8, "none");
    expect(cad.isValid(thin)).toBe(true);
    expect(cad.subShapeCount(thin, "shell")).toBe(2);
    expect(cad.getVolume(tube) - cad.getVolume(thin)).toBeGreaterThan(400);
  });

  it("two walls that fill a tube exactly leave no splinters", () => {
    expect(() => shellSolid(cad, native(WIDE), 4, "none")).toThrow(TOO_THICK_MESSAGE);
    expect(() => shellSolid(cad, imported([...WIDE, WIDE[0]], 64, 0), 4, "none")).toThrow(TOO_THICK_MESSAGE);
  });

  it("a cavity stays, however small, where there is room for it", () => {
    const slim = shellSolid(cad, native(WIDE), 3.999, "none");
    expect(cad.subShapeCount(slim, "shell")).toBe(2);
    const block = cad.makeBox(30, 12, 30);
    const frame = single(cad.cut(block, cad.translate(cad.makeBox(14, 12, 14), 8, 0, 8)));
    const corners = shellSolid(cad, frame, 4.1, "none");
    // Two walls fill its sides, but not its corners.
    expect(cad.subShapeCount(corners, "shell")).toBe(5);
    expect(cad.isValid(corners)).toBe(true);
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
