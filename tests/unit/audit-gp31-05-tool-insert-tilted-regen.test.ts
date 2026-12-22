// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshAabb, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { regeneratedToolInsertShape, toolDrawingFromSvg, toolDrawingPicture, toolInsertShape } from "@/lib/editorToolInsert";
import { pocketOutline, TOOL_INSERT_DEFAULTS, toolField } from "@/lib/toolInsert";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchProfile } from "@/types/layerling";

vi.mock("@/lib/editorSketchCad", async () => {
  const { createLocalId } = await import("@/lib/localIds");
  return {
    cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number) => {
      const xs = sketchProfile.points.map((point) => point.x);
      const zs = sketchProfile.points.map((point) => point.z);
      const width = Math.max(0.1, Math.max(...xs) - Math.min(...xs));
      const depth = Math.max(0.1, Math.max(...zs) - Math.min(...zs));
      return {
        id: createLocalId("sketch-extrusion"),
        name: "Sketch",
        kind: "box",
        color: "#888888",
        x: (Math.max(...xs) + Math.min(...xs)) / 2,
        z: (Math.max(...zs) + Math.min(...zs)) / 2,
        elevation: 0,
        size: width,
        width,
        depth,
        height,
        rotation: 0,
        sketchProfile,
        sketchOperation: "extrude",
      };
    },
  };
});

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const m = await manifoldModule();
  m.setup();
  rememberManifoldRuntime(m);
});

describe("Audit gp31-05: regeneratedToolInsertShape keeps lowest point for tilted inserts", () => {
  it("preserves minY on bed for tilted/lying inserts while leaving upright inserts identical", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="30mm" viewBox="0 0 60 30"><rect x="5" y="5" width="50" height="20" fill="#000"/></svg>`;
    const outline = pocketOutline(toolField(toolDrawingPicture(toolDrawingFromSvg(svg), 60), 60), 0.5, 0);
    const baseSettings = { ...TOOL_INSERT_DEFAULTS, base: "box" as const, fixedSize: true, width: 80, depth: 50, pocketDepth: 10, floor: 2 };
    const nextSettings = { ...TOOL_INSERT_DEFAULTS, base: "box" as const, fixedSize: true, width: 100, depth: 90, pocketDepth: 20, floor: 4 };
    const initial = await toolInsertShape(outline, baseSettings, 250_000);

    // Control: upright insert (with yaw rotation only) keeps exact elevation
    const upright = canonicalizeShape({ ...initial, x: 12, z: -8, elevation: 5, rotation: 35 });
    const uprightRegen = await regeneratedToolInsertShape(upright, outline, nextSettings, 250_000);
    expect(uprightRegen.elevation).toBe(5);
    expect(meshAabb(uprightRegen).minY).toBeCloseTo(meshAabb(upright).minY, 4);

    // Tilted poses: resting on the bed (minY = 0) or raised (minY = 7.5)
    for (const pose of [
      { rotation: 0, rotationX: 90, rotationZ: 0, targetMinY: 0 },
      { rotation: 45, rotationX: 30, rotationZ: 20, targetMinY: 0 },
      { rotation: 0, rotationX: 0, rotationZ: 90, targetMinY: 7.5 },
    ]) {
      const placed0 = canonicalizeShape({ ...initial, x: 15, z: -10, elevation: 0, rotation: pose.rotation, rotationX: pose.rotationX, rotationZ: pose.rotationZ });
      const b0 = meshAabb(placed0);
      const placed = canonicalizeShape({ ...placed0, elevation: pose.targetMinY - b0.minY });
      const before = meshAabb(placed);
      const regen = await regeneratedToolInsertShape(placed, outline, nextSettings, 250_000);
      const after = meshAabb(regen);
      expect(after.minY).toBeCloseTo(before.minY, 3);
      expect((after.minX + after.maxX) / 2).toBeCloseTo((before.minX + before.maxX) / 2, 3);
      expect((after.minZ + after.maxZ) / 2).toBeCloseTo((before.minZ + before.maxZ) / 2, 3);
    }
  });
});
