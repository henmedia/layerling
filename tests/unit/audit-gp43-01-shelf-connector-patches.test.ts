import { describe, expect, it } from "vitest";
import {
  shelfConnectorMcpUpdatePatch,
  shelfConnectorResolvedPatch,
  shelfConnectorScaledPatch,
  shelfConnectorSizedPatch,
} from "@/lib/shelfConnector";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import type { WorkplaneShape } from "@/types/layerling";

const scAsset = () => {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "shelfConnector");
  if (!asset) throw new Error("shelfConnector asset missing");
  return asset;
};

describe("Audit gp43-01: shelfConnector position preservation and baked-shape guards", () => {
  it("keeps explicit x, z, elevation when combined with armLength or type changes", () => {
    const corner = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, { shelfConnectorType: "corner" });
    const movedAndResized = shelfConnectorMcpUpdatePatch(
      corner,
      { x: 50, z: 40, elevation: 12, shelfConnectorArmLength: 60 },
      { x: 50, z: 40, elevation: 12, shelfConnectorArmLength: 60 },
    );
    expect(movedAndResized.x).toBe(50);
    expect(movedAndResized.z).toBe(40);
    expect(movedAndResized.elevation).toBe(12);
    expect(movedAndResized.shelfConnectorArmLength).toBe(60);

    // Omitting x/z still keeps the node stationary via shelfConnectorNodeKeepPatch
    const onlyResized = shelfConnectorResolvedPatch(corner, { shelfConnectorArmLength: 60 });
    expect(onlyResized.x).toBe(15);
    expect(onlyResized.z).toBe(15);

    // Partial explicit coordinate (only x) keeps x and still node-keeps z
    const onlyX = shelfConnectorResolvedPatch(corner, { x: 75, shelfConnectorArmLength: 60 });
    expect(onlyX.x).toBe(75);
    expect(onlyX.z).toBe(15);
  });

  it("does not snap baked (split/filleted/hollowed) shelfConnector dimensions back to the parametric plan", () => {
    const straight = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, { shelfConnectorType: "straight" });
    const splitPiece: WorkplaneShape = {
      ...straight,
      width: 28,
      depth: 24.4,
      height: 28,
      importedMesh: { vertices: [[0, 0, 0]], faces: [[0, 0, 0]] },
    };

    const sized = shelfConnectorSizedPatch(splitPiece, { width: 42, depth: 36.6, height: 42 });
    expect(sized.width).toBe(42);
    expect(sized.depth).toBe(36.6);
    expect(sized.height).toBe(42);

    const scaled = shelfConnectorScaledPatch(splitPiece, 1.5, 1.5, 1.5);
    expect(scaled).toEqual({});

    const mcp = shelfConnectorMcpUpdatePatch(splitPiece, { width: 35 }, { width: 35 });
    expect(mcp.width).toBe(35);
    expect(mcp.depth).toBeUndefined();

    // scaleShapesByPercent scales the baked piece uniformly without snapping depth back
    const pct = scaleShapesByPercent([splitPiece], 150, "each", () => 1000);
    expect(pct.ok).toBe(true);
    if (pct.ok) {
      expect(pct.patches[0].patch.width).toBeCloseTo(42, 3);
      expect(pct.patches[0].patch.depth).toBeCloseTo(36.6, 3);
      expect(pct.patches[0].patch.height).toBeCloseTo(42, 3);
    }

    // Same guard for cadBrep (filleted/hollowed exact body)
    const filleted: WorkplaneShape = {
      ...straight,
      cadBrep: "BREP_DATA",
    };
    expect(shelfConnectorSizedPatch(filleted, { width: 70, depth: 30 })).toEqual({ width: 70, depth: 30 });
    expect(shelfConnectorScaledPatch(filleted, 1.2)).toEqual({});
    expect(shelfConnectorMcpUpdatePatch(filleted, { width: 70 }, { width: 70 })).toEqual({ width: 70 });
  });
});
