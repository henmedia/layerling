import { beforeAll, describe, expect, it } from "vitest";
import { libraryAssetCustomization, libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { CatalogueSetting } from "../../scripts/shape-catalogue/collect";

describe("audit gp57-50: shape catalogue Gridfinity conditional settings", () => {
  let collect: typeof import("../../scripts/shape-catalogue/collect");
  beforeAll(async () => {
    collect = await import("../../scripts/shape-catalogue/collect");
  }, 30_000);

  const gridfinitySettings = (): Map<string, CatalogueSetting> => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "gridfinity")!;
    const problems: string[] = [];
    const rows = collect.settingsOf(
      makeShapeFromAsset(asset, undefined, libraryAssetCustomization(asset)),
      problems,
      "gridfinity",
      new Set(),
    );
    expect(problems).toEqual([]);
    return new Map(rows.map((row) => [row.id, row]));
  };

  it("collects half-foot edge side selectors (gridfinityHalfAtEdgeX/Z) and shelf label catch height", () => {
    const settings = gridfinitySettings();
    expect(settings.has("gridfinityHalfAtEdge"), "missing gridfinityHalfAtEdge").toBe(true);
    expect(settings.has("gridfinityHalfAtEdgeX"), "missing gridfinityHalfAtEdgeX").toBe(true);
    expect(settings.has("gridfinityHalfAtEdgeZ"), "missing gridfinityHalfAtEdgeZ").toBe(true);
    expect(settings.has("gridfinityLabelCatch"), "missing gridfinityLabelCatch").toBe(true);
    expect(settings.has("gridfinityLabelCatchWall"), "missing gridfinityLabelCatchWall").toBe(true);
    expect(settings.has("gridfinityLabelCatchShelf"), "missing gridfinityLabelCatchShelf").toBe(true);

    // Half-foot side selectors must show a meaningful condition referencing Half feet only at the edge.
    expect(settings.get("gridfinityHalfAtEdgeX")?.when).toContain("Half feet only at the edge");
    expect(settings.get("gridfinityHalfAtEdgeZ")?.when).toContain("Half feet only at the edge");
    // Shelf catch height must show a meaningful condition referencing Label catch.
    expect(settings.get("gridfinityLabelCatchShelf")?.when).toContain("Label catch");
  });
});
