import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { mcpGearHirthPatch } from "@/lib/mcpShapeSettings";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { threadNaturalHeight, threadSettings } from "@/lib/threadGeometry";
import { canonicalizeShape } from "@/lib/workplaneShapes";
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

describe("Audit gp8-04: MCP matches panel for gear, hirth, threadRole height, and hinge sides/knuckleWidth", () => {
  it("updates gear box when teeth, gearType, gearProfile, or wormDiameterFactor changes", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "gear")!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const teeth6 = mcpGearHirthPatch(base, { teeth: 6 }, { teeth: 6 });
    expect(teeth6.width).toBeCloseTo(16, 4);
    expect(teeth6.depth).toBeCloseTo(16, 4);
    expect(meshVolume(canonicalizeShape({ ...base, teeth: 6, ...teeth6 }))).toBeCloseTo(484.24, 0);

    const rack = mcpGearHirthPatch(base, { gearType: "rack" }, { gearType: "rack" });
    expect(rack.width).toBeCloseTo(75.3982, 2);
    expect(rack.depth).toBeCloseTo(7.5, 2);

    const round = mcpGearHirthPatch(base, { gearProfile: "round" }, { gearProfile: "round" });
    expect(round.width).toBeCloseTo(26.4, 2);
    expect(editorSource).toContain("mcpGearHirthPatch(target, patch, params)");
    // Sent again with the values it has, a gear resized by hand keeps its size.
    const stretched = canonicalizeShape({ ...base, width: 40, depth: 22 });
    const same = { teeth: stretched.teeth, gearType: stretched.gearType ?? "spur" };
    expect(mcpGearHirthPatch(stretched, same, same)).toEqual({});
  });

  it("scales hirth toothSize when teeth changes without explicit toothSize", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "hirth")!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const patch = mcpGearHirthPatch(base, { teeth: 6 }, { teeth: 6 });
    expect(patch.toothSize).toBeGreaterThan(base.toothSize ?? 2.6);
  });

  it("accepts sides on hinge and treats hingeKnuckleWidth 0 as automatic (undefined)", () => {
    const normSides = normalizeShapeCustomizations({ hinge: { sides: 16 } }).hinge;
    expect(normSides?.sides).toBe(16);
    const normAuto = normalizeShapeCustomizations({ hinge: { hingeKnuckleWidth: 0 } }).hinge;
    expect(normAuto?.hingeKnuckleWidth).toBeUndefined();
    expect(editorSource).toContain('if (target.kind === "hinge" && params.hingeKnuckleWidth === 0) patch.hingeKnuckleWidth = undefined;');
  });

  it("resets thread height to threadNaturalHeight when switching threadRole to nut without explicit height", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "thread")!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const nutHeight = threadNaturalHeight(threadSettings({ ...base, threadRole: "nut" }));
    expect(nutHeight).toBe(5.2);
    expect(editorSource).toContain("patch.height = threadNaturalHeight(after);");
  });
});
