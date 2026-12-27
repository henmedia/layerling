import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { brepWithConeRimsTurned, hasRimAgainstCone, withConeRimsTurned } from "@/lib/cadConeRims";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Audit gp38-20: uniformly scaling a STEP cone (via applyCadTransform / cad.transform) wraps its 2D cone pcurve
 * (and on scale-up its 3D circle) in a BREP TrimmedCurve (kind 8). TableReader.curve discarded the unwrapped curve,
 * so brepWithConeRimsTurned and withConeRimsTurned returned null and chamfering failed on resized STEP cones.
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

function rims(edges: CadModifierEdge[]) {
  return edges.flatMap((edge) => {
    const at = (share: number) => {
      const i = Math.floor((edge.points.length / 3 - 1) * share) * 3;
      return edge.points.slice(i, i + 3);
    };
    const [a, b] = [at(0), at(0.5)];
    const z = a[2];
    const level = Array.from(edge.points).every((value, i) => i % 3 !== 2 || Math.abs(value - z) < 1e-4);
    const radius = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2;
    return level && radius > 0.01 && Math.hypot(at(1)[0] - a[0], at(1)[1] - a[1]) < 1e-3 ? [{ id: edge.id, z, radius }] : [];
  });
}

let cad: OcctKernel;

beforeAll(async () => {
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
  cad = await OcctKernel.init({ wasm: join(occtDirectory(), "occt-wasm.wasm") });
});

describe("scaled STEP cone rims can be turned and chamfered (audit gp38-20)", () => {
  it("turns trimmed-curve rims on uniformly scaled, mirrored and rotated STEP cones", () => {
    const raw = cad.makeCone(12, 4, 25);
    const stepCone = cad.importStep(cad.exportStep(raw));
    const angle = (37 * Math.PI) / 180;
    const cases: Array<[string, number[], number]> = [
      ["half scale", [0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0], 0.4],
      ["double scale", [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0], 1.2],
      ["mirrored + half scale", [-0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0], 0.4],
      ["rotated + scaled", [Math.cos(angle) * 0.75, 0, Math.sin(angle) * 0.75, 10, 0, 0.75, 0, 5, -Math.sin(angle) * 0.75, 0, Math.cos(angle) * 0.75, -3], 0.5],
    ];
    for (const [label, matrix, chamferSize] of cases) {
      const scaled = applyCadTransform(cad, stepCone, matrix);
      const edges = cad.getSubShapes(scaled, "edge");
      expect(hasRimAgainstCone(cad, scaled, edges, edges.map((_, i) => i)), label).toBe(true);
      const turned = withConeRimsTurned(cad, scaled);
      expect(turned, label).not.toBeNull();
      // Turning is idempotent: once turned, no rim runs against its cone.
      expect(brepWithConeRimsTurned(cad.toBREP(turned!)), label).toBeNull();
      const turnedEdges = cad.getSubShapes(turned!, "edge");
      const circles = turnedEdges.filter((edge) => cad.curveType(edge) === "circle");
      expect(circles.length, label).toBe(2);
      const chamfered = cad.chamfer(turned!, circles, chamferSize);
      expect(cad.isValid(chamfered), label).toBe(true);
      expect(cad.getVolume(chamfered), label).toBeLessThan(cad.getVolume(scaled));
      cad.release(chamfered);
      turnedEdges.forEach((edge) => cad.release(edge));
      cad.release(turned!);
      edges.forEach((edge) => cad.release(edge));
      cad.release(scaled);
    }
    cad.release(stepCone);
    cad.release(raw);
  });

  it("chamfers resized STEP cones end-to-end through the CAD modifier worker", async () => {
    const raw = cad.makeCone(12, 4, 25);
    const step = cad.exportStep(raw);
    for (const factor of [0.5, 2]) {
      const matrix = [factor, 0, 0, 0, 0, factor, 0, 0, 0, 0, factor, 0];
      const part: CadModifierMeshPart = { step, brepTransform: matrix, hole: false };
      const ready = await ask({ type: "prepare", parts: [part], sharpAngle: 25 });
      if (ready.type !== "ready") throw new Error("not ready");
      const circleRims = rims(ready.edges);
      expect(circleRims).toHaveLength(2);
      const amount = 0.5 * factor;
      const preview = await ask({
        type: "preview",
        kind: "chamfer",
        edgeIds: circleRims.map(({ id }) => id),
        amount,
        quality: "standard",
        chamferAngle: 45,
      });
      if (preview.type !== "preview") throw new Error("no preview");
      const result = cad.fromBREP(preview.brep);
      expect(cad.isValid(result)).toBe(true);
      // Match the volume of a native scaled cone chamfered by the same amount.
      const nativeScaled: ShapeHandle = applyCadTransform(cad, raw, matrix);
      const nativeCircles = cad.getSubShapes(nativeScaled, "edge").filter((edge) => cad.curveType(edge) === "circle");
      const nativeChamfered = cad.chamfer(nativeScaled, nativeCircles, amount);
      expect(cad.getVolume(result)).toBeCloseTo(cad.getVolume(nativeChamfered), 2);
      cad.release(result);
      cad.release(nativeChamfered);
      nativeCircles.forEach((edge) => cad.release(edge));
      cad.release(nativeScaled);
    }
    cad.release(raw);
  });
});
