import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { checkClearance, CLEARANCE_DEFAULT_THRESHOLD_MM, CLEARANCE_SEARCH_MM, normalizeClearanceOptions } from "@/lib/clearanceCheck";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkPrint, normalizePrintCheckOptions, PRINT_CHECK_DEFAULT_NOZZLE_MM, printCheckFloating } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function rotatedBox(id: string, x: number, elevation: number, z: number, rotationZ = 45): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#4d96ff",
    x,
    z,
    elevation,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    rotationX: 0,
    rotationZ,
    hole: false,
    locked: false,
    hidden: false,
  } as unknown as WorkplaneShape;
}

describe("audit 13: closestPointToGeometry distance guard and option coercion", () => {
  it("normalizeClearanceOptions and normalizePrintCheckOptions treat null and empty string as missing", () => {
    const c = normalizeClearanceOptions({
      threshold: null as unknown as number,
      searchLength: "" as unknown as number,
      triangleLimit: null as unknown as number,
    });
    expect(c.threshold).toBe(CLEARANCE_DEFAULT_THRESHOLD_MM);
    expect(c.searchLength).toBe(CLEARANCE_SEARCH_MM);
    expect(c.triangleLimit).toBe(250_000);

    expect(normalizePrintCheckOptions({ nozzle: null as unknown as number }).nozzle).toBe(PRINT_CHECK_DEFAULT_NOZZLE_MM);
    expect(normalizePrintCheckOptions({ nozzle: "" as unknown as number }).nozzle).toBe(PRINT_CHECK_DEFAULT_NOZZLE_MM);
  });

  it("checkClearance counts rotated boxes with AABBs near but true gap > searchLength as clear, not fine", async () => {
    // 20x20x20 box rotated 45 deg around Z has half-width 10*sqrt(2) ~= 14.142 in X and Y.
    // Place A at (x=0, elev=0) and B at (x=25, elev=25): AABBs overlap,
    // while actual face-to-face gap along (1,1,0) is 25*sqrt(2) - 20 ~= 15.36 mm >> searchLength (5 mm).
    const a = rotatedBox("box-a", 0, 0, 0);
    const b = rotatedBox("box-b", 25, 25, 0);
    const res = await checkClearance([a, b], { searchLength: 5 });
    expect(res.fine).toHaveLength(0);
    expect(res.tight).toHaveLength(0);
    expect(res.touching).toHaveLength(0);
    expect(res.clearCount).toBe(1);
  });

  it("checkPrint still flags a floating rotated box whose AABB is within touch tolerance of a standing box", async () => {
    // Standing 45-deg rotated box A at (x=0, elev=0); floating 45-deg rotated box B at (x=25, elev=25).
    // Their AABBs overlap in X and Y, while their true surface distance is ~15.36 mm >> 0.05 mm!
    const standing = rotatedBox("standing", 0, 0, 0);
    const floating = rotatedBox("floating", 25, 25, 0);
    const res = await checkPrint([standing, floating]);
    const floaters = printCheckFloating(res);
    expect(floaters).toHaveLength(1);
    expect(floaters[0].ids).toContain("floating");
  });
});
