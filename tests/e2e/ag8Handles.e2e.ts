import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { loftFrameSize, loftStoredMeasures } from "@/lib/loftGeometry";
import { loftShellCavity } from "@/lib/loftShellCavity";

/*
 * The handles the edge tool's worker leaves alive in the kernel: after a preview, a refusal or a search for the
 * largest size, as many as after the prepare, and the prepared body still answers. A transition hollowed through its
 * own inside left 27 behind with every preview. What that rests on is pinned first: the kernel never gives a handle's
 * number twice, so letting go of everything since a mark cannot reach the prepared body.
 */

const { occtDir, kernels } = await vi.hoisted(async () => {
  const path = await import("node:path");
  const url = await import("node:url");
  return { occtDir: path.dirname(url.fileURLToPath(import.meta.resolve("occt-wasm"))), kernels: [] as OcctKernel[] };
});

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = (async (options: object) => {
    const made = await init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") });
    kernels.push(made);
    return made;
  }) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Record<string, unknown>) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as unknown as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

async function worker() {
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
  // Load the kernel up front so the test can inspect its live handle count.
  await self.onmessage!({ data: { type: "warmKernel" } as unknown as CadModifierWorkerRequest });
  return kernels[kernels.length - 1];
}

async function prepared(parts: CadModifierMeshPart[]) {
  const ready = await ask({ type: "prepare", parts, sharpAngle: 30 });
  if (ready.type !== "ready") throw new Error((ready as { message?: string }).message ?? "not ready");
  return ready;
}

/** What a preview gave, to tell two of them apart: every number of its mesh, its BREP text and its edges. */
function told(reply: CadModifierWorkerResponse) {
  if (reply.type !== "preview") throw new Error(reply.type === "error" ? reply.message : reply.type);
  return JSON.stringify([Array.from(reply.positions), Array.from(reply.indices), Array.from(reply.normals), reply.brep, reply.displayEdges]);
}

const preview = { type: "preview", quality: "standard", chamferAngle: 45 };
const box: CadModifierMeshPart = { primitive: { kind: "box", width: 40, depth: 30, height: 20 }, hole: false };

function loft(): WorkplaneShape {
  const base = {
    id: "loft", name: "loft", kind: "loft", x: 12, z: -7, elevation: 3, size: 40, height: 30, rotation: 25, color: "#c0703a",
    loftBottomOutline: "polygon", loftBottomSides: 12, loftTopOutline: "round", loftBottomWidth: 40, loftBottomDepth: 40, loftTopWidth: 30, loftTopDepth: 30,
    loftBottomCorner: 0, loftTopCorner: 3, loftOffsetX: 0, loftOffsetZ: 0, loftWall: 0,
  } as WorkplaneShape;
  const frame = loftFrameSize(loftStoredMeasures(base));
  return { ...base, width: frame.width, depth: frame.depth };
}

describe("handles the edge tool's worker leaves alive", () => {
  it("rests on a kernel that never gives a handle's number twice", async () => {
    const cad = await worker();
    await ask({ type: "dispose" });
    expect(cad.shapeCount).toBe(0);
    const kept = cad.makeBox(1, 2, 3);
    const mark = cad.checkpoint();
    expect(mark).toBeGreaterThan(kept);
    const first = cad.makeBox(2, 2, 2);
    const second = cad.copy(first);
    expect([first, second]).toEqual([mark, mark + 1]);
    cad.release(first);
    // The freed number is not handed out again, and neither are the numbers a mark gave back.
    const third = cad.makeBox(3, 3, 3);
    expect(third).toBe(mark + 2);
    // Letting go since the mark passes over what is gone already, twice over as well, and leaves what came before.
    cad.releaseSince(mark);
    cad.releaseSince(mark);
    cad.release(second);
    expect(cad.shapeCount).toBe(1);
    expect(cad.getVolume(kept)).toBeCloseTo(6, 9);
    expect(() => cad.getVolume(second)).toThrow();
    expect(() => cad.getVolume(third)).toThrow();
    expect(cad.makeBox(1, 1, 1)).toBe(mark + 3);
    await ask({ type: "dispose" });
  });

  it("keeps none from a transition hollowed through its own inside", async () => {
    const cad = await worker();
    const shape = loft();
    const cavity = loftShellCavity(shape, 2);
    expect(cavity).not.toBeNull();
    await prepared([{ profile: cadModifierProfileForShape(shape)!, hole: false }]);
    const atStart = cad.shapeCount;
    expect(atStart).toBeGreaterThan(0);
    const hollow = { ...preview, kind: "shell", edgeIds: [], amount: 2, shellOpenings: ["top"], shellLoftCavity: cavity };
    const first = told(await ask(hollow));
    expect(cad.shapeCount).toBe(atStart);
    for (let round = 0; round < 4; round += 1) {
      expect(told(await ask(hollow))).toBe(first);
      expect(told(await ask({ ...hollow, shellOpenings: "none" }))).not.toBe(first);
      // Refused after the body was hollowed: that body went nowhere before.
      const refused = await ask({ ...hollow, shellOpenings: ["top", "bottom"], shellStack: 3 });
      expect(refused.type).toBe("error");
      expect(cad.shapeCount).toBe(atStart);
    }
    await ask({ type: "dispose" });
    expect(cad.shapeCount).toBe(0);
  });

  it("keeps none from a fillet, a refused one, the valid one after it and the search for the largest", async () => {
    const cad = await worker();
    const ready = await prepared([box]);
    const atStart = cad.shapeCount;
    const edgeIds = ready.selectableEdgeIds;
    expect(edgeIds).toHaveLength(12);
    const fillet = { ...preview, kind: "fillet", edgeIds, amount: 3 };
    const first = told(await ask(fillet));
    for (let round = 0; round < 3; round += 1) {
      const refused = await ask({ ...fillet, amount: 15 });
      expect(refused.type).toBe("error");
      expect(cad.shapeCount).toBe(atStart);
      // The prepared body and its edges are the ones from before the refusal.
      expect(told(await ask(fillet))).toBe(first);
      expect(told(await ask({ ...preview, kind: "chamfer", edgeIds: edgeIds.slice(0, 4), amount: 2 }))).not.toBe(first);
      expect(cad.shapeCount).toBe(atStart);
    }
    const largest = await ask({ type: "largest", kind: "fillet", edgeIds, amount: 15, chamferAngle: 45 });
    expect(largest).toMatchObject({ type: "largest", amount: 10 });
    expect(cad.shapeCount).toBe(atStart);
    expect(told(await ask(fillet))).toBe(first);
    await ask({ type: "dispose" });
  });

  it("keeps no edges, wires or sewing steps from a mesh rebuilt with flat faces", async () => {
    const cad = await worker();
    // A box as a mesh: two triangles a side, rebuilt as six flat faces (Antigravity full check 04.12.2026, 2.1).
    const corners = [[0, 0, 0], [40, 0, 0], [40, 0, 30], [0, 0, 30], [0, 20, 0], [40, 20, 0], [40, 20, 30], [0, 20, 30]];
    const quads = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
    const mesh: CadModifierMeshPart = {
      positions: new Float32Array(corners.flat()),
      indices: new Uint32Array(quads.flatMap(([a, b, c, d]) => [a, c, b, a, d, c])),
      hole: false,
    };
    const ready = await prepared([mesh]);
    expect(ready.selectableEdgeIds).toHaveLength(12);
    const fromMesh = cad.shapeCount;
    await ask({ type: "dispose" });
    await prepared([box]);
    const fromBox = cad.shapeCount;
    // The same body, the same handles: the solid, its edges and faces, nothing left over from building it.
    expect(fromMesh).toBe(fromBox);
    await ask({ type: "dispose" });
    expect(cad.shapeCount).toBe(0);
  });
});
