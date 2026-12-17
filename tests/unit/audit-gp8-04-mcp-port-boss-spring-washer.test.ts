import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { mcpFinishingWasherPatch, mcpPortClearancePatch, mcpScrewBossPatch, mcpSpringFormPatch } from "@/lib/mcpShapeSettings";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { meshForShape } from "@/lib/editorMeshCore";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function meshVolume(shape: ReturnType<typeof canonicalizeShape>) {
  const mesh = meshForShape(shape);
  let vol6 = 0;
  for (const [i0, i1, i2] of mesh.faces) {
    const v0 = mesh.vertices[i0], v1 = mesh.vertices[i1], v2 = mesh.vertices[i2];
    vol6 += v0[0] * (v1[1] * v2[2] - v1[2] * v2[1])
      + v0[1] * (v1[2] * v2[0] - v1[0] * v2[2])
      + v0[2] * (v1[0] * v2[1] - v1[1] * v2[0]);
  }
  return Math.abs(vol6) / 6;
}

describe("Audit gp8-04: MCP update_object matches panel for portClearance, screwBoss, springForm, and finishingWasher", () => {
  it("grows port opening width, height, cornerFillet and adjusts elevation on portClearance change", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "port")!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const patch = mcpPortClearancePatch(base, { portClearance: 2 }, { portClearance: 2 });
    expect(patch.width).toBeCloseTo(shapeWidth(base) + 4, 4);
    expect(patch.height).toBeCloseTo(base.height + 4, 4);
    expect(patch.elevation).toBeCloseTo(-2, 4);
    const updated = canonicalizeShape({ ...base, ...patch });
    expect(meshVolume(updated)).toBeGreaterThan(meshVolume(base) * 2);
    expect(editorSource).toContain("mcpPortClearancePatch(target, patch, params)");
  });

  it("updates screwBoss footprint and height on screwBossSize, screwBossDiameter, and screwBossGussets", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "screwBoss")!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const m4 = mcpScrewBossPatch(base, { screwBossSize: "M4" }, { screwBossSize: "M4" });
    expect(m4.width).toBe(10);
    expect(m4.depth).toBe(10);
    expect(m4.height).toBeCloseTo(10.6, 2);

    const wide = mcpScrewBossPatch(base, { screwBossDiameter: 20 }, { screwBossDiameter: 20 });
    expect(wide.width).toBe(20);
    expect(wide.depth).toBe(20);

    const gussets = mcpScrewBossPatch(base, { screwBossGussets: 4 }, { screwBossGussets: 4 });
    expect(gussets.width).toBe(14);
    expect(gussets.depth).toBe(14);
    expect(editorSource).toContain("mcpScrewBossPatch(target, patch, params)");
  });

  it("updates spring dimensions when switching springForm between coil, flat, and spiral", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "spring")!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const flat = mcpSpringFormPatch(base, { springForm: "flat" }, { springForm: "flat" });
    expect(flat.width).toBe(60);
    expect(flat.depth).toBe(16);
    expect(flat.height).toBe(4);
    const flatShape = canonicalizeShape({ ...base, ...flat });
    expect(meshVolume(flatShape)).toBeCloseTo(920.11, 0);

    const coil = mcpSpringFormPatch(flatShape, { springForm: "coil" }, { springForm: "coil" });
    expect(coil.width).toBe(20);
    expect(coil.depth).toBe(20);
    expect(coil.height).toBe(30);
    expect(editorSource).toContain("mcpSpringFormPatch(target, patch, params)");
  });

  it("recomputes finishingWasher screwHoleHeadDepth when screwHoleShaft or screwHoleAngle changes", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "finishingWasher")!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const shaftPatch = mcpFinishingWasherPatch(base, { screwHoleShaft: 2 }, { screwHoleShaft: 2 });
    expect(shaftPatch.screwHoleHeadDepth).toBeDefined();
    expect(shaftPatch.screwHoleHeadDepth).not.toBeCloseTo(base.screwHoleHeadDepth ?? 0, 2);

    const anglePatch = mcpFinishingWasherPatch(base, { screwHoleAngle: 60 }, { screwHoleAngle: 60 });
    expect(anglePatch.screwHoleHeadDepth).toBeDefined();
    expect(editorSource).toContain("mcpFinishingWasherPatch(target, patch, params)");
  });
});
