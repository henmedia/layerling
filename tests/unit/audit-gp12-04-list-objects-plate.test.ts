import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { plateCenterX, plateCount, plateOfShape } from "@/lib/buildPlates";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKSPACE_SETTINGS } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";

const editorSource = readFileSync(
  path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

function slice(source: string, startMarker: string, endMarker: string) {
  const start = source.indexOf(startMarker);
  expect(start, `missing ${startMarker}`).toBeGreaterThan(-1);
  const end = source.indexOf(endMarker, start + startMarker.length);
  expect(end, `missing ${endMarker}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp12-04: list_objects reports plate on multi-plate designs like read_scene", () => {
  it("resolves 1-based plate numbers for objects across multiple plates and omits them on single-plate designs", () => {
    const boxAsset = toolbarShapeAssets.find((asset) => asset.kind === "box")!;
    const multiPlate = { ...DEFAULT_WORKSPACE_SETTINGS, width: 220, depth: 220, plates: ["Plate 1", "Plate 2"] };
    const singlePlate = { ...DEFAULT_WORKSPACE_SETTINGS, width: 220, depth: 220 };
    const onPlate1 = canonicalizeShape({ ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }), id: "p1" });
    const onPlate2 = canonicalizeShape({ ...makeShapeFromAsset(boxAsset, { x: plateCenterX(multiPlate, 1), z: 0 }), id: "p2" });

    expect(plateCount(singlePlate)).toBe(1);
    expect(plateCount(multiPlate)).toBe(2);
    expect(plateOfShape(multiPlate, onPlate1) + 1).toBe(1);
    expect(plateOfShape(multiPlate, onPlate2) + 1).toBe(2);
    expect(mcpShapeSummary(onPlate1).plate).toBeUndefined();
  });

  it("attaches plate to list_objects entries using viewedWorkspace when multiple plates exist", () => {
    const listBlock = slice(
      editorSource,
      'if (command.action === "list_objects") {',
      'if (command.action === "select_objects") {',
    );
    expect(listBlock).toContain("viewedWorkspace()");
    expect(listBlock).toContain("buildPlateCount(");
    expect(listBlock).toContain("plate: plateOfShape(");
  });
});
