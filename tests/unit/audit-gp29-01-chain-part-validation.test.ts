import ManifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { cadModifierEnergyChainForShape } from "@/lib/cadProfileExtrusion";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import type { WorkplaneShape } from "@/types/layerling";

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => manifold.runtime,
}));

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
});

describe("Audit gp29-01: cadModifierEnergyChainForShape validates energyChainPart", () => {
  it("returns null instead of throwing or producing NaN transforms for malformed energyChainPart", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 2, ends: true })!);
    const parts = ungroupedParts(chain);
    const link = parts.find((p) => p.energyChainPart?.piece === "link")!;

    // Valid pieces still return finite exact parts.
    for (const part of parts) {
      const exact = cadModifierEnergyChainForShape(part);
      expect(exact, part.energyChainPart?.piece).not.toBeNull();
      if (exact!.transform) expect(exact!.transform.every(Number.isFinite)).toBe(true);
    }

    const malformed: Array<[string, unknown]> = [
      ["unknown piece", { ...link.energyChainPart!, piece: "bogus" }],
      ["missing place", { ...link.energyChainPart!, place: null }],
      ["NaN place.x", { ...link.energyChainPart!, place: { ...link.energyChainPart!.place, x: Number.NaN } }],
      ["Infinity place.angle", { ...link.energyChainPart!, place: { ...link.energyChainPart!.place, angle: Number.POSITIVE_INFINITY } }],
      ["NaN origin", { ...link.energyChainPart!, origin: [Number.NaN, 0, 0] }],
      ["short origin", { ...link.energyChainPart!, origin: [0, 0] }],
    ];

    for (const [label, badRef] of malformed) {
      const badShape = { ...link, energyChainPart: badRef } as WorkplaneShape;
      expect(() => cadModifierEnergyChainForShape(badShape), label).not.toThrow();
      expect(cadModifierEnergyChainForShape(badShape), label).toBeNull();
    }
  }, 60_000);
});
