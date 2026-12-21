import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { splitFitPlaneGroups, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoGrid } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { pictureFrameSplitKeepClear } from "@/lib/pictureFrame/frameSplitClear";
import { pictureFrameKeyholeBoxes } from "@/lib/pictureFrameShape";
import { pictureFrameSettingsPatch } from "@/lib/pictureFrameEdit";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { dovetailGrooveDepth, normalizeSplitConnectorOptions, splitConnectorDefaults, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { SPLIT_FIT_MARGIN_DEFAULT, splitFitConnectorOverhang, splitFitConnectorReach, splitFitPlan, type SplitFitBed } from "@/lib/splitFit";
import { canonicalizeShape } from "@/lib/workplaneShapes";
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

const connectors = (patch: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions(patch, splitConnectorDefaults(null));

describe("Audit gp25-10: splitFit round-bed keepClear and 1D connector reach", () => {
  it("keeps the corner piece diagonal within the round bed reach when both x and z shift clear", () => {
    // 260 x 260 box on a 210 mm round bed with 5 mm margin (usable diameter = 200 mm).
    // Even 2x2 split gives 130 x 130 (diag 183.85 <= 200); roomBeside(130) = 151.98 on each axis.
    // Shifting BOTH x and z by 20 mm would produce a 150 x 150 piece (diag 212.13 > 200 and > 210 bed!).
    const pts: Array<[number, number, number]> = [
      [-130, 0, -130], [130, 0, -130], [-130, 0, 130], [130, 0, 130],
      [-130, 16, -130], [130, 16, -130], [-130, 16, 130], [130, 16, 130],
    ];
    const bed: SplitFitBed = { width: 210, depth: 210, height: 200, round: true };
    const plan = splitFitPlan(pts, bed, 5, 0, [
      { axis: "x", min: -20, max: 20 },
      { axis: "z", min: -20, max: 20 },
    ]);
    expect(plan?.status).toBe("ready");
    if (plan?.status !== "ready") return;
    const usableDiameter = 210 - 2 * 5;
    expect(Math.hypot(plan.pieceSize.x, plan.pieceSize.y)).toBeLessThanOrEqual(usableDiameter + 1e-5);
    // Single-axis shift on the same round bed still moves cleanly out of the stretch.
    const single = splitFitPlan(pts, bed, 5, 0, [{ axis: "x", min: -20, max: 20 }]);
    expect(single?.status).toBe("ready");
    if (single?.status === "ready") {
      expect(Math.abs(single.planes.find((p) => p.axis === "x")!.position)).toBeCloseTo(20, 6);
      expect(Math.hypot(single.pieceSize.x, single.pieceSize.y)).toBeLessThanOrEqual(usableDiameter + 1e-5);
    }
  });

  it("reports connector reach for 1D connectors (dovetail, lip, teeth) and keeps existing kinds unchanged", () => {
    const dovetail = connectors({ kind: "dovetail", dovetailDepth: 6, clearance: 0.2 });
    const lip = connectors({ kind: "lip", depth: 5 });
    const teeth = connectors({ kind: "teeth", teethDepth: 8 });
    expect(splitFitConnectorReach(dovetail)).toBeCloseTo(dovetailGrooveDepth(dovetail), 6);
    expect(splitFitConnectorReach(lip)).toBeCloseTo(5, 6);
    expect(splitFitConnectorReach(teeth)).toBeCloseTo(4, 6);
    // Existing kinds stay exact.
    expect(splitFitConnectorReach(connectors({ kind: "dowels", depth: 6, clearance: 0.2 }))).toBeCloseTo(6.3, 6);
    expect(splitFitConnectorReach(connectors({ kind: "none" }))).toBe(0);
  });

  it("gives a 1D split frame with a center hanger its dovetail on the top bar and keeps teeth out of the keyhole", { timeout: 60_000 }, async () => {
    const bed: SplitFitBed = { width: 220, depth: 220, height: 250 };
    const shape = frame({ artWidth: 300, artHeight: 150, hangers: "center" });
    const [kbox] = pictureFrameKeyholeBoxes(shape);

    // Dovetail: both top and bottom bars get their tongue/groove (placed = 2, tooThin = 0).
    const dovetailOpts = connectors({ kind: "dovetail", dovetailDepth: 4 });
    const dtPlan = splitFitPlan(
      meshForShape(shape).vertices,
      bed,
      SPLIT_FIT_MARGIN_DEFAULT,
      splitFitConnectorOverhang(dovetailOpts),
      pictureFrameSplitKeepClear([shape], splitFitConnectorReach(dovetailOpts)),
    );
    expect(dtPlan?.status).toBe("ready");
    if (dtPlan?.status !== "ready") return;
    const cutDt = (targets: WorkplaneShape[], p: Parameters<typeof splitShapesByPlane>[1]) =>
      splitShapesByPlane(targets, p, () => true, splitShapeIfCrossed, dovetailOpts);
    const dtOutcome = await splitShapesIntoGrid([shape], splitFitPlaneGroups(dtPlan.planes, splitFitConnectorReach(dovetailOpts)), dtPlan.axes, cutDt);
    expect(dtOutcome.status).toBe("done");
    if (dtOutcome.status === "done") {
      expect(dtOutcome.connectors?.placed).toBe(2);
      expect(dtOutcome.connectors?.tooThin ?? 0).toBe(0);
    }

    // Teeth: left half's teeth must not penetrate into the keyhole box and right half must keep genus 0 (no pierced keyhole wall).
    const teethOpts = connectors({ kind: "teeth", teethDepth: 4 });
    const tPlan = splitFitPlan(
      meshForShape(shape).vertices,
      bed,
      SPLIT_FIT_MARGIN_DEFAULT,
      splitFitConnectorOverhang(teethOpts),
      pictureFrameSplitKeepClear([shape], splitFitConnectorReach(teethOpts)),
    );
    expect(tPlan?.status).toBe("ready");
    if (tPlan?.status !== "ready") return;
    const cutT = (targets: WorkplaneShape[], p: Parameters<typeof splitShapesByPlane>[1]) =>
      splitShapesByPlane(targets, p, () => true, splitShapeIfCrossed, teethOpts);
    const tOutcome = await splitShapesIntoGrid([shape], splitFitPlaneGroups(tPlan.planes, splitFitConnectorReach(teethOpts)), tPlan.axes, cutT);
    expect(tOutcome.status).toBe("done");
    if (tOutcome.status === "done") {
      const pieces = tOutcome.replacements.get(shape.id) ?? [];
      const right = pieces.find((p) => Math.max(...meshForShape(p).vertices.map((v) => v[0])) > 10)!;
      const left = pieces.find((p) => p !== right)!;
      const leftMaxXTop = Math.max(...meshForShape(left).vertices.filter((v) => v[2] < -60).map((v) => v[0]));
      expect(leftMaxXTop).toBeLessThan(kbox.min[0] - 1);
      const rm = meshForShape(right);
      const mm = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(rm.vertices.flat()), triVerts: Uint32Array.from(rm.faces.flat()) });
      mm.merge();
      const sol = new runtime.Manifold(mm);
      expect(sol.status()).toBe("NoError");
      expect(sol.genus()).toBe(0);
      sol.delete();
    }
  });
});
