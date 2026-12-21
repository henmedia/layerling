import { describe, expect, it } from "vitest";
import { brailleNaturalSize, type BrailleFields } from "@/lib/braille";
import { brailleSettingsPatch, brailleUpdatePatch } from "@/lib/brailleEdit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp25-07: sending the same brailleMargin value again (e.g. { brailleMargin: 3 } on a plaque
 * whose margin is already 3 and whose width was sized to 150 mm) wiped braillePlateWidth/braillePlateDepth
 * back to automatic instead of changing nothing.
 */

function makeBraille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return { ...base, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth), ...extra };
}

describe("Audit gp25-07: brailleMargin same-value idempotency", () => {
  it("keeps custom plate width and depth when the same brailleMargin is sent again", () => {
    const start = makeBraille({ brailleText: "Hi", brailleMargin: 3, braillePlateWidth: 150, braillePlateDepth: 30 });

    const fromSettings = brailleSettingsPatch(start, { brailleMargin: 3 });
    expect(fromSettings.braillePlateWidth).toBe(150);
    expect(fromSettings.braillePlateDepth).toBe(30);
    expect(fromSettings.width).toBe(150);
    expect(fromSettings.depth).toBe(30);

    const fromMcp = brailleUpdatePatch(start, { brailleMargin: 3 });
    expect(fromMcp.braillePlateWidth).toBe(150);
    expect(fromMcp.braillePlateDepth).toBe(30);
    expect(fromMcp.width).toBe(150);
    expect(fromMcp.depth).toBe(30);
  });

  it("still resets custom plate width and depth when brailleMargin actually changes", () => {
    const start = makeBraille({ brailleText: "Hi", brailleMargin: 3, braillePlateWidth: 150, braillePlateDepth: 30 });

    const changed = brailleSettingsPatch(start, { brailleMargin: 4 });
    expect(changed.braillePlateWidth).toBeUndefined();
    expect(changed.braillePlateDepth).toBeUndefined();
    expect(changed.width).toBeCloseTo(24, 3);
    expect(changed.depth).toBeCloseTo(14.5, 3);

    const changedMcp = brailleUpdatePatch(start, { brailleMargin: 5 });
    expect(changedMcp.braillePlateWidth).toBeUndefined();
    expect(changedMcp.braillePlateDepth).toBeUndefined();
    expect(changedMcp.width).toBeCloseTo(26, 3);
    expect(changedMcp.depth).toBeCloseTo(16.5, 3);
  });
});
