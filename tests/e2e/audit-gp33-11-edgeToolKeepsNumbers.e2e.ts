import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OcctKernel } from "occt-wasm";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Audit gp33-11: Make exact finds rings and pointed cones now that came out as strips or as facets. A fillet saved on
 * such a mesh is changed by rebuilding the mesh and taking the edges by their saved numbers, so the edge tool must go on
 * rebuilding it as it did: the numbers below were taken from the code before the change. Neither may take the solid the
 * other one kept.
 */

// A function, not only a constant: the mocks below are hoisted above it and may run while an import is still loading.
function occtDirectory() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}
const occtDir = occtDirectory();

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
  if (reply.type === "error") throw new Error(reply.message);
  return reply;
}

type Kernel = OcctKernel;
/** The ring as a grid of its own: n steps round the axis, k round the tube. */
function gridRing(major: number, minor: number, n: number, k: number) {
  const out: number[] = [];
  const at = (i: number, j: number) => {
    const u = (2 * Math.PI * (i % n)) / n, v = (2 * Math.PI * (j % k)) / k;
    return [(major + minor * Math.cos(v)) * Math.cos(u), (major + minor * Math.cos(v)) * Math.sin(u), minor * Math.sin(v)];
  };
  for (let i = 0; i < n; i += 1) for (let j = 0; j < k; j += 1) out.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
  return Float32Array.from(out);
}
function soupOf(cad: Kernel, shape: ReturnType<Kernel["makeTorus"]>, linearDeflection: number, angularDeflection: number) {
  const mesh = cad.tessellate(shape, { linearDeflection, angularDeflection });
  const soup = new Float32Array(mesh.indices.length * 3);
  for (let i = 0; i < mesh.indices.length; i += 1) for (let k = 0; k < 3; k += 1) soup[i * 3 + k] = mesh.positions[mesh.indices[i] * 3 + k];
  return soup;
}
const partOf = (soup: Float32Array): CadModifierMeshPart => ({ positions: soup, indices: Uint32Array.from({ length: soup.length / 3 }, (_, i) => i), hole: false });
/** Every edge with its number, the faces beside it and its course, as one short text. */
function edgesText(edges: CadModifierEdge[]) {
  const hash = createHash("sha256");
  for (const edge of edges) hash.update(`${edge.id};${edge.faceIds?.join(",")};${Array.from(edge.points, (v) => Math.round(v * 1e4) || 0).join(",")}\n`);
  return `${edges.length} edges ${hash.digest("hex").slice(0, 24)}`;
}

describe("audit gp33-11: the edge tool rebuilds a mesh as it always did", () => {
  // The edge tool gives up after six seconds and takes the triangles then: not here, however busy the machine is.
  beforeEach(() => void vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000));
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["a ring its strips were found of", "wide", "56 edges 4761a2a7e7ebaa4810b5ffbe", { torus: 1, cylinder: 0, cone: 0, sphere: 0, facets: 0 }],
    ["a cone whose tip lies above the fitted one", "tip", "278 edges 5cf4947a256f896e84da27ad", { cone: 1, plane: 1, facets: 0, faces: 2 }],
    ["a ring whose corners came onto the far side", "far", "986 edges 3f5ca6fafae6733e80db1e6e", { torus: 1, facets: 0 }],
  ] as const)("%s", async (_, which, before, exact) => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const soup = which === "wide" ? gridRing(20, 5, 96, 16)
      : which === "far" ? soupOf(cad, cad.makeTorus(15, 1), 0.2, 0.7)
      : soupOf(cad, cad.translate(cad.rotate(cad.makeCone(6, 0, 25), { point: { x: 0, y: 0, z: 0 }, direction: { x: 0.3, y: -0.4, z: 0.2 } }, 0.7), 23, -21.5, -13.5), 0.05, 0.3);
    const prepare = async (make: boolean) => {
      const ready = await ask({ type: "prepare", parts: [partOf(soup.slice())], sharpAngle: 25, ...(make ? { exact: true } : {}) });
      if (ready.type !== "ready") throw new Error("not ready");
      return ready;
    };
    expect(edgesText((await prepare(false)).edges)).toBe(before);
    expect((await prepare(true)).exactReport).toMatchObject(exact);
    expect(edgesText((await prepare(false)).edges)).toBe(before);
  }, 120_000);
});
