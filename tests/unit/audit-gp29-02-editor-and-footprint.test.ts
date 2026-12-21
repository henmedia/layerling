import { readFileSync } from "node:fs";
import { join } from "node:path";
import ManifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import * as editorEnergyChain from "@/lib/editorEnergyChain";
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

function sliceBetween(source: string, startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  expect(start, `missing anchor ${startAnchor}`).toBeGreaterThan(-1);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `missing end anchor ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp29-02: energy chain editor async guards and rotated footprint", () => {
  it("guards placeEnergyChain and regenerateSelectedEnergyChain across await with sourceProjectId and workspaceSettingsRef", () => {
    const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

    const place = sliceBetween(editor, "const placeEnergyChain = useCallback", "placeEnergyChainRef.current = placeEnergyChain;");
    expect(place).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(place).toContain("if (projectInfoRef.current.projectId !== sourceProjectId) return;");
    expect(place).toContain("workspaceSettingsRef.current.width");
    expect(place).toContain("workspaceSettingsRef.current.depth");
    expect(place).not.toContain("workspaceSettings.width");

    const regen = sliceBetween(editor, "const regenerateSelectedEnergyChain = useCallback", "const energyChainControls = useMemo");
    expect(regen).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(regen).toContain("projectInfoRef.current.projectId !== sourceProjectId");
    expect(regen).toContain("workspaceSettingsRef.current.width");
    expect(regen).toContain("workspaceSettingsRef.current.depth");
    expect(regen).not.toContain("workspaceSettings.width");

    const controls = sliceBetween(editor, "const energyChainControls = useMemo", "const foldingHandleControls = useMemo");
    expect(controls).toContain("energyChainFootprint(selectedShape)");
  });

  it("computes rotated footprint accurately when the chain is turned 90 degrees while keeping unrotated dimensions identical", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 6, ends: true })!);
    // Unrotated rectangular chain (doors sit beside the spiral, so width !== depth).
    expect(Math.abs(chain.width - chain.depth)).toBeGreaterThan(5);

    const footprintFn = (editorEnergyChain as { energyChainFootprint?: (shape: WorkplaneShape) => { width: number; depth: number } }).energyChainFootprint;
    expect(footprintFn).toBeTypeOf("function");

    // 0 degrees: identical to shape width/depth.
    const flat = footprintFn!(chain);
    expect(flat.width).toBeCloseTo(chain.width, 6);
    expect(flat.depth).toBeCloseTo(chain.depth, 6);

    // 90 degrees: width and depth swap on the plate.
    const turned90 = footprintFn!({ ...chain, rotation: 90 });
    expect(turned90.width).toBeCloseTo(chain.depth, 2);
    expect(turned90.depth).toBeCloseTo(chain.width, 2);

    // 180 degrees: back to original width and depth.
    const turned180 = footprintFn!({ ...chain, rotation: 180 });
    expect(turned180.width).toBeCloseTo(chain.width, 2);
    expect(turned180.depth).toBeCloseTo(chain.depth, 2);
  }, 60000);
});
