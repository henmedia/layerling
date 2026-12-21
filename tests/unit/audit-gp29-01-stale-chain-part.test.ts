import ManifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { resizeImportedShapeAlongFrameNormal } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { cadModifierEnergyChainForShape } from "@/lib/cadProfileExtrusion";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import { stepSourceForShape } from "@/lib/stepExport";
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

describe("Audit gp29-01: drop stale energyChain metadata when baking/rewriting meshes", () => {
  it("clears energyChainPart and energyChain on Simplify, aslant resize, and shapeFromCadMesh", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 2, ends: true })!);
    const link = ungroupedParts(chain).find((p) => p.energyChainPart?.piece === "link")!;

    // Baseline: untouched ungrouped link keeps its exact energy chain body.
    expect(cadModifierEnergyChainForShape(link)).not.toBeNull();
    expect(stepSourceForShape(link)).toBe("energyChain");

    // 1. Simplify an ungrouped link: simplified mesh must not retain energyChainPart.
    const reducedPositions = link.importedMesh!.positions.slice(0, 9 * 12);
    const simplified = simplifiedMeshShape(link, reducedPositions);
    expect(simplified).not.toBeNull();
    expect(simplified!.energyChainPart).toBeUndefined();
    expect(cadModifierEnergyChainForShape(simplified!)).toBeNull();
    expect(stepSourceForShape(simplified!)).toBe("unsupported");

    // Simplifying a mesh-backed energy chain group must also drop energyChain.
    const bakedGroup: WorkplaneShape = {
      ...chain,
      importedMesh: link.importedMesh,
    };
    const simplifiedGroup = simplifiedMeshShape(bakedGroup, reducedPositions);
    expect(simplifiedGroup).not.toBeNull();
    expect(simplifiedGroup!.energyChain).toBeUndefined();

    // 2. Aslant resize (multi-selection world-Y resize on a tilted link): sheared mesh must drop energyChainPart.
    const helper: WorkplaneShape = {
      id: "helper",
      name: "Helper",
      kind: "box",
      color: "#ffffff",
      x: 120,
      z: 0,
      elevation: 0,
      width: 10,
      depth: 10,
      size: 10,
      height: 10,
      rotation: 0,
    } as WorkplaneShape;
    const tiltedLink: WorkplaneShape = { ...link, rotationX: 35 };
    const frame = selectionFrameForShapes([tiltedLink, helper], [tiltedLink.id, helper.id])!;
    const patch = resizeImportedShapeAlongFrameNormal(tiltedLink, frame, frame.height * 1.4, false);
    expect(patch).not.toBeNull();
    const sheared: WorkplaneShape = { ...tiltedLink, ...patch! };
    expect(sheared.energyChainPart).toBeUndefined();
    expect(cadModifierEnergyChainForShape(sheared)).toBeNull();
    expect(stepSourceForShape(sheared)).toBe("unsupported");

    // Aslant resize on a mesh-backed energy chain group must also drop energyChain.
    const tiltedGroup: WorkplaneShape = { ...bakedGroup, rotationX: 35 };
    const groupFrame = selectionFrameForShapes([tiltedGroup, helper], [tiltedGroup.id, helper.id])!;
    const groupPatch = resizeImportedShapeAlongFrameNormal(tiltedGroup, groupFrame, groupFrame.height * 1.4, false);
    expect(groupPatch).not.toBeNull();
    expect(({ ...tiltedGroup, ...groupPatch! }).energyChain).toBeUndefined();

    // 3. shapeFromCadMesh (baking an OCCT edge treatment/hollow result) drops energyChainPart.
    const pos = new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10]);
    const norm = new Float32Array(pos.length);
    const idx = new Uint32Array([0, 1, 2, 0, 1, 3, 1, 2, 3, 2, 0, 3]);
    const baked = shapeFromCadMesh(link, pos, norm, idx, "BREP");
    expect(baked).not.toBeNull();
    expect(baked!.energyChainPart).toBeUndefined();
  }, 60_000);
});
