import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { pipeFittingSizedPatch } from "@/lib/pipeFittingPlan";
import { checkPrint } from "@/lib/printCheck";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { tubeBellTogglePatch } from "@/lib/tubeBell";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function makeAsset(kind: ShapeKind, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind && entry.id === kind)
    ?? toolbarShapeAssets.find((entry) => entry.kind === kind);
  if (!asset) throw new Error(`Missing asset ${kind}`);
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...patch });
}

describe("Audit gp48-21: print check thin walls on cylindrical minimum-wall shapes", () => {
  it("does not falsely flag exact 0.8 mm walls on tubes, bell-end tubes, or pipe fittings", async () => {
    const tube64 = makeAsset("tube", { width: 30, depth: 30, size: 30, height: 20, bevel: 0.8, sides: 64 });
    const tube32 = makeAsset("tube", { width: 30, depth: 30, size: 30, height: 20, bevel: 0.8, sides: 32 });
    const bellBase = makeAsset("tube", { width: 30, depth: 30, size: 30, height: 60, bevel: 0.8, sides: 64 });
    const tubeBell = canonicalizeShape({ ...bellBase, ...tubeBellTogglePatch(bellBase, "end") });
    const pfBase = makeAsset("pipeFitting");
    const pfPatch = { pipeFittingType: "coupler" as const, pipeFittingWall: 0.8 };
    const coupler = canonicalizeShape({ ...pfBase, ...pfPatch, ...pipeFittingSizedPatch(pfBase, pfPatch) });

    for (const [label, shape] of [
      ["tube-64-0.8", tube64],
      ["tube-32-0.8", tube32],
      ["tube-bell-0.8", tubeBell],
      ["pipeFitting-coupler-0.8", coupler],
    ] as const) {
      const result = await checkPrint([shape], { nozzle: 0.4, overhangAngle: 45 });
      expect(result.thinWalls?.places, label).toHaveLength(0);
    }
  });

  it("still flags genuinely thin walls on flat boxes (0.79 mm) and cylindrical tubes (0.75 mm, 0.35 mm)", async () => {
    const thinBox = makeAsset("box", { width: 0.79, depth: 20, size: 20, height: 20 });
    const thinTube = makeAsset("tube", { width: 30, depth: 30, size: 30, height: 20, bevel: 0.75, sides: 64 });
    const thinBellBase = makeAsset("tube", { width: 30, depth: 30, size: 30, height: 60, bevel: 0.35, sides: 64 });
    const thinBell = canonicalizeShape({ ...thinBellBase, ...tubeBellTogglePatch(thinBellBase, "end") });

    const rBox = await checkPrint([thinBox], { nozzle: 0.4, overhangAngle: 45 });
    expect(rBox.thinWalls?.places.length).toBeGreaterThan(0);
    expect(rBox.thinWalls!.places[0].thinnestMm).toBeCloseTo(0.79, 2);

    const rTube = await checkPrint([thinTube], { nozzle: 0.4, overhangAngle: 45 });
    expect(rTube.thinWalls?.places.length).toBeGreaterThan(0);
    expect(rTube.thinWalls!.places[0].thinnestMm).toBeCloseTo(0.75, 2);

    const rBell = await checkPrint([thinBell], { nozzle: 0.4, overhangAngle: 45 });
    expect(rBell.thinWalls?.places.length).toBeGreaterThan(0);
    expect(rBell.thinWalls!.places[0].thinnestMm).toBeCloseTo(0.35, 2);
  });
});
