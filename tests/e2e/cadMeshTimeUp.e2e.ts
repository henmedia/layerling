import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CylinderGeometry } from "three";
import { describe, expect, it, vi } from "vitest";
import { cadModifierSizeRefusal, MESH_FACES_TIME_UP_MESSAGE } from "@/lib/cadModifierRuntime";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * The edge tool looks a mesh through for its round faces first, for six seconds at most. When that was not enough it went on
 * with flat facets, a fillet was then refused as "too large", and the facets were kept: trying again never helped.
 */

// Whether the search runs out of time, and how often it was asked.
const search = vi.hoisted(() => ({ timeUp: false, partial: false, calls: 0 }));
vi.mock("@/lib/cadMeshExact", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadMeshExact")>()),
  exactSolidFromMesh: (cad: OcctKernel, _positions: unknown, _indices: unknown, options: { onTimeUp?: () => void }) => {
    search.calls += 1;
    if (search.timeUp) options.onTimeUp?.();
    // An exact solid came out all the same, with what had not been reached yet left as facets.
    if (search.partial) return { solid: cad.makeCylinder(10, 20), report: { plane: 2, cylinder: 1, cone: 0, sphere: 0, torus: 0, facets: 20, facetArea: 1, area: 10, faces: 23, triangles: 96 } };
    return null;
  },
}));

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

/** A cylinder of 20 mm as a mesh of `sides` sides. */
function cylinder(sides: number) {
  const geometry = new CylinderGeometry(10, 10, 20, sides);
  const positions = new Float32Array(geometry.getAttribute("position").array);
  const indices = Uint32Array.from(geometry.getIndex()!.array);
  geometry.dispose();
  return { positions, indices };
}

async function refusedFillet(sides: number) {
  const ready = await ask({ type: "prepare", parts: [cylinder(sides)], sharpAngle: 25 });
  if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 200)}`);
  const reply = await ask({ type: "preview", kind: "fillet", edgeIds: [ready.selectableEdgeIds?.[0] ?? 0], amount: 60, quality: "draft", chamferAngle: 45 });
  if (reply.type !== "error") throw new Error(`a fillet of 60 mm came out: ${reply.type}`);
  return reply.message;
}

describe("a fillet refused on a mesh whose round faces the time did not suffice for", () => {
  it("says so and looks for them again the next time; without that it keeps the solid and its own words", async () => {
    await import("@/workers/cadModifier.worker");
    search.timeUp = true;
    const message = await refusedFillet(24);
    expect(message).toContain(MESH_FACES_TIME_UP_MESSAGE);
    // The panel does not offer the search for the largest size then: on the facets no size fits.
    expect(cadModifierSizeRefusal(message)).toBe(false);
    expect(search.calls).toBe(1);
    // The facets were not kept: the search runs once more, and with time enough the message is the plain one.
    search.timeUp = false;
    const plain = await refusedFillet(24);
    expect(plain).not.toContain(MESH_FACES_TIME_UP_MESSAGE);
    expect(cadModifierSizeRefusal(plain)).toBe(true);
    expect(search.calls).toBe(2);
    expect(await refusedFillet(24)).not.toContain(MESH_FACES_TIME_UP_MESSAGE);
    expect(search.calls).toBe(2);
  }, 120_000);

  it("gives Make exact a search of its own after a solid the time cut short", async () => {
    await import("@/workers/cadModifier.worker");
    search.timeUp = true;
    search.partial = true;
    search.calls = 0;
    const parts = [cylinder(32)];
    expect((await ask({ type: "prepare", parts, sharpAngle: 25 })).type).toBe("ready");
    // The edge tool opened again takes the kept solid, Make exact with its longer time does not.
    expect((await ask({ type: "prepare", parts, sharpAngle: 25 })).type).toBe("ready");
    expect(search.calls).toBe(1);
    search.timeUp = false;
    expect((await ask({ type: "prepare", parts, sharpAngle: 25, exact: true })).type).toBe("ready");
    expect(search.calls).toBe(2);
  }, 120_000);
});
