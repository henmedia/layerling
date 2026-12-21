import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { mcpRibStylePatch, mcpScrewHoleSlotPatch, mcpSnapFitPatch } from "@/lib/mcpShapeSettings";
import { snapFitCatchBox, snapFitPlan } from "@/lib/snapFit";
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

describe("Audit gp8-04: MCP matches panel sizing for snapFit catch, rib style, and screwHoleSlot", () => {
  it("sizes snapFit catch via snapFitCatchBox and restores hook box when switching back", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "snapFit")!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const toCatch = mcpSnapFitPatch(base, { snapFitPart: "catch" }, { snapFitPart: "catch" });
    const plan = snapFitPlan({ ...base, snapFitPart: "catch" });
    const expected = snapFitCatchBox(plan.undercut, plan.retain);
    expect(toCatch.depth).toBeCloseTo(expected.depth, 4);
    expect(toCatch.height).toBeCloseTo(expected.height, 4);

    const catchShape = canonicalizeShape({ ...base, snapFitPart: "catch", ...toCatch });
    // The same undercut sent again leaves a catch resized by hand as it is.
    expect(mcpSnapFitPatch({ ...catchShape, height: 5 }, { snapFitUndercut: plan.undercut }, { snapFitUndercut: plan.undercut })).toEqual({});
    const backToHook = mcpSnapFitPatch(catchShape, { snapFitPart: "hook" }, { snapFitPart: "hook" });
    expect(backToHook.depth).toBe(9);
    expect(backToHook.height).toBe(16);
    expect(editorSource).toContain("mcpSnapFitPatch(target, patch, params)");
    expect(editorSource).toContain("mcpSnapFitPatch(shape, {}, params, true)");
  });

  it("updates rib box when switching ribStyle between straight and gusset", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "rib")!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const toGusset = mcpRibStylePatch(base, { ribStyle: "gusset" }, { ribStyle: "gusset" });
    expect(toGusset.width).toBe(10);
    expect(toGusset.height).toBe(10);
    const gussetShape = canonicalizeShape({ ...base, ribStyle: "gusset", ...toGusset });
    expect(meshVolume(gussetShape)).toBeCloseTo(89.31, 0);
    expect(editorSource).toContain("mcpRibStylePatch(target, patch, params)");
  });

  it("widens screw hole to 2x head when screwHoleSlot is turned on and restores round head when off", () => {
    for (const kind of ["counterbore", "countersink", "doubleCountersink"] as const) {
      const asset = toolbarShapeAssets.find((a) => a.kind === kind)!;
      const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
      const head = Math.min(shapeWidth(base), shapeDepth(base));
      const onPatch = mcpScrewHoleSlotPatch(base, { screwHoleSlot: true });
      expect(onPatch.screwHoleSlot).toBe(true);
      expect(onPatch.width).toBeCloseTo(head * 2, 4);
      expect(onPatch.depth).toBeCloseTo(head, 4);
      const slotted = canonicalizeShape({ ...base, ...onPatch });
      expect(meshVolume(slotted)).toBeGreaterThan(meshVolume(base) * 2);

      const offPatch = mcpScrewHoleSlotPatch(slotted, { screwHoleSlot: false });
      expect(offPatch.screwHoleSlot).toBeUndefined();
      expect(offPatch.width).toBeCloseTo(head, 4);
    }
    expect(editorSource).toContain("mcpScrewHoleSlotPatch(target, params)");
  });
});
