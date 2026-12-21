import { describe, expect, it } from "vitest";
import {
  builtDraft,
  patchWithResizeAnchor,
  turnedLengthKeepingBottom,
  type ResizeAnchorMemory,
} from "@/components/workplane/viewportResize";
import { brailleLayout, brailleNaturalSize, type BrailleFields } from "@/lib/braille";
import { bearingFootprint, MIN_BEARING_OUTER_DIAMETER, MIN_BEARING_WIDTH } from "@/lib/bearingGeometry";
import { MIN_PULLEY_BELT_WIDTH, MIN_PULLEY_TEETH, pulleyFootprint, pulleySizedPatch } from "@/lib/pulleyGeometry";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBraille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return canonicalizeShape({
    ...base,
    id: "braille-1",
    x: 0,
    z: 0,
    elevation: 0,
    width: size.width,
    depth: size.depth,
    height: size.height,
    size: Math.max(size.width, size.depth),
    ...extra,
  });
}

function makeBearing(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "bearing")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: "bearing-1",
    ...extra,
  });
}

function makePulley(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "pulley")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: "pulley-1",
    ...extra,
  });
}

describe("Audit gp26-07: typed-size anchoring, corner-ruler midpoint, and lying bottom for braille, bearing, and pulley", () => {
  it("keeps the opposite edge and top face anchored when typing clamped sizes on braille, bearing, and pulley", () => {
    // Braille: width 60 at x=0 -> left edge at -30; typing 5 clamps to gridWidth (16) and must keep left edge at -30.
    const plaque = makeBraille({ brailleText: "Hi", braillePlateWidth: 60, braillePlateDepth: 30, braillePlateThickness: 4 });
    const gridWidth = brailleLayout(plaque).gridWidth;
    const rightAnchor: ResizeAnchorMemory = { shapeId: plaque.id, handleKey: "right", signs: { x: 1, z: 0 }, pressedY: null };
    const afterBrailleW = canonicalizeShape({
      ...plaque,
      ...pulleySizedPatch(plaque, patchWithResizeAnchor(plaque, { width: 5, size: 30 }, "width", rightAnchor)),
    });
    expect(shapeWidth(afterBrailleW)).toBeCloseTo(gridWidth, 4);
    expect(afterBrailleW.x - shapeWidth(afterBrailleW) / 2).toBeCloseTo(-30, 3);

    // Braille bottom-anchored height typed below min thickness (0.4 + dotHeight) keeps top at plaque.height.
    const minBrailleHeight = 0.4 + brailleLayout(plaque).settings.brailleDotHeight;
    const bottomBrailleAnchor: ResizeAnchorMemory = { shapeId: plaque.id, handleKey: "bottom", signs: { x: 0, z: 0 }, pressedY: "bottom" };
    const afterBrailleH = canonicalizeShape({
      ...plaque,
      ...pulleySizedPatch(plaque, patchWithResizeAnchor(plaque, { height: 0.2 }, "height", bottomBrailleAnchor)),
    });
    expect(afterBrailleH.height).toBeCloseTo(minBrailleHeight, 4);
    expect((afterBrailleH.elevation ?? 0) + afterBrailleH.height).toBeCloseTo(plaque.height, 3);

    // Bearing: OD 22 at x=0 -> left edge at -11; typing 4 clamps to MIN_BEARING_OUTER_DIAMETER (8) and keeps left edge at -11.
    const bearing = makeBearing();
    const bearingWAnchor: ResizeAnchorMemory = { shapeId: bearing.id, handleKey: "right", signs: { x: 1, z: 0 }, pressedY: null };
    const afterBearingW = canonicalizeShape({
      ...bearing,
      ...pulleySizedPatch(bearing, patchWithResizeAnchor(bearing, { width: 4, depth: 4, size: 4 }, "width", bearingWAnchor)),
    });
    expect(shapeWidth(afterBearingW)).toBeCloseTo(MIN_BEARING_OUTER_DIAMETER, 4);
    expect(afterBearingW.x - shapeWidth(afterBearingW) / 2).toBeCloseTo(-11, 3);

    // Bearing bottom-anchored height typed to 1 clamps to MIN_BEARING_WIDTH (2) and keeps top face at y = 7.
    const bearingHAnchor: ResizeAnchorMemory = { shapeId: bearing.id, handleKey: "bottom", signs: { x: 0, z: 0 }, pressedY: "bottom" };
    const afterBearingH = canonicalizeShape({
      ...bearing,
      ...pulleySizedPatch(bearing, patchWithResizeAnchor(bearing, { height: 1 }, "height", bearingHAnchor)),
    });
    expect(afterBearingH.height).toBeCloseTo(MIN_BEARING_WIDTH, 4);
    expect((afterBearingH.elevation ?? 0) + afterBearingH.height).toBeCloseTo(bearing.height, 3);

    // Pulley: typing width 4 clamps to min teeth OD and keeps left edge fixed.
    const pulley = makePulley();
    const pulleyLeftBefore = pulley.x - shapeWidth(pulley) / 2;
    const minPulleyWidth = pulleyFootprint({ ...pulley, teeth: MIN_PULLEY_TEETH }).width;
    const pulleyWAnchor: ResizeAnchorMemory = { shapeId: pulley.id, handleKey: "right", signs: { x: 1, z: 0 }, pressedY: null };
    const afterPulleyW = canonicalizeShape({
      ...pulley,
      ...pulleySizedPatch(pulley, patchWithResizeAnchor(pulley, { width: 4, depth: 4, size: 4 }, "width", pulleyWAnchor)),
    });
    expect(shapeWidth(afterPulleyW)).toBeCloseTo(minPulleyWidth, 4);
    expect(afterPulleyW.x - shapeWidth(afterPulleyW) / 2).toBeCloseTo(pulleyLeftBefore, 3);
  });

  it("reports clamped heights in builtDraft for corner-ruler midpoint calculations and keeps Inspector own-setting patches intact", () => {
    const plaque = makeBraille({ brailleText: "Hi", braillePlateWidth: 60, braillePlateDepth: 30, braillePlateThickness: 4 });
    const minBrailleHeight = 0.4 + brailleLayout(plaque).settings.brailleDotHeight;
    expect(builtDraft(plaque, { height: 0.2 }).height).toBeCloseTo(minBrailleHeight, 4);

    const bearing = makeBearing();
    expect(builtDraft(bearing, { height: 1 }).height).toBeCloseTo(MIN_BEARING_WIDTH, 4);
    expect(builtDraft(bearing, { width: 4, depth: 4 }).width).toBeCloseTo(MIN_BEARING_OUTER_DIAMETER, 4);

    const pulley = makePulley();
    const minPulleyHeight = pulleyFootprint({ ...pulley, pulleyBeltWidth: MIN_PULLEY_BELT_WIDTH }).height;
    expect(builtDraft(pulley, { height: 0.5 }).height).toBeCloseTo(minPulleyHeight, 4);

    // Inspector own-setting patch (axis undefined) must not have its setting overwritten by pulleySizedPatch.
    const bearingOwnPatch = { bearingBore: 10, ...bearingFootprint({ ...bearing, bearingBore: 10 }) };
    const inspectorRes = patchWithResizeAnchor(bearing, bearingOwnPatch, undefined, null);
    expect(inspectorRes.bearingBore).toBe(10);
    expect("bearingOuterDiameter" in inspectorRes).toBe(false);
  });

  it("keeps lying braille and bearing on the build plate in turnedLengthKeepingBottom when clamped", () => {
    // Lying bearing (rotationX: 90, OD 22 -> min.y = 0 at elevation = 7.5).
    const lyingBearing = makeBearing({ rotationX: 90, elevation: 7.5 });
    expect(worldBoxOfShapes([lyingBearing]).min.y).toBeCloseTo(0, 4);
    const bearingPatch = pulleySizedPatch(
      lyingBearing,
      turnedLengthKeepingBottom(lyingBearing, { height: 1, width: 4, depth: 4, size: 4 }, "base"),
    );
    const afterBearing = canonicalizeShape({ ...lyingBearing, ...bearingPatch });
    expect(worldBoxOfShapes([afterBearing]).min.y).toBeCloseTo(0, 3);

    // Lying braille plaque (rotationX: 90, depth 30 -> center y = 15, elevation = 15 - height / 2).
    const uprightBraille = makeBraille({ brailleText: "Hi", braillePlateWidth: 60, braillePlateDepth: 30, braillePlateThickness: 4 });
    const lyingBraille = makeBraille(
      { brailleText: "Hi", braillePlateWidth: 60, braillePlateDepth: 30, braillePlateThickness: 4 },
      { rotationX: 90, elevation: 15 - uprightBraille.height / 2 },
    );
    expect(worldBoxOfShapes([lyingBraille]).min.y).toBeCloseTo(0, 4);
    const braillePatch = pulleySizedPatch(
      lyingBraille,
      turnedLengthKeepingBottom(lyingBraille, { height: 0.2, width: 5, depth: 5, size: 5 }, "base"),
    );
    const afterBraille = canonicalizeShape({ ...lyingBraille, ...braillePatch });
    expect(worldBoxOfShapes([afterBraille]).min.y).toBeCloseTo(0, 3);
  });
});
