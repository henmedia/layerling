import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OcctKernel } from "occt-wasm";
import { describe, expect, it, vi } from "vitest";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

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

describe("audit gp9-05 r2: cadLid and cadModifier.worker blind spots", () => {
  it("builds a valid exact plug lid when gap is 0", async () => {
    const { cadLidSolid } = await import("@/lib/cadLid");
    const { shellSolid } = await import("@/lib/cadShell");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const tray = shellSolid(cad, cad.translate(cad.makeBox(40, 20, 30), -20, 0, -15), 2, "top");
    const lid = cadLidSolid(cad, tray, {
      type: "plug",
      thickness: 2,
      gap: 0,
      depth: 4,
      wall: 1.6,
      pockets: [],
      place: { x: 0, y: 0, z: 0 },
    });
    expect(lid).not.toBeNull();
    expect(cad.isValid(lid!)).toBe(true);
    expect(cad.getVolume(lid!)).toBeGreaterThan(0);
    cad.releaseAll();
  });

  it("handles equal-radius cone, mismatched profile solid, multi-edge variable fillet, null exact lid, and non-top-open shell stack", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    const { VARIABLE_FILLET_ONE_EDGE_MESSAGE } = await import("@/lib/cadModifierRuntime");
    const { STACK_NEEDS_TOP_MESSAGE } = await import("@/lib/cadShellStack");
    await import("@/workers/cadModifier.worker");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });

    // 1. Equal-radius cone falls back to makeCylinder cleanly instead of crashing OCCT makeCone.
    const equalCone = await ask({
      type: "prepare",
      parts: [{ primitive: { kind: "cone", baseRadius: 10, topRadius: 10, height: 20 } }],
      sharpAngle: 25,
    });
    expect(equalCone.type).toBe("ready");

    // 2. Profile solid whose expected bounds do not match is rejected when no fallback mesh is present.
    const mismatchedProfile = await ask({
      type: "prepare",
      parts: [{
        profile: {
          kind: "extrusion",
          height: 10,
          loops: [{
            x: 0,
            z: 0,
            segments: [
              { kind: "line", x: 10, z: 0 },
              { kind: "line", x: 10, z: 10 },
              { kind: "line", x: 0, z: 10 },
              { kind: "line", x: 0, z: 0 },
            ],
          }],
          expected: { bounds: [0, 0, 0, 90, 90, 90], volume: 90 * 90 * 90 },
        },
      }],
      sharpAngle: 25,
    });
    expect(mismatchedProfile.type).toBe("error");
    if (mismatchedProfile.type === "error") {
      expect(mismatchedProfile.message).toMatch(/does not match/i);
    }

    // 3. Prepare a solid box for preview-level guard checks.
    const box = await ask({
      type: "prepare",
      parts: [{ brep: cad.toBREP(cad.makeBox(20, 20, 20)) }],
      sharpAngle: 25,
    });
    if (box.type !== "ready") throw new Error(`box prepare failed: ${JSON.stringify(box)}`);
    expect(box.edges.length).toBeGreaterThanOrEqual(2);

    // 3a. Variable fillet on multiple edges is refused with VARIABLE_FILLET_ONE_EDGE_MESSAGE.
    const multiVar = await ask({
      type: "preview",
      kind: "fillet",
      edgeIds: [box.edges[0].id, box.edges[1].id],
      amount: 1,
      endAmount: 2,
      quality: "draft",
      chamferAngle: 45,
    });
    expect(multiVar.type).toBe("error");
    if (multiVar.type === "error") {
      expect(multiVar.message).toBe(VARIABLE_FILLET_ONE_EDGE_MESSAGE);
    }

    // 3b. Plug lid on a solid box (no opening) returns an error instead of crashing or emitting invalid solid.
    const nullLid = await ask({
      type: "preview",
      kind: "lid",
      edgeIds: [],
      amount: 0,
      quality: "draft",
      chamferAngle: 45,
      lid: {
        type: "plug",
        thickness: 2,
        gap: 0.2,
        depth: 4,
        wall: 1.6,
        pockets: [],
        place: { x: 0, y: 0, z: 0 },
      },
    });
    expect(nullLid.type).toBe("error");
    if (nullLid.type === "error") {
      expect(nullLid.message).toContain("lid cannot be built");
    }

    // 3c. Shell with shellStack when open on both top and bottom is refused with STACK_NEEDS_TOP_MESSAGE.
    const badStack = await ask({
      type: "preview",
      kind: "shell",
      edgeIds: [],
      amount: 2,
      shellOpenings: ["top", "bottom"],
      shellStack: 2,
      quality: "draft",
      chamferAngle: 45,
    });
    expect(badStack.type).toBe("error");
    if (badStack.type === "error") {
      expect(badStack.message).toBe(STACK_NEEDS_TOP_MESSAGE);
    }

    cad.releaseAll();
  });
});
