import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { previewSplitConnectors, splitFitPlaneGroups, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoGrid } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { PICTURE_FRAME_KEYHOLE } from "@/lib/pictureFrame/frameHangers";
import { pictureFrameSplitKeepClear } from "@/lib/pictureFrame/frameSplitClear";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameSettingsPatch } from "@/lib/pictureFrameEdit";
import { printerPresetById } from "@/lib/printBed";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeSplitConnectorOptions, splitConnectorDefaults, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { SPLIT_FIT_MARGIN_DEFAULT, splitFitBedOf, splitFitConnectorOverhang, splitFitConnectorReach, splitFitPlan, splitFitPositionsClearOf } from "@/lib/splitFit";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2873: a picture frame larger than the plate, cut in two by Split's Fit printer. With one hanger its keyhole
 * slot sits in the middle of the top bar, where the cut went, and the top piece got no connector: the cut face there is
 * the slot's hollow with thin walls beside it. The plane now moves beside the slot, as far as the connectors reach.
 */

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await setLanguage("en", false);
});

function frame(settings: PictureFrameSettings, place: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const shape = canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }) as WorkplaneShape);
  return { ...shape, ...pictureFrameSettingsPatch(shape, settings), ...place };
}

const ender = splitFitBedOf(printerPresetById("creality-ender-3-v2-neo"), DEFAULT_WORKPLANE_WORKSPACE);
const connectors = (patch: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions(patch, splitConnectorDefaults(null));
const a3 = { artWidth: 297, artHeight: 420 };

function planFor(shape: WorkplaneShape, options: SplitConnectorOptions) {
  const plan = splitFitPlan(meshForShape(shape).vertices, ender, SPLIT_FIT_MARGIN_DEFAULT, splitFitConnectorOverhang(options), pictureFrameSplitKeepClear([shape], splitFitConnectorReach(options)));
  if (plan?.status !== "ready") throw new Error(String(plan?.status));
  return plan;
}

describe("Split to fit keeps clear of a picture frame's keyhole slot (Discussion #2873)", () => {
  it("moves a plane out of a stretch to the nearer side the room allows, and leaves it where no side fits", () => {
    expect(splitFitPositionsClearOf([0], -100, 100, 150, [{ min: -10, max: 12 }])).toEqual([-10]);
    expect(splitFitPositionsClearOf([0], -100, 100, 150, [{ min: -12, max: 10 }])).toEqual([10]);
    // Moved to either side a piece would be longer than the room: the plane stays.
    expect(splitFitPositionsClearOf([0], -100, 100, 105, [{ min: -10, max: 10 }])).toEqual([0]);
    // Overlapping stretches are one; a plane outside them does not move.
    expect(splitFitPositionsClearOf([0, 50], -100, 100, 150, [{ min: -5, max: 2 }, { min: 1, max: 8 }])).toEqual([-5, 50]);
  });

  it("gives the stretch of the one slot in the middle of the top bar, the connectors' reach and a wall either side", () => {
    const dowels = connectors({ kind: "dowels" });
    const spans = pictureFrameSplitKeepClear([frame({ ...a3, hangers: "center" })], splitFitConnectorReach(dowels));
    const across = spans.find((span) => span.axis === "x")!;
    const half = PICTURE_FRAME_KEYHOLE.head / 2 + splitFitConnectorReach(dowels) + PICTURE_FRAME_KEYHOLE.wall;
    expect(across.min).toBeCloseTo(-half, 3);
    expect(across.max).toBeCloseTo(half, 3);
    // A frame without hangers keeps nothing clear.
    expect(pictureFrameSplitKeepClear([frame({ ...a3, hangers: "none" })], 6)).toEqual([]);
  });

  it("follows the frame where it stands and how it is turned", () => {
    const turned = pictureFrameSplitKeepClear([frame({ ...a3, hangers: "center" }, { x: 40, z: -30, rotation: 90 })], 0);
    // Turned by a quarter, the slot's narrow side lies along z, through the frame's middle there.
    const along = turned.find((span) => span.axis === "z")!;
    expect((along.min + along.max) / 2).toBeCloseTo(-30, 3);
    expect(along.max - along.min).toBeCloseTo(PICTURE_FRAME_KEYHOLE.head + 2 * PICTURE_FRAME_KEYHOLE.wall, 3);
  });

  for (const kind of ["dowels", "plugs"] as const) {
    it(`gives the top piece its ${kind} with one hanger, as with two`, { timeout: 120_000 }, async () => {
      const options = connectors({ kind });
      const one = frame({ ...a3, hangers: "center" });
      const plan = planFor(one, options);
      const [across] = plan.planes.filter((plane) => plane.axis === "x");
      // Beside the slot, still two pieces across that fit the plate.
      expect(Math.abs(across.position)).toBeGreaterThanOrEqual(PICTURE_FRAME_KEYHOLE.head / 2 + splitFitConnectorReach(options));
      expect(plan.total).toBe(6);
      expect(plan.pieceSize.x).toBeLessThanOrEqual(ender.width - 2 * SPLIT_FIT_MARGIN_DEFAULT);
      const preview = await previewSplitConnectors([one], across, options);
      // One on the top bar (towards -z) and one on the bottom bar.
      expect(preview.points.filter((point) => point[2] < 0).length).toBe(1);
      expect(preview.points.filter((point) => point[2] > 0).length).toBe(1);
      // Two hangers leave the middle solid: the plane stays there.
      const two = planFor(frame({ ...a3, hangers: "two" }), options);
      expect(two.planes.find((plane) => plane.axis === "x")?.position).toBeCloseTo(0, 6);
    });
  }

  it("cuts the frame with one hanger into pieces that all get their connectors", { timeout: 300_000 }, async () => {
    const options = connectors({ kind: "dowels" });
    const one = frame({ ...a3, hangers: "center" });
    const plan = planFor(one, options);
    const cut = (targets: WorkplaneShape[], plane: Parameters<typeof splitShapesByPlane>[1]) => splitShapesByPlane(targets, plane, () => true, splitShapeIfCrossed, options);
    const outcome = await splitShapesIntoGrid([one], splitFitPlaneGroups(plan.planes, splitFitConnectorReach(options)), plan.axes, cut);
    if (outcome.status !== "done") throw new Error(outcome.status);
    // Two on the cut across and two on each of the two cuts along: none left out.
    expect(outcome.connectors?.placed).toBe(6);
    expect(outcome.connectors?.tooSmall).toBe(0);
  });
});
