import ManifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  canTakeGroupRotationAsZero,
  canTakeRotationAsZero,
  meshAlignedToFace,
  rotationTakenAsZero,
  shapeAlignedToFrame,
} from "@/lib/rotationZero";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { canonicalizeShape } from "@/lib/workplaneShapes";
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

describe("Audit gp29-01: Take rotation as zero on energy chain pieces", () => {
  it("refuses ungrouped exact energy chain pieces while keeping plain meshes working", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 2, ends: true })!);
    expect(canTakeGroupRotationAsZero({ ...chain, rotation: 30 })).toBe(false);

    const parts = ungroupedParts(chain);
    expect(parts.length).toBe(6);
    for (const part of parts) {
      const turned: WorkplaneShape = { ...part, rotation: 45, rotationX: 30, mirrorX: true };
      expect(canTakeRotationAsZero(turned), part.energyChainPart?.piece).toBe(false);
      expect(rotationTakenAsZero(turned), part.energyChainPart?.piece).toBeNull();
      expect(shapeAlignedToFrame(turned, { rotation: 0, rotationX: 0, rotationZ: 0 }), part.energyChainPart?.piece).toBeNull();
      expect(meshAlignedToFace(turned, { x: turned.x, y: turned.elevation ?? 0, z: turned.z }, { x: 0, y: 1, z: 0 }).ok).toBe(false);
    }

    // A plain mesh without energyChainPart (same triangles) still works as before.
    const plain: WorkplaneShape = canonicalizeShape({
      ...parts[0],
      energyChainPart: undefined,
      rotation: 45,
      rotationX: 30,
    });
    expect(canTakeRotationAsZero(plain)).toBe(true);
    const zeroed = rotationTakenAsZero(plain);
    expect(zeroed).not.toBeNull();
    expect(zeroed!.rotation).toBe(0);
    expect(zeroed!.rotationX).toBe(0);
    expect(zeroed!.rotationZ).toBe(0);
  }, 60_000);
});
