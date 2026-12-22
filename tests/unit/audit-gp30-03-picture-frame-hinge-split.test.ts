import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { pictureFramePair } from "@/lib/pictureFrame/framePair";
import { pictureFrameSplitKeepClear } from "@/lib/pictureFrame/frameSplitClear";
import { pictureFrameHingeBoxes, pictureFrameNaturalSize, pictureFrameTriangles } from "@/lib/pictureFrameShape";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeSplitConnectorOptions, splitConnectorDefaults } from "@/lib/splitConnectors";
import { splitFitConnectorOverhang, splitFitConnectorReach, splitFitPlan, SPLIT_FIT_MARGIN_DEFAULT } from "@/lib/splitFit";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function makeFrame(settings: PictureFrameSettings): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const own = pictureFrameNaturalSize(settings);
  return {
    ...makeShapeFromAsset(asset),
    ...own,
    size: Math.max(own.width, own.depth),
    pictureFrame: settings,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
  } as WorkplaneShape;
}

describe("Audit gp30-03: pictureFrameHingeBoxes covers full knuckle reach for Split Fit-printer (#2939)", () => {
  it("keeps Split Fit-printer cut planes clear of the full hinge knuckle reach on plain and patterned-edge frames", () => {
    const cases: Array<{ label: string; settings: PictureFrameSettings; bed: number; connectors: ReturnType<typeof normalizeSplitConnectorOptions> }> = [
      {
        label: "plain no connectors",
        settings: { pictures: "hinge", artWidth: 130, artHeight: 180 },
        bed: 220,
        connectors: normalizeSplitConnectorOptions({ kind: "none" }, splitConnectorDefaults(null)),
      },
      {
        label: "waves 15 mm with dowels",
        settings: { pictures: "hinge", edge: "waves", edgeAmplitude: 15, artWidth: 130, artHeight: 180 },
        bed: 256,
        connectors: normalizeSplitConnectorOptions({ kind: "dowels" }, splitConnectorDefaults(null)),
      },
    ];
    for (const { label, settings, bed, connectors } of cases) {
      const shape = makeFrame(settings);
      const hinge = pictureFramePair(settings).hinge!;
      const boxes = pictureFrameHingeBoxes(shape);
      expect(boxes.length, `${label} boxes`).toBeGreaterThan(0);
      for (const box of boxes) {
        expect(box.min[0], `${label} box minX`).toBeLessThanOrEqual(-hinge.reach + 1e-6);
        expect(box.max[0], `${label} box maxX`).toBeGreaterThanOrEqual(hinge.reach - 1e-6);
      }

      const keepClear = pictureFrameSplitKeepClear([shape], splitFitConnectorReach(connectors));
      const plan = splitFitPlan(
        meshForShape(shape).vertices,
        { width: bed, depth: bed, height: 220 },
        SPLIT_FIT_MARGIN_DEFAULT,
        splitFitConnectorOverhang(connectors),
        keepClear,
      );
      expect(plan?.status, `${label} plan`).toBe("ready");
      if (plan?.status !== "ready") continue;
      const xCut = plan.planes.find((plane) => plane.axis === "x")!;
      expect(Math.abs(xCut.position), `${label} cut clears hinge reach`).toBeGreaterThanOrEqual(hinge.reach - 1e-6);

      // Verify on the actual Manifold mesh that cutting at xCut leaves the knuckle side intact (2 bodies, no loose severed knuckles).
      const own = pictureFrameNaturalSize(settings);
      const tris = pictureFrameTriangles({ pictureFrame: settings, ...own });
      const mesh = new runtime.Mesh({ numProp: 3, vertProperties: tris, triVerts: Uint32Array.from({ length: tris.length / 3 }, (_, i) => i) });
      mesh.merge();
      const body = new runtime.Manifold(mesh);
      const cutX = xCut.position;
      const sideHalf = cutX < 0
        ? body.intersect(runtime.Manifold.cube([1000, 1000, 1000], false).translate([cutX, -50, -500]))
        : body.intersect(runtime.Manifold.cube([1000, 1000, 1000], false).translate([cutX - 1000, -50, -500]));
      const comps = sideHalf.decompose();
      expect(comps.length, `${label} intact components on knuckle side`).toBe(2);
      for (const c of [body, sideHalf, ...comps]) c.delete();
    }
  });
});
