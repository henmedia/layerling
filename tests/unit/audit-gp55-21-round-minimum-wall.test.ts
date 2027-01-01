import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkPrint } from "@/lib/printCheck";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

const body = (id: string, patch: Partial<WorkplaneShape>) => canonicalizeShape({
  id, name: id, kind: "box", color: "#d97813", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 10, depth: 10, size: 10, height: 10, locked: false, hidden: false, ...patch,
} as WorkplaneShape);

/** A round body with a round hole in its middle, the wall between them `wall` thick. */
async function hollowed(kind: "cylinder" | "sphere", across: number, wall: number) {
  const inner = across - 2 * wall;
  const high = kind === "sphere" ? { outer: across, hole: inner, at: wall } : { outer: 6, hole: 10, at: -2 };
  const { group } = await buildGroupedShapeFromSelection([
    body("outer", { kind, width: across, depth: across, size: across, height: high.outer }),
    body("hole", { kind, hole: true, width: inner, depth: inner, size: inner, height: high.hole, elevation: high.at }),
  ], 2_000_000);
  return group!;
}
const thin = async (shape: WorkplaneShape, nozzle: number) => (await checkPrint([shape], { nozzle, overhangAngle: 45 })).thinWalls!.places.length;

describe("Audit gp55-21: round walls of exactly two lines of the nozzle", () => {
  it.each([["cylinder", 6], ["cylinder", 20], ["cylinder", 50], ["sphere", 20]] as const)("does not call them thin: %s of %d mm", async (kind, across) => {
    for (const nozzle of [0.2, 0.4, 0.6, 0.8]) expect(await thin(await hollowed(kind, across, 2 * nozzle), nozzle), `nozzle ${nozzle}`).toBe(0);
  });

  it("still calls one thin that is a few hundredths of a millimetre short, round or flat", async () => {
    for (const nozzle of [0.2, 0.4, 0.6, 0.8]) {
      const wall = 2 * nozzle - 0.02;
      expect(await thin(await hollowed("cylinder", 20, wall), nozzle), `cylinder, nozzle ${nozzle}`).toBeGreaterThan(0);
      expect(await thin(await hollowed("sphere", 20, wall), nozzle), `sphere, nozzle ${nozzle}`).toBeGreaterThan(0);
      expect(await thin(body("slab", { width: 2 * nozzle - 0.011, height: 15 }), nozzle), `slab, nozzle ${nozzle}`).toBeGreaterThan(0);
    }
  });
});
