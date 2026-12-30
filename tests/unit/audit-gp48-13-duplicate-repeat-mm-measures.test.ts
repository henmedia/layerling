import { describe, expect, it } from "vitest";
import { resizedCopy } from "@/lib/duplicateResize";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { keptProportionsPatch, scaleShapesByPercent } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

const ALL_ASSETS = [...toolbarShapeAssets, ...libraryShapeAssets];

function makeShape(kind: ShapeKind, patch: Partial<WorkplaneShape> = {}, id = `s-${kind}`): WorkplaneShape {
  const asset = ALL_ASSETS.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    ...patch,
  });
}

describe("Audit gp48-13: duplicateResize resizedCopy scales mm measures like scaleShapesByPercent", () => {
  it.each([
    ["turningKnob", () => makeShape("turningKnob"), ["turningKnobDiameter", "turningKnobCollarDiameter", "turningKnobNotchDepth"]],
    ["pipeClamp", () => makeShape("pipeClamp"), ["pipeClampDiameter", "pipeClampWall"]],
    ["cagedLadder", () => makeShape("cagedLadder"), ["ladderWidth", "ladderRail", "ladderRung", "ladderRungSpacing"]],
    ["profileBar", () => makeShape("profileBar"), ["profileBarWeb", "profileBarFlange"]],
    ["corrugatedSheet", () => makeShape("corrugatedSheet"), ["corrugatedPitch", "corrugatedThickness"]],
    ["arrow", () => makeShape("arrow"), ["arrowHead", "arrowShaft"]],
    ["houseRoof", () => makeShape("houseRoof"), ["houseRoofOverhang", "houseRoofEdge"]],
    ["shapedCylinder", () => makeShape("shapedCylinder"), ["shapedTop", "shapedBottom", "shapedTopRim", "shapedBottomRim"]],
    ["gemstone", () => makeShape("gemstone"), ["gemGirdle"]],
    ["box(boxFrame)", () => makeShape("box", { width: 40, depth: 30, height: 20, boxFrame: true, boxFrameX: 4, boxFrameY: 4, boxFrameZ: 4 }), ["boxFrameX", "boxFrameY", "boxFrameZ"]],
    ["box(taper+slope)", () => makeShape("box", { width: 40, depth: 30, height: 20, taperTopWidth: 24, taperTopDepth: 18, slopeSide: "right", slopeEnd: 10 }), ["taperTopWidth", "taperTopDepth", "slopeEnd"]],
    ["pipeFitting(elbow)", () => {
      const b = makeShape("pipeFitting");
      return canonicalizeShape({
        ...b,
        ...pipeFittingResolvedPatch(b, {
          pipeFittingType: "elbow",
          pipeFittingEndADiameter: 30,
          pipeFittingEndBDiameter: 30,
          pipeFittingEndALength: 15,
          pipeFittingEndBLength: 15,
          pipeFittingAngle: 90,
          pipeFittingBendRadius: 35,
        }),
      });
    }, ["pipeFittingEndALength", "pipeFittingEndBLength"]],
    ["egg(halves)", () => makeShape("egg", { eggHalves: true, eggFit: "slip", eggHeight: 60, eggWidth: 42 }), ["eggWidth", "eggHeight"]],
  ])("matches scaleShapesByPercent(150%) for %s", (_label, build, keys) => {
    const shape = build();
    const pctRes = scaleShapesByPercent([shape], 150, "each", () => 10_000);
    expect(pctRes.ok).toBe(true);
    if (!pctRes.ok) return;
    const byPct = canonicalizeShape({ ...shape, ...pctRes.patches[0].patch });
    const repeated = canonicalizeShape(resizedCopy(shape, { width: 1.5, depth: 1.5, height: 1.5 }));

    expect(shapeWidth(repeated)).toBeCloseTo(shapeWidth(byPct), 3);
    expect(shapeDepth(repeated)).toBeCloseTo(shapeDepth(byPct), 3);
    expect(repeated.height).toBeCloseTo(byPct.height, 3);
    for (const key of keys) {
      const a = (repeated as unknown as Record<string, unknown>)[key];
      const b = (byPct as unknown as Record<string, unknown>)[key];
      expect(a).toBeCloseTo(b as number, 3);
    }
  });
});

describe("Audit gp48-13: a copy pulled at one side or in height keeps its inner measures", () => {
  const make = (kind: string, patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...makeShapeFromAsset([...toolbarShapeAssets, ...libraryShapeAssets].find((asset) => asset.kind === kind)!), ...patch });
  it.each([
    ["arrow", { width: 1.5, depth: 1, height: 1 }],
    ["profileBar", { width: 1.5, depth: 1, height: 1 }],
    ["gemstone", { width: 1, depth: 1, height: 1.5 }],
    ["turningKnob", { width: 1, depth: 1, height: 1.5 }],
    ["houseRoof", { width: 1.5, depth: 1.5, height: 1 }],
  ])("%s", (kind, factors) => {
    const shape = make(kind);
    const own = (body: WorkplaneShape) => Object.fromEntries(Object.entries(body).filter(([key]) => !["width", "depth", "height", "size", "taperX", "taperZ", "topWidth", "topDepth"].includes(key)));
    expect(own(resizedCopy(shape, factors))).toEqual(own(shape));
  });
});

describe("Audit gp48-13: a caged ladder dragged on the grid does not jump", () => {
  it("lets its measures follow although each side is rounded by itself", () => {
    const ladder = canonicalizeShape(makeShapeFromAsset([...toolbarShapeAssets, ...libraryShapeAssets].find((asset) => asset.kind === "cagedLadder")!));
    const width = keptProportionsPatch(ladder, 1.5, 1.5, 1.5).ladderWidth!;
    expect(keptProportionsPatch(ladder, 1.49, 1.51, 1.5).ladderWidth).toBeCloseTo(width, 9);
    expect(keptProportionsPatch(ladder, 1.49, 1.51, 1.5).width).toBeUndefined();
  });
});
