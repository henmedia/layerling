import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { splitFitPlaneGroups, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoGrid } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase, shapePlacementOf } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { pictureFrameTurnLayout } from "@/lib/pictureFrame/frameHolders";
import { pictureFrameSplitKeepClear } from "@/lib/pictureFrame/frameSplitClear";
import { pictureFrameKeyholeBoxes } from "@/lib/pictureFrameShape";
import { pictureFrameSettingsPatch } from "@/lib/pictureFrameEdit";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { printerPresetById } from "@/lib/printBed";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeSplitConnectorOptions, splitConnectorDefaults, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { SPLIT_FIT_MARGIN_DEFAULT, splitFitBedOf, splitFitConnectorOverhang, splitFitConnectorReach, splitFitPlan, type SplitFitBed } from "@/lib/splitFit";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await setLanguage("en", false);
});

function frame(settings: PictureFrameSettings, place: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const shape = canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }) as WorkplaneShape);
  return { ...shape, ...pictureFrameSettingsPatch(shape, settings), ...place };
}

const ender = splitFitBedOf(printerPresetById("creality-ender-3-v2-neo"), DEFAULT_WORKPLANE_WORKSPACE);
const connectors = (patch: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions(patch, splitConnectorDefaults(null));

describe("Audit gp25-10: frameSplitClear upright Y-axis, holes, and turn buttons", () => {
  it("keeps build-height (y) cuts clear of keyhole slots on an upright picture frame", () => {
    const upright = frame({ artWidth: 297, artHeight: 420, hangers: "center" }, { rotationZ: 90 });
    const opts = connectors({ kind: "dowels" });
    const spans = pictureFrameSplitKeepClear([upright], splitFitConnectorReach(opts));
    expect(spans.some((span) => span.axis === "y")).toBe(true);
    const bed: SplitFitBed = { width: 220, depth: 220, height: 220 };
    const plan = splitFitPlan(meshForShape(upright).vertices, bed, 5, 0, spans);
    expect(plan?.status).toBe("ready");
    if (plan?.status !== "ready") return;
    const [kbox] = pictureFrameKeyholeBoxes(upright);
    const { place } = shapePlacementOf(upright);
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((b) =>
      place([b & 1 ? kbox.max[0] : kbox.min[0], b & 2 ? kbox.max[1] : kbox.min[1], b & 4 ? kbox.max[2] : kbox.min[2]]),
    );
    const yMin = Math.min(...corners.map((c) => c[1]));
    const yMax = Math.max(...corners.map((c) => c[1]));
    for (const plane of plan.planes.filter((p) => p.axis === "y")) {
      expect(plane.position < yMin || plane.position > yMax).toBe(true);
    }
  });

  it("ignores hole picture frames in pictureFrameSplitKeepClear", () => {
    const holeFrame = frame({ artWidth: 297, artHeight: 420, hangers: "center", turnButtons: "one" }, { hole: true });
    expect(pictureFrameSplitKeepClear([holeFrame], 6)).toEqual([]);
  });

  it("keeps Fit printer cuts clear of turn buttons so buttons stay whole and all connectors fit", { timeout: 120_000 }, async () => {
    const opts = connectors({ kind: "dowels" });
    const reach = splitFitConnectorReach(opts);
    for (const settings of [
      { artWidth: 297, artHeight: 420, hangers: "none" as const, turnButtons: "one" as const },
      { artWidth: 240, artHeight: 300, hangers: "center" as const, turnButtons: "one" as const },
    ]) {
      const shape = frame(settings);
      const expectedButtons = pictureFrameTurnLayout(shape.pictureFrame).buttons.length;
      const plan = splitFitPlan(
        meshForShape(shape).vertices,
        ender,
        SPLIT_FIT_MARGIN_DEFAULT,
        splitFitConnectorOverhang(opts),
        pictureFrameSplitKeepClear([shape], reach),
      );
      expect(plan?.status).toBe("ready");
      if (plan?.status !== "ready") return;
      const cut = (targets: WorkplaneShape[], plane: Parameters<typeof splitShapesByPlane>[1]) =>
        splitShapesByPlane(targets, plane, () => true, splitShapeIfCrossed, opts);
      const outcome = await splitShapesIntoGrid([shape], splitFitPlaneGroups(plan.planes, reach), plan.axes, cut);
      expect(outcome.status).toBe("done");
      if (outcome.status !== "done") return;
      expect(outcome.connectors?.tooSmall).toBe(0);
      expect(outcome.connectors?.placed).toBeGreaterThanOrEqual(4);
      // Count intact turn button components across all split frame pieces (excluding loose dowel shapes).
      const framePieces = (outcome.replacements.get(shape.id) ?? []).filter((p) => !p.name.includes("(dowels)"));
      let intactButtons = 0;
      for (const piece of framePieces) {
        const m = meshForShape(piece);
        const mm = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(m.vertices.flat()), triVerts: Uint32Array.from(m.faces.flat()) });
        mm.merge();
        const sol = new runtime.Manifold(mm);
        expect(sol.status()).toBe("NoError");
        const comps = sol.decompose();
        for (const c of comps) {
          if (c.volume() > 500 && c.volume() < 650) intactButtons += 1;
          c.delete();
        }
        sol.delete();
      }
      expect(intactButtons).toBe(expectedButtons);
    }
  });

  it("still clears the keyhole on a tight bed that has room for the keyhole but not the wider turn button", () => {
    const opts = connectors({ kind: "dowels" });
    const reach = splitFitConnectorReach(opts);
    // A3 outerWidth = 337 (half = 168.5). Bed width 193 with margin 5 => room = 183 => 14.5 mm spare.
    // Keyhole needs 12.05 mm (fits!), bottom turn button needs 20.3 mm (does not fit).
    const shape = frame({ artWidth: 297, artHeight: 420, hangers: "center", turnButtons: "one" });
    const tightBed: SplitFitBed = { width: 193, depth: 220, height: 250 };
    const plan = splitFitPlan(
      meshForShape(shape).vertices,
      tightBed,
      SPLIT_FIT_MARGIN_DEFAULT,
      splitFitConnectorOverhang(opts),
      pictureFrameSplitKeepClear([shape], reach),
    );
    expect(plan?.status).toBe("ready");
    if (plan?.status !== "ready") return;
    const [across] = plan.planes.filter((p) => p.axis === "x");
    // Must stay clear of the keyhole (-12.05), not fall back to 0!
    expect(Math.abs(across.position)).toBeGreaterThanOrEqual(12);
    expect(plan.pieceSize.x).toBeLessThanOrEqual(183 + 1e-5);
  });
});
