import { expect, it } from "vitest";
import { makeRuinShape, verifyBrickRuinCase } from "./helpers/brickRuinHarness";
import { normalizeRuinSettings } from "@/lib/brickRuin";
import { openedRuinHouse, ruinedHouse, ruinResult } from "@/lib/editorBrickRuin";
import { bodyWithLooseBricks } from "@/lib/editorLooseBricks";
import { exportBodiesWithLooseHoles, exportFaceColors, expandBundles, multicolorExportSolids } from "@/lib/editorBooleans";
import { normalizePaintStroke } from "@/lib/paint";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";

/*
 * A brick wall broken into a ruin (Discussion #3107): straight & 0-roughness cases plus painted wall.
 * Turned ragged cases live in brickRuinRagged.e2e.ts so CI runs them in parallel.
 */

it.each([[0, 0, 1], [33, 0, 1], [0, 1, 1]])(
  "leaves an exact wall and the bricks that stay, turned by %i degrees, %f rough (break %i)",
  async (rotation, rough, seed) => {
    await verifyBrickRuinCase(rotation, rough, seed);
  },
  120_000,
);

it("keeps paint on a wall broken under loose bricks", async () => {
  const red = "#d41721";
  const stroke = normalizePaintStroke({ mode: "fill", size: [60, 30, 6], color: red, point: [0, 15, 3], normal: [0, 0, 1] })!;
  const wall = makeRuinShape("box", { id: "painted-wall", name: "Painted wall", color: "#3b82f6", width: 60, depth: 6, size: 60, height: 30, paint: [stroke] });
  const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
  const house = (await bodyWithLooseBricks(wall, wall, settings, [wall])).made!;
  const ball = makeRuinShape("sphere", { id: "cover", x: 30, z: 0, elevation: 14, width: 34, depth: 34, size: 34, height: 34 });
  const opened = openedRuinHouse(house);
  const result = await ruinResult(opened, ball, normalizeRuinSettings({}));
  const ruin = await ruinedHouse(opened, result, 200_000);
  const wallPart = expandBundles([ruin])[0];
  expect(wallPart.multicolor).toBe(true);
  const exported = await exportBodiesWithLooseHoles([wallPart], { painted: true });
  const faceColors = exportFaceColors(exported.meshes[0], multicolorExportSolids(wallPart), wallPart.color);
  expect(faceColors.map((c) => c.toLowerCase())).toContain(red);
}, 300_000);
