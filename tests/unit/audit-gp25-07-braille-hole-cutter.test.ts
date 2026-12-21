import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { brailleDomeVolume, brailleNaturalSize, type BrailleFields } from "@/lib/braille";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp25-07: Braille ignores mutated shape.width/depth/height in its generator (brailleGeometry.ts).
 * Without `padsByMeshExtent` in editorBooleans.ts, `paddedCutterShapeBase` shifted a Braille hole down by
 * -CUTTER_PADDING (-0.001 mm) without growing its height, leaving a 0.001 mm top skin on flush cuts.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

function makeBraille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return { ...base, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth), ...extra };
}

describe("Audit gp25-07: Braille hole cutter symmetric mesh padding", () => {
  it("cuts a flush Braille plate hole cleanly through a host box without a 0.001 mm top skin", async () => {
    const host = sceneShape({ id: "host", name: "Host", kind: "box", color: "#cccccc", x: 0, z: 0, elevation: 0, width: 40, depth: 20, height: 2.0 });
    const holePlate = makeBraille({ brailleText: "", braillePlate: true, braillePlateThickness: 2.0 }, { id: "hole-plate", hole: true, elevation: 0 });
    const result = await buildGroupedShapeFromSelection([host, holePlate], 400_000);
    expect(result.group?.importedMesh).toBeTruthy();
    const stats = analyzeTriangleSoup(Array.from(result.group!.importedMesh!.positions));
    expect(stats.boundaryEdges).toBe(0);
    expect(stats.nonManifoldEdges).toBe(0);
    expect(stats.degenerateTriangles).toBe(0);
    // 40*20*2 - 10*12.5*2 = 1350.000 mm³; before the fix a 0.001 mm top skin left 1350.125 mm³.
    expect(stats.volume).toBeCloseTo(1350, 2);
  });

  it("cuts a flush upright dots-only Braille hole cleanly through a 0.5 mm sheet without shifting the apex down", async () => {
    const sheet = sceneShape({ id: "sheet", name: "Sheet", kind: "box", color: "#cccccc", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 0.5 });
    const holeDots = makeBraille({ brailleText: "a", braillePlate: false }, { id: "hole-dots", hole: true, elevation: 0 });
    const result = await buildGroupedShapeFromSelection([sheet, holeDots], 400_000);
    expect(result.group?.importedMesh).toBeTruthy();
    const pos = result.group!.importedMesh!.positions;
    const stats = analyzeTriangleSoup(Array.from(pos));
    expect(stats.boundaryEdges).toBe(0);
    expect(stats.nonManifoldEdges).toBe(0);
    expect(stats.degenerateTriangles).toBe(0);
    // Check that the top face of the sheet (y = 0.5) has an actual circular opening around (0, 0) instead of a sealed skin at y = 0.499.
    let openingVertsAtTop = 0;
    for (let i = 0; i < pos.length; i += 3) {
      if (Math.abs(pos[i + 1] - 0.5) < 1e-4 && Math.hypot(pos[i], pos[i + 2]) < 0.75) openingVertsAtTop += 1;
    }
    expect(openingVertsAtTop).toBeGreaterThan(0);
  });

  it("still debosses a flipped dots-only Braille hole cleanly into the top of a host box", async () => {
    const host = sceneShape({ id: "host5", name: "Host5", kind: "box", color: "#cccccc", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 5 });
    const holeDeboss = makeBraille({ brailleText: "a", braillePlate: false }, { id: "hole-deboss", hole: true, elevation: 4.5, rotationX: 180 });
    const result = await buildGroupedShapeFromSelection([host, holeDeboss], 400_000);
    expect(result.group?.importedMesh).toBeTruthy();
    const stats = analyzeTriangleSoup(Array.from(result.group!.importedMesh!.positions));
    expect(stats.boundaryEdges).toBe(0);
    expect(stats.nonManifoldEdges).toBe(0);
    expect(stats.degenerateTriangles).toBe(0);
    const expected = 2000 - brailleDomeVolume(0.75, 0.5);
    expect(Math.abs(stats.volume - expected)).toBeLessThan(0.05);
  });
});
