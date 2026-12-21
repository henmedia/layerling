import ManifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { cadModifierEnergyChainForShape } from "@/lib/cadProfileExtrusion";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { stepSourceForShape } from "@/lib/stepExport";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => manifold.runtime,
}));

beforeAll(async () => {
  const runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
});

function scaleShape(shape: WorkplaneShape, sx: number, sy: number, sz: number): WorkplaneShape {
  const width = shapeWidth(shape) * sx;
  const depth = shapeDepth(shape) * sz;
  const height = shape.height * sy;
  return canonicalizeShape({
    ...shape,
    width,
    depth,
    height,
    size: Math.max(width, depth),
  });
}

describe("Audit gp29-01: uniform scaling in cadModifierEnergyChainForShape", () => {
  it("resolves uniformly scaled ungrouped pieces and group children with a rigid transform, and excludes non-uniform or edge-treated pieces", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, size: "10x15", links: 2, ends: true })!);
    const parts = ungroupedParts(chain);

    // Uniformly scaled group children (1.5x, rotated & mirrored) resolve as exact energyChain parts with rigid transforms.
    const scaledGroup = canonicalizeShape({
      ...scaleShape(chain, 1.5, 1.5, 1.5),
      rotation: 30,
      rotationX: 15,
      mirrorX: true,
    });
    const restored = restoreGroupedChildren(scaledGroup);
    expect(restored).toHaveLength(6);
    for (const child of restored) {
      const exact = cadModifierEnergyChainForShape(child);
      expect(exact, child.energyChainPart?.piece).not.toBeNull();
      expect(exact!.transform).toBeDefined();
      expect(cadTransformRequiresGeneralTransform(exact!.transform!), child.energyChainPart?.piece).toBe(false);
      expect(stepSourceForShape(child), child.energyChainPart?.piece).toBe("energyChain");
    }

    // Ungrouped pieces at 0.5x, 1.5x, 2x resolve with rigid transforms.
    const seen = new Set<string>();
    for (const part of parts) {
      const piece = part.energyChainPart!.piece;
      if (seen.has(piece)) continue;
      seen.add(piece);
      for (const s of [0.5, 1.5, 2]) {
        const scaled = scaleShape(part, s, s, s);
        const exact = cadModifierEnergyChainForShape(scaled);
        expect(exact, `${piece} ${s}x`).not.toBeNull();
        expect(exact!.transform).toBeDefined();
        expect(cadTransformRequiresGeneralTransform(exact!.transform!), `${piece} ${s}x`).toBe(false);
        expect(stepSourceForShape(scaled), `${piece} ${s}x`).toBe("energyChain");
      }
    }
    expect(seen.size).toBe(4);

    // Non-uniform stretches stay excluded.
    const link = parts.find((p) => p.energyChainPart?.piece === "link")!;
    for (const [label, sx, sy, sz] of [
      ["X stretch", 1.5, 1, 1],
      ["XY stretch", 1.5, 1.5, 1],
      ["slightly uneven", 1.5, 1.501, 1.5],
    ] as const) {
      const stretched = scaleShape(link, sx, sy, sz);
      expect(cadModifierEnergyChainForShape(stretched), label).toBeNull();
      expect(stepSourceForShape(stretched), label).toBe("unsupported");
    }

    // Non-positive or non-finite base dimensions stay excluded.
    for (const [label, patch] of [
      ["zero baseWidth", { baseWidth: 0 }],
      ["negative baseHeight", { baseHeight: -10 }],
      ["NaN baseDepth", { baseDepth: Number.NaN }],
      ["Infinity baseWidth", { baseWidth: Number.POSITIVE_INFINITY }],
    ] as const) {
      const bad = { ...scaleShape(link, 1.5, 1.5, 1.5), importedMesh: { ...link.importedMesh!, ...patch } };
      expect(cadModifierEnergyChainForShape(bad), label).toBeNull();
    }

    // Scaled pieces carrying edgeTreatments or edgeTreatmentHistory (even without cadBrep) stay excluded
    // so edge preparation keeps their mesh-path edge IDs.
    const scaledLink = scaleShape(link, 1.5, 1.5, 1.5);
    const withEdgeTreatments: WorkplaneShape = {
      ...scaledLink,
      cadBrep: undefined,
      edgeTreatments: [{ kind: "fillet", amount: 0.3, edgeCount: 1, edgeIds: [0] }],
    };
    const withEdgeHistory: WorkplaneShape = {
      ...scaledLink,
      cadBrep: undefined,
      edgeTreatmentHistory: [{
        id: "hist-1",
        createdAt: 1,
        feature: { kind: "fillet", amount: 0.3, edgeCount: 1, edgeIds: [0] },
        before: scaledLink,
      }],
    };
    expect(cadModifierEnergyChainForShape(withEdgeTreatments)).toBeNull();
    expect(stepSourceForShape(withEdgeTreatments)).toBe("unsupported");
    expect(cadModifierEnergyChainForShape(withEdgeHistory)).toBeNull();
    expect(stepSourceForShape(withEdgeHistory)).toBe("unsupported");
  });
});
