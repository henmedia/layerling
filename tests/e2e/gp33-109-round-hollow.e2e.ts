import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { roundBody } from "@/lib/cadRoundProfile";
import { shellSolid, TOO_THICK_MESSAGE } from "@/lib/cadShell";
import type { ShellOpenings } from "@/types/layerling";

/*
 * gp33-109: an imported cylinder with a rounded rim took a minute to hollow. A body of revolution is hollowed through
 * its section turned round once; the turned section was overlapped with the body as proof that it is round, and on a body
 * rebuilt from a mesh the two lie a ten-millionth of a millimetre apart: that one overlap took up to 75 s, and the 2D
 * offset of the section then failed four times, 5 s each. Its faces prove it now, and the section is laid along them.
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
const SHAFT: Profile = [[0, 0], [20, 0], [20, 8], [12, 8], [12, 24], [0, 24]];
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

/** Hollowed, with what the kernel was asked on the way: the overlaps with the body itself, and the outlines it could not move. */
function hollowed(solid: ShapeHandle, wall: number, openings: ShellOpenings) {
  const asked = { overlaps: 0, refusedOutlines: 0 };
  const spy = new Proxy(cad, {
    get(target, key) {
      const value = Reflect.get(target, key) as unknown;
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        if (key === "common" && args[0] === solid) asked.overlaps += 1;
        try {
          return (value as (...all: unknown[]) => unknown).apply(target, args);
        } catch (error) {
          if (key === "offsetWire2D") asked.refusedOutlines += 1;
          throw error;
        }
      };
    },
  }) as OcctKernel;
  return { body: shellSolid(spy, solid, wall, openings), asked };
}

describe("gp33-109: hollowing a round body rebuilt from a mesh", () => {
  it.each([
    ["a cylinder, its top rim rounded", CYLINDER, 48, 0, [24]],
    ["a cylinder, turned, both rims rounded", CYLINDER, 64, 17, [0, 24]],
    ["a stepped shaft, its top rim rounded", SHAFT, 48, 17, [24]],
  ] as const)("%s, comes out as the kernel's own body does", (_, profile, sides, degrees, levels) => {
    const mesh = rounded(imported(profile as Profile, sides, degrees, 20.37, 0.37), [...levels], 2);
    const own = rounded(native(profile as Profile), [...levels], 2);
    // Open at both ends the kernel's own body comes out one way or the other, by how its thick solid fares.
    for (const openings of ["none", "bottom", "top"] as ShellOpenings[]) {
      const { body, asked } = hollowed(mesh, 1.5, openings);
      const wanted = hollowed(own, 1.5, openings).body;
      expect(asked).toEqual({ overlaps: 0, refusedOutlines: 0 });
      expect(cad.isValid(body)).toBe(true);
      expect(cad.subShapeCount(body, "shell")).toBe(cad.subShapeCount(wanted, "shell"));
      expect(Math.abs(cad.getVolume(body) - cad.getVolume(wanted))).toBeLessThan(1e-2);
    }
  });

  it("hollows it exactly where the rounding is a spline, as the kernel lays it on a side that leans by a hair", () => {
    const mesh = single(cad.fillet(...((): [ShapeHandle, ShapeHandle[], number] => {
      const part = meshOf(CYLINDER, 48, (-17 * 180) / Math.PI);
      const solid = exactSolidFromMesh(cad, part.positions!, part.indices!, { exactEdges: false })!.solid;
      return [solid, cad.getSubShapes(solid, "edge").filter((edge) => [0, 0.5, 1].every((share) => {
        const { first, last } = cad.curveParameters(edge);
        return Math.abs(cad.curvePointAtParam(edge, first + (last - first) * share).y - 24) < 1e-3;
      })), 3];
    })()));
    const wanted = rounded(native(CYLINDER), [24], 3);
    for (const [wall, openings] of [[2, "none"], [2, "bottom"], [11, "bottom"], [2, "top"]] as [number, ShellOpenings][]) {
      const { body, asked } = hollowed(mesh, wall, openings);
      expect(asked.overlaps).toBe(0);
      expect(cad.isValid(body)).toBe(true);
      expect(Math.abs(cad.getVolume(body) - cad.getVolume(hollowed(wanted, wall, openings).body))).toBeLessThan(0.05);
    }
  });

  it("still says so when the wall is too thick", () => {
    const mesh = rounded(imported(CYLINDER, 48, 0, 20.37, 0.37), [24], 3);
    expect(() => shellSolid(cad, mesh, 13, "none")).toThrow(TOO_THICK_MESSAGE);
  });

  it("takes only a body for round that is: not one with a flat side or a bore off its middle", () => {
    const own = rounded(native(CYLINDER), [24], 3);
    const flat = single(cad.cut(own, cad.translate(cad.makeBox(40, 40, 40), 29, -5, -30)));
    const bored = single(cad.cut(own, cad.translate(cad.rotate(cad.makeCylinder(3, 60), { ...UP, direction: { x: 1, y: 0, z: 0 } }, -Math.PI / 2), 20, -20, -10)));
    const ground = single(cad.cut(own, cad.translate(cad.makeBox(80, 40, 80), -30, 23, -50)));
    const middle = { x: 10, y: 12, z: -10 };
    // The larger of height and width, as the hollowing gives it.
    expect(roundBody(cad, own, middle, 40)).not.toBeNull();
    expect(roundBody(cad, ground, middle, 40)).not.toBeNull();
    for (const solid of [flat, bored]) expect(roundBody(cad, solid, middle, 40)).toBeNull();
    // Round, but about another axis than the one through its middle, or lying down.
    expect(roundBody(cad, own, { ...middle, x: 10.001 }, 40)).toBeNull();
    expect(roundBody(cad, cad.rotate(own, { ...UP, direction: { x: 1, y: 0, z: 0 } }, 0.3), middle, 40)).toBeNull();
  });

  it("looks at a flat disk across its whole width: a lean far too small for its height counts there", () => {
    const disk = cad.makeCylinder(200, 1);
    const lying = cad.rotate(disk, { ...UP, direction: { x: 1, y: 0, z: 0 } }, -Math.PI / 2);
    const leaning = cad.rotate(lying, { ...UP, direction: { x: 1, y: 0, z: 0 } }, 8e-6);
    const middle = { x: 0, y: 0.5, z: 0 };
    expect(roundBody(cad, lying, middle, 400)).not.toBeNull();
    expect(roundBody(cad, leaning, middle, 400)).toBeNull();
    // Hollowed, it still comes out right, by the old way.
    expect(Math.abs(cad.getVolume(hollowed(leaning, 0.3, "none").body) - cad.getVolume(hollowed(lying, 0.3, "none").body))).toBeLessThan(1);
  });

  it("goes through the edge tool: rounded, then hollowed", async () => {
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
    const ready = await ask({ type: "prepare", parts: [meshOf(CYLINDER, 64, 0, 20.37, 0.37)], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error("not ready");
    const rim = ready.edges.filter((edge) => edge.points.every((value, i) => i % 3 !== 1 || Math.abs(value - 24) < 1e-3)).map((edge) => edge.id);
    const fillet = await ask({ type: "preview", kind: "fillet", edgeIds: rim, amount: 3, quality: "standard", chamferAngle: 45 });
    if (fillet.type !== "preview") throw new Error("no fillet");
    await ask({ type: "prepare", parts: [{ brep: fillet.brep, hole: false }], sharpAngle: 25 });
    const started = performance.now();
    const shell = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 2, quality: "standard", chamferAngle: 45, shellOpenings: "bottom" });
    if (shell.type !== "preview") throw new Error("no hollow body");
    expect(performance.now() - started).toBeLessThan(10_000);
    const wanted = hollowed(rounded(native(CYLINDER), [24], 3), 2, "bottom").body;
    expect(Math.abs(cad.getVolume(cad.fromBREP(shell.brep)) - cad.getVolume(wanted))).toBeLessThan(1e-2);
  });
});
