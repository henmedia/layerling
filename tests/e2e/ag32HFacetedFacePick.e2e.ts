import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 32, point 2.3: an exact part (here a STEP body that cannot be restored) that falls back to its
 * display mesh is rebuilt from triangles without an exact report. The edge tool's "pick a face" then got a picking mesh
 * whose faces were facets; the worker now answers `meshUnavailable: "faceted"` instead. Delete face, which asks for
 * the face list as well, keeps its mesh; an exact body keeps it too.
 */

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

/**
 * A 20 mm cube as a closed triangle mesh, each side in n by n squares: with n = 4, 192 triangles on 6 flat faces, well
 * past the few dozen triangles below which a mesh counts as simple anyway.
 */
function cubeMesh(n = 4): { positions: Float32Array; indices: Uint32Array } {
  const points: number[] = [];
  const indices: number[] = [];
  const key = new Map<string, number>();
  const vertex = (x: number, y: number, z: number) => {
    const name = `${x},${y},${z}`;
    let index = key.get(name);
    if (index === undefined) {
      index = points.length / 3;
      key.set(name, index);
      points.push(x, y, z);
    }
    return index;
  };
  // Each side: its axis, its sign, and the two axes along it, ordered so the triangles face out.
  const sides: Array<[number, number, number, number]> = [[0, 1, 1, 2], [0, -1, 2, 1], [1, 1, 2, 0], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 1, 0]];
  for (const [axis, sign, u, v] of sides) {
    const at = (i: number, j: number) => {
      const p = [0, 0, 0];
      p[axis] = 10 * sign;
      p[u] = -10 + (20 * i) / n;
      p[v] = -10 + (20 * j) / n;
      return vertex(p[0], p[1], p[2]);
    };
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        const a = at(i, j);
        const b = at(i + 1, j);
        const c = at(i + 1, j + 1);
        const d = at(i, j + 1);
        indices.push(a, b, c, a, c, d);
      }
    }
  }
  return { positions: new Float32Array(points), indices: new Uint32Array(indices) };
}

/**
 * A closed, bumpy ball (radius 20 with a fixed ripple): free-form, so no exact rebuild takes it, and no two of its
 * triangles lie in one plane.
 */
function bumpyBall(rings = 14, segments = 28): { positions: Float32Array; indices: Uint32Array } {
  const points: number[] = [0, 20, 0];
  for (let ring = 1; ring < rings; ring += 1) {
    const polar = (Math.PI * ring) / rings;
    for (let segment = 0; segment < segments; segment += 1) {
      const azimuth = (2 * Math.PI * segment) / segments;
      const radius = 20 + 1.5 * Math.sin(3 * azimuth + 2 * polar) + 0.7 * Math.cos(5 * polar + azimuth);
      points.push(radius * Math.sin(polar) * Math.cos(azimuth), radius * Math.cos(polar), radius * Math.sin(polar) * Math.sin(azimuth));
    }
  }
  points.push(0, -20, 0);
  const south = points.length / 3 - 1;
  const at = (ring: number, segment: number) => 1 + (ring - 1) * segments + (segment % segments);
  const indices: number[] = [];
  for (let segment = 0; segment < segments; segment += 1) indices.push(0, at(1, segment + 1), at(1, segment));
  for (let ring = 1; ring < rings - 1; ring += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      const a = at(ring, segment);
      const b = at(ring, segment + 1);
      const c = at(ring + 1, segment + 1);
      const d = at(ring + 1, segment);
      indices.push(a, b, c, a, c, d);
    }
  }
  for (let segment = 0; segment < segments; segment += 1) indices.push(south, at(rings - 1, segment), at(rings - 1, segment + 1));
  return { positions: new Float32Array(points), indices: new Uint32Array(indices) };
}

type Ready = Extract<CadModifierWorkerResponse, { type: "ready" }>;

describe("the edge tool's face picking on a body that fell back to its mesh (round 32, 2.3)", () => {
  it("answers meshUnavailable for a fallen-back part, a mesh for exact bodies and for Delete face", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");

    // A STEP body that cannot be restored falls back to its display mesh.
    const fallen = (mesh = bumpyBall()): CadModifierMeshPart => ({
      ...mesh,
      step: "not a STEP file",
      expected: { bounds: [-20, -20, -20, 20, 20, 20], volume: 33510 },
    });
    const edgeTool = await ask({ type: "prepare", parts: [fallen()], sharpAngle: 25, faceMesh: true }) as Ready;
    expect(edgeTool.type).toBe("ready");
    expect(edgeTool.faces?.mesh).toBeUndefined();
    expect(edgeTool.faces?.meshUnavailable).toBe("faceted");

    const deleteFace = await ask({ type: "prepare", parts: [fallen()], sharpAngle: 25, faces: true, faceMesh: true }) as Ready;
    expect(deleteFace.type).toBe("ready");
    expect(deleteFace.faces?.mesh?.triangleFaces.length).toBeGreaterThan(0);
    expect(deleteFace.faces?.meshUnavailable).toBeUndefined();

    // A flat-sided mesh body is rebuilt with whole flat faces: those are worth picking, as before.
    const flatSided = await ask({ type: "prepare", parts: [fallen(cubeMesh())], sharpAngle: 25, faceMesh: true }) as Ready;
    expect(flatSided.type).toBe("ready");
    expect(new Set(flatSided.faces?.mesh?.triangleFaces).size).toBe(6);
    expect(flatSided.faces?.meshUnavailable).toBeUndefined();

    // Prepared again, both come from the worker's kept solids and are judged the same way.
    const flatAgain = await ask({ type: "prepare", parts: [fallen(cubeMesh())], sharpAngle: 25, faceMesh: true }) as Ready;
    expect(flatAgain.faces?.meshUnavailable).toBeUndefined();
    expect(new Set(flatAgain.faces?.mesh?.triangleFaces).size).toBe(6);
    const bumpyAgain = await ask({ type: "prepare", parts: [fallen()], sharpAngle: 25, faceMesh: true }) as Ready;
    expect(bumpyAgain.faces?.meshUnavailable).toBe("faceted");

    const box = { id: "b", name: "Box", kind: "box", color: "#fff", x: 0, z: 0, elevation: 0, size: 20, rotation: 0, width: 20, depth: 20, height: 20 } as WorkplaneShape;
    const primitive = cadModifierPrimitiveForAnalyticShape(box);
    expect(primitive).not.toBeNull();
    const exact = await ask({ type: "prepare", parts: [{ primitive: primitive!, hole: false }], sharpAngle: 25, faceMesh: true }) as Ready;
    expect(exact.type).toBe("ready");
    expect(exact.faces?.mesh?.triangleFaces.length).toBeGreaterThan(0);
    expect(exact.faces?.meshUnavailable).toBeUndefined();
  }, 120_000);
});
