import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pinnableBoreDiameter } from "@/lib/pinnedSizes";
import { clipboardShape, displayShapeName, makeShapeFromAsset, renamedShapeName, shapeAssetDefaultDimensions, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SELECTION_SIZE_IDS } from "@/lib/selectionSizes";
import { holePatternCustomFootprint } from "@/lib/holePatternShapes";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { washerTubeFields } from "@/lib/washerSizes";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const tubeAsset = toolbarShapeAssets.find((asset) => asset.kind === "tube")!;
const ringAsset = toolbarShapeAssets.find((asset) => asset.kind === "ring");
const tube = (fields: Partial<WorkplaneShape> = {}): WorkplaneShape => ({ ...makeShapeFromAsset(tubeAsset), id: "t", ...fields });

describe("round 34, 3: the tube's profile and washer in the properties", () => {
  const source = readFileSync("apps/web/src/components/workplane/ShapeInspector.tsx", "utf8");

  it("a new profile and a washer size keep the proportions out, and set both footprint sides with the taper", () => {
    expect(source).toContain('...footprintPatch(nextWidth, nextDepth),');
    expect(source).toContain('...footprintPatch(washer.width, washer.depth), height: washer.height, bevel: washer.bevel, washer: true }, { resizeAxis: "width", angle: true });');
    expect(source).toContain('{ resizeAxis: "width", angle: true });\n    };\n    const setInnerProfile');
    expect(source).toContain('const patch: Partial<WorkplaneShape> = footprintPatch(box.width, box.depth);');
  });

  it("a washer's thickness is a height typed in, and its sizes are not saved as the tube's defaults", () => {
    expect(source).toContain('onUpdate({ height: nextHeight, washer: true }, { resizeAxis: "height" })');
    expect(source).toContain("!shape.polygonRoof && !shape.washer ? (");
  });
});

describe("round 34, 4.1: the pinned bore of a profiled tube", () => {
  it("a solid tube has no bore", () => {
    expect(pinnableBoreDiameter(tube({ width: 20, depth: 20, bevel: 3, bentTubeInnerProfile: "none" }))).toBeNull();
  });

  it("a square bore has no one diameter", () => {
    expect(pinnableBoreDiameter(tube({ width: 20, depth: 20, bevel: 3, bentTubeInnerProfile: "square" }))).toBeNull();
  });

  it("a regular hexagon round a round bore has its bore", () => {
    const bore = pinnableBoreDiameter(tube({ width: 20 / Math.cos(Math.PI / 6), depth: 20, bevel: 3, bentTubeProfile: "hexagon" }));
    expect(bore).not.toBeNull();
    expect(bore!).toBeGreaterThan(10);
    expect(bore!).toBeLessThan(20);
  });

  it("a round tube keeps its bore as before", () => {
    expect(pinnableBoreDiameter(tube({ width: 20, depth: 20, bevel: 3 }))).toBeCloseTo(14, 6);
  });
});

describe("round 34, 4.2: hexagonal start and the washer's name", () => {
  it("a hexagonal tube starts at the tube's size across the flats and its height", () => {
    const base = shapeAssetDefaultDimensions("tube");
    const hex = makeShapeFromAsset(tubeAsset, undefined, { bentTubeProfile: "hexagon" });
    expect(shapeDepth(hex)).toBeCloseTo(base.depth, 6);
    expect(shapeWidth(hex)).toBeCloseTo(base.depth / Math.cos(Math.PI / 6), 6);
    expect(hex.height).toBeCloseTo(base.height, 6);
  });

  it("a hexagonal ring starts at the ring's height", () => {
    if (!ringAsset) return;
    const hex = makeShapeFromAsset(ringAsset, undefined, { bentTubeProfile: "hexagon" });
    expect(hex.height).toBeCloseTo(shapeAssetDefaultDimensions("ring").height, 6);
  });

  it("a washer without a name is called a washer, and confirming that name stores none", () => {
    const washer = tube({ name: "", washer: true });
    expect(displayShapeName(washer)).not.toBe(displayShapeName(tube({ name: "" })));
    expect(renamedShapeName(washer, displayShapeName(washer))).toBeUndefined();
  });
});

describe("round 34, 4.3 and 4.4: several washers, hole patterns", () => {
  it("the washer size is set on several washers at once", () => {
    expect(SELECTION_SIZE_IDS.has("washerSize")).toBe(true);
  });

  it("a square tube repeated over a face is not taken for round; a round one still is", () => {
    expect(holePatternCustomFootprint(tube({ width: 20, depth: 20, bentTubeProfile: "square" })).customRound).toBe(false);
    expect(holePatternCustomFootprint(tube({ width: 20, depth: 20 })).customRound).toBe(true);
  });
});

describe("round 34, 5.4: the MCP summary of a profiled tube and a washer", () => {
  it("no side count for a tube all of flat faces; round tubes keep it", () => {
    const square = mcpShapeSummary(tube({ width: 20, depth: 20, bentTubeProfile: "square", bentTubeInnerProfile: "square", sides: undefined }));
    expect(square.settings?.sidesFollowSize).toBeUndefined();
    const round = mcpShapeSummary(tube({ width: 20, depth: 20, sides: undefined }));
    expect(round.settings?.sidesFollowSize).toBe(true);
  });

  it("a washer is named by its screw size, until its measures leave the standard", () => {
    const fields = washerTubeFields("M6");
    expect(mcpShapeSummary(tube({ ...fields, washer: true })).settings?.washer).toBe("M6");
    expect(mcpShapeSummary(tube({ ...fields, height: fields.height + 1, washer: true })).settings?.washer).toBeUndefined();
  });
});

describe("round 34, 36.2: shapes from the system clipboard", () => {
  const copy = () => JSON.parse(JSON.stringify(tube({ id: "c1", name: "Tube" }))) as Record<string, unknown>;

  it("a copy the editor made comes back", () => {
    const read = clipboardShape(copy());
    expect(read).not.toBeNull();
    expect(read!.kind).toBe("tube");
  });

  it("an older copy without sizes still comes back with the defaults", () => {
    expect(clipboardShape({ name: "Box", kind: "box", color: "#ff0000" })).not.toBeNull();
  });

  it("an unknown kind, an empty colour and a size that is no size are refused", () => {
    expect(clipboardShape({ ...copy(), kind: "spaceship" })).toBeNull();
    expect(clipboardShape({ ...copy(), color: "  " })).toBeNull();
    expect(clipboardShape({ ...copy(), width: -4 })).toBeNull();
    expect(clipboardShape({ ...copy(), height: 0 })).toBeNull();
    expect(clipboardShape({ ...copy(), width: 1e12 })).toBeNull();
    // JSON turns NaN into null: a null size falls back on the default (sceneShape), so it is read as a string here.
    expect(clipboardShape({ ...copy(), depth: "x" })).toBeNull();
  });
});
