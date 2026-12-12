import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, manifoldFromMeshData, splitShapeByPlane } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import type { WorkplaneShape } from "@/types/layerling";

// Antigravity round 39, point 9: the lip's stands were cut back to the plus half exactly at the plane, so on a tilted cut
// the minus half they were added to came out as the body and hollow shells of no volume where the two faces met.

const lip = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "lip" as const };

function shape(id: string, kind: string, width: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind, color: "#2f9bd8", x: 0, z: 0, elevation: 0, size: width, width, depth: width, height, rotation: 0, locked: false, hidden: false, sides: 96, ...extra } as WorkplaneShape;
}

async function tube(outer: number, bore: number) {
  const built = await buildGroupedShapeFromSelection([shape("outer", "cylinder", outer, 40), shape("bore", "cylinder", bore, 60, { elevation: -10, hole: true })], 400_000);
  if (!built.group) throw new Error("no tube");
  return built.group;
}

/** The plane's normal tipped from straight up by `ax` degrees about x and `az` about z. */
function tipped(ax: number, az: number): { axis: "y"; normal: [number, number, number]; position: number } {
  const a = (ax * Math.PI) / 180;
  const b = (az * Math.PI) / 180;
  const n: [number, number, number] = [-Math.sin(b) * Math.cos(a), Math.cos(b) * Math.cos(a), Math.sin(a)];
  const length = Math.hypot(...n);
  return { axis: "y", normal: [n[0] / length, n[1] / length, n[2] / length], position: 20 };
}

async function pieces(body: WorkplaneShape) {
  const runtime = await getManifoldRuntime();
  const solid = manifoldFromMeshData(runtime, meshForShape(body));
  const parts = solid.decompose();
  const volumes = parts.map((part) => part.volume());
  parts.forEach((part) => part.delete());
  solid.delete();
  return volumes;
}

describe("a tilted tube split with a lip", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  // 20° and 12° came out as the body and a shell of no volume before.
  for (const [ax, az] of [[20, 0], [0, 12], [15, 10], [0, 0]]) {
    it(`leaves the half with the lip one piece at ${ax}°, ${az}°`, async () => {
      const result = await splitShapeByPlane(await tube(40, 32), tipped(ax, az), lip);
      if (!result.parts) throw new Error(result.error);
      const [plus, minus] = result.parts;
      expect(await pieces(minus)).toHaveLength(1);
      expect(await pieces(plus)).toHaveLength(1);
    });
  }
});
