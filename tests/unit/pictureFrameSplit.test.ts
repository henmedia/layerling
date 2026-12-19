import { describe, expect, it } from "vitest";
import { meshForShape } from "@/lib/editorMeshCore";
import { pictureFrameSettingsPatch } from "@/lib/pictureFrameEdit";
import { printerPresetById } from "@/lib/printBed";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import { SPLIT_FIT_MARGIN_DEFAULT, splitFitBedOf, splitFitConnectorOverhang, splitFitPieceCount } from "@/lib/splitFit";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A picture frame larger than the printer (asked for in the Facebook group: the split was looked for in the frame's own
 * panel). The panel says how many pieces Split's Fit printer makes of the frame before it opens Split in that mode, from
 * splitFitPieceCount on the frame's own mesh, with the margin and the connectors Split starts with.
 */
function frame(settings: PictureFrameSettings = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const shape = canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }) as WorkplaneShape);
  return { ...shape, ...pictureFrameSettingsPatch(shape, settings) };
}

const ender = splitFitBedOf(printerPresetById("creality-ender-3-v2-neo"), DEFAULT_WORKPLANE_WORKSPACE);
const overhang = splitFitConnectorOverhang(SPLIT_CONNECTOR_DEFAULTS);
const pieces = (shape: WorkplaneShape, bed = ender) => splitFitPieceCount(meshForShape(shape).vertices, bed, SPLIT_FIT_MARGIN_DEFAULT, overhang);

describe("A picture frame against the printer's plate", () => {
  it("takes the Ender-3 V2 Neo's plate of 220 x 220 mm", () => {
    expect(ender).toMatchObject({ width: 220, depth: 220, height: 250 });
  });

  it("fits whole: a 10 x 15 cm frame, 140 x 190 mm, inside the 5 mm margin", () => {
    const shape = frame({ artWidth: 100, artHeight: 150 });
    expect([shape.width, shape.depth].map((side) => Math.round(side ?? 0)).sort()).toEqual([140, 190]);
    expect(pieces(shape)).toBe(1);
  });

  it("cuts the default 13 x 18 cm frame in two: it is 220 mm long, and the margin leaves 210", () => {
    const shape = frame();
    expect(Math.round(Math.max(shape.width ?? 0, shape.depth ?? 0))).toBe(220);
    expect(pieces(shape)).toBe(2);
  });

  it("needs six pieces for an A3 picture: 337 x 460 mm is two across and three along", () => {
    const shape = frame({ artWidth: 297, artHeight: 420 });
    expect(pieces(shape)).toBe(6);
  });

  it("is cut along its length only where only that is too long", () => {
    // 100 x 300 mm: about 150 mm across fits, about 350 mm along does not.
    expect(pieces(frame({ artWidth: 100, artHeight: 300 }))).toBe(2);
  });

  it("is not cut across its height: a frame lies flat and is lower than any build height", () => {
    expect(pieces(frame({ artWidth: 297, artHeight: 420 }), { ...ender, height: 20 })).toBe(6);
  });

  it("counts on the workplane without a printer, and has no plan when the margin leaves no room", () => {
    const shape = frame({ artWidth: 297, artHeight: 420 });
    // 240 mm of room: 337 needs two, 460 needs two.
    const workplane = splitFitBedOf(null, { width: 250, depth: 250 });
    expect(pieces(shape, workplane)).toBe(4);
    expect(splitFitPieceCount(meshForShape(shape).vertices, { width: 10, depth: 10, height: 0 }, SPLIT_FIT_MARGIN_DEFAULT, overhang)).toBeNull();
  });

  it("has no plan for more pieces than Fit printer cuts at once", () => {
    const huge = frame({ artWidth: 1500, artHeight: 1500 });
    expect(splitFitPieceCount(meshForShape(huge).vertices, { width: 40, depth: 40, height: 0 }, 0, 0)).toBeNull();
  });
});
