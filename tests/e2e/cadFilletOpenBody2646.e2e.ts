import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { OcctKernel } from "occt-wasm";
import { positionsBoundaryEdges } from "@/lib/editorMeshCore";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Issue #2646: a box with a pocket and ten countersinks, grouped (a mesh boolean). Not one of its edges could be rounded:
 * "The chosen size is too large for this edge and intersects adjacent faces", even at 0.3 mm on the long outer edge, and
 * "Not even a very small size fits". The faceted countersinks leave the body's own mesh open along 139 edges (337 in a finer
 * one) before anything is rounded, which the check for faces that cross took for crossed faces after every fillet. Only what
 * the treatment adds to the open edges counts now.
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
  return reply;
}


describe("rounding a single edge of a grouped body with countersinks (#2646)", () => {
  it("takes the fillet of the long outer edges instead of refusing every size", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const bytes = gunzipSync(readFileSync(join(__dirname, "../fixtures/grouped-countersinks-2646.f32.gz")));
    const positions = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    const indices = Uint32Array.from({ length: positions.length / 3 }, (_, index) => index);
    const ready = await ask({ type: "prepare", parts: [{ positions, indices }], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 200)}`);
    // The long edges of the plate (more than 60 mm).
    const long = ready.edges.filter((edge) => {
      const p = edge.points;
      return Math.hypot(p[0] - p[p.length - 3], p[1] - p[p.length - 2], p[2] - p[p.length - 1]) > 60;
    });
    expect(long.length).toBeGreaterThan(1);
    for (const edge of long.slice(0, 3)) {
      const preview = await ask({ type: "preview", kind: "fillet", edgeIds: [edge.id], amount: 0.3, quality: "draft", chamferAngle: 45 });
      // An error reply shows its message, so a failure on a loaded runner tells why (CI run 49279314130 said only "error").
      expect(preview.type === "error" ? `error: ${preview.message}` : preview.type).toBe("preview");
      if (preview.type !== "preview") continue;
      // The editor lays a fillet on a mesh body only when its surface stays closed (#2164): the mesh must have no gaps.
      const flat = new Float64Array(preview.indices.length * 3);
      preview.indices.forEach((corner, at) => flat.set(preview.positions.subarray(corner * 3, corner * 3 + 3), at * 3));
      expect(positionsBoundaryEdges(flat).length).toBe(0);
    }
  }, 300_000);
});

describe("the same body as the editor sends it: the plate, its pocket and ten countersinks as parts (#2646)", () => {
  it("rounds a long outer edge and leaves the surface closed", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const revive = (_key: string, value: unknown) => {
      const typed = value as { __t?: string; d?: number[] } | null;
      if (typed && typeof typed === "object" && typed.__t === "Float32Array") return Float32Array.from(typed.d as number[]);
      if (typed && typeof typed === "object" && typed.__t === "Uint32Array") return Uint32Array.from(typed.d as number[]);
      return value;
    };
    const message = JSON.parse(gunzipSync(readFileSync(join(__dirname, "../fixtures/grouped-countersinks-2646-prepare.json.gz"))).toString("utf8"), revive);
    const ready = await ask({ type: "prepare", parts: message.parts, sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 200)}`);
    const long = ready.edges.filter((edge) => {
      const p = edge.points;
      return Math.hypot(p[0] - p[p.length - 3], p[1] - p[p.length - 2], p[2] - p[p.length - 1]) > 60;
    });
    expect(long.length).toBeGreaterThan(1);
    for (const edge of long.slice(0, 2)) {
      const preview = await ask({ type: "preview", kind: "fillet", edgeIds: [edge.id], amount: 0.5, quality: "standard", chamferAngle: 45 });
      expect(preview.type === "error" ? `error: ${preview.message}` : preview.type).toBe("preview");
      if (preview.type !== "preview") continue;
      const flat = new Float64Array(preview.indices.length * 3);
      preview.indices.forEach((corner, at) => flat.set(preview.positions.subarray(corner * 3, corner * 3 + 3), at * 3));
      expect(positionsBoundaryEdges(flat).length).toBe(0);
    }
  }, 300_000);
});
