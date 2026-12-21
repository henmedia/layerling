import ManifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { cadModifierEnergyChainForShape } from "@/lib/cadProfileExtrusion";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => manifold.runtime,
}));

let runtime: ManifoldToplevel;
let sampleChain: WorkplaneShape;

beforeAll(async () => {
  runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
  sampleChain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 2 })!);
}, 60000);

async function roundTripTamperedPart(mutatePart: (part: Record<string, unknown>) => void) {
  const now = Date.now();
  const cloned: WorkplaneShape = structuredClone(sampleChain);
  mutatePart(cloned.groupedShapes![0] as unknown as Record<string, unknown>);
  const bytes = await exportLylProject({
    projectName: "chain",
    createdAt: now,
    modifiedAt: now,
    shapes: [cloned],
    history: [],
    historyIndex: 0,
    assets: [],
  } as never);
  return importLylProject(bytes);
}

describe("Audit gp29-02: .lyl validation and defensive reading of energyChainPart", () => {
  it("rejects non-finite place coordinates, non-boolean upright, array place/settings, and invalid settings in .lyl", async () => {
    await expect(roundTripTamperedPart((part) => {
      const ref = part.energyChainPart as Record<string, unknown>;
      ref.place = { x: "bad", y: 0, angle: 0 };
    })).rejects.toThrow(/energyChainPart/);

    await expect(roundTripTamperedPart((part) => {
      const ref = part.energyChainPart as Record<string, unknown>;
      ref.place = { x: 0, y: null, angle: 0 };
    })).rejects.toThrow(/energyChainPart/);

    await expect(roundTripTamperedPart((part) => {
      const ref = part.energyChainPart as Record<string, unknown>;
      ref.place = { x: 0, y: 0, angle: 0, upright: "yes" };
    })).rejects.toThrow(/energyChainPart/);

    await expect(roundTripTamperedPart((part) => {
      const ref = part.energyChainPart as Record<string, unknown>;
      ref.place = [0, 0, 0];
    })).rejects.toThrow(/energyChainPart/);

    await expect(roundTripTamperedPart((part) => {
      const ref = part.energyChainPart as Record<string, unknown>;
      ref.settings = { size: "99x99", links: 2, windows: false, ends: true };
    })).rejects.toThrow(/energyChainPart/);

    await expect(roundTripTamperedPart((part) => {
      const ref = part.energyChainPart as Record<string, unknown>;
      ref.settings = [];
    })).rejects.toThrow(/energyChainPart/);
  });

  it("still opens valid .lyl files including pre-pinPlay energyChainPart settings and optional upright", async () => {
    const loaded = (await roundTripTamperedPart((part) => {
      const ref = part.energyChainPart as { settings: Record<string, unknown> };
      delete ref.settings.pinPlay;
    })) as unknown as { shapes: WorkplaneShape[] };
    expect(loaded.shapes[0].groupedShapes!.length).toBe(sampleChain.groupedShapes!.length);
    const first = loaded.shapes[0].groupedShapes![0];
    expect(cadModifierEnergyChainForShape(first)).not.toBeNull();
  });

  it("returns null from cadModifierEnergyChainForShape instead of crashing or emitting NaN on corrupt in-memory energyChainPart", () => {
    const goodPart = sampleChain.groupedShapes![0];
    expect(cadModifierEnergyChainForShape(goodPart)).not.toBeNull();

    const badPlace: WorkplaneShape = {
      ...goodPart,
      energyChainPart: { ...goodPart.energyChainPart!, place: { x: Number.NaN, y: 0, angle: 0 } },
    };
    expect(cadModifierEnergyChainForShape(badPlace)).toBeNull();

    const badOrigin: WorkplaneShape = {
      ...goodPart,
      energyChainPart: { ...goodPart.energyChainPart!, origin: [0, Number.POSITIVE_INFINITY, 0] },
    };
    expect(cadModifierEnergyChainForShape(badOrigin)).toBeNull();

    const badPiece: WorkplaneShape = {
      ...goodPart,
      energyChainPart: { ...goodPart.energyChainPart!, piece: "unknown" as never },
    };
    expect(cadModifierEnergyChainForShape(badPiece)).toBeNull();
  });
});
