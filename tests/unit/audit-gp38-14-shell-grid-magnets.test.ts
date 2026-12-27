import { describe, expect, it } from "vitest";
import { MAGNET_POCKET_WALL, magnetsMeetGridCells } from "@/lib/shellGridMagnets";
import type { LidShapeMagnets } from "@/lib/lidTool";
import type { WorkplaneShape } from "@/types/layerling";

const gridBox = (extra: Partial<WorkplaneShape> = {}) => ({
  x: 0,
  z: 0,
  rotation: 0,
  edgeTreatmentHistory: [{ feature: { kind: "shell", amount: 2, shellGrid: { cells: 999 } } }],
  ...extra,
}) as unknown as WorkplaneShape;

describe("Audit gp38-14: shellGridMagnets respects body rotation, box post yaw sign, and corner screw reach", () => {
  it("rotates Gridfinity cells with a turned 2x1 box (90 deg) and 1x1 box (45 deg)", () => {
    // 90 x 50 box turned 90 deg: 2x1 cells lie along world Z at (0, +-21), pockets in its corners at (+-20.69, +-40.69) overlap them.
    const rect90 = gridBox({ rotation: 90 });
    const pockets90 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => ({
      kind: "cylinder",
      x: sx * 20.69,
      z: sz * 40.69,
      width: 6.2,
      depth: 6.2,
    }) as unknown as WorkplaneShape);
    expect(magnetsMeetGridCells(rect90, { pockets: pockets90, posts: [] }, 90, 50)).toBe(true);

    // 50 x 50 box turned 45 deg: corners stand on world axes at +-29.26, inside the rotated 1x1 socket corners (20.75 * sqrt(2) = 29.34).
    const sq45 = gridBox({ rotation: 45 });
    const pockets45 = [[0, 29.26], [29.26, 0], [0, -29.26], [-29.26, 0]].map(([x, z]) => ({
      kind: "cylinder",
      x,
      z,
      width: 6.2,
      depth: 6.2,
    }) as unknown as WorkplaneShape);
    expect(magnetsMeetGridCells(sq45, { pockets: pockets45, posts: [] }, 50, 50)).toBe(true);

    // A 102 x 60 box turned 90 deg has room for 2x1 cells clear of 6.2 mm pockets in its corners at (+-25.7, +-46.7).
    const clear90 = gridBox({ rotation: 90 });
    const clearPockets90 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => ({
      kind: "cylinder",
      x: sx * 25.7,
      z: sz * 46.7,
      width: 6.2,
      depth: 6.2,
    }) as unknown as WorkplaneShape);
    expect(magnetsMeetGridCells(clear90, { pockets: clearPockets90, posts: [] }, 102, 60)).toBe(false);
  });

  it("uses Three.js +Y rotation sign for turned box posts", () => {
    // Box post at (25, 22.5), width 12, depth 2, rotation +45 deg (Three.js +Y yaw):
    // corners are (20.05, 26.04), (28.54, 17.55), (29.95, 18.96), (21.46, 27.45) - all outside [-20.75, 20.75]^2.
    const boxPost = { kind: "box", x: 25, z: 22.5, width: 12, depth: 2, rotation: 45 } as unknown as WorkplaneShape;
    expect(magnetsMeetGridCells(gridBox(), { pockets: [], posts: [boxPost] }, 50, 50)).toBe(false);
    // At -45 deg, the long axis tilts toward (0, 0) and enters [-20.75, 20.75]^2.
    const inwardPost = { kind: "box", x: 25, z: 22.5, width: 12, depth: 2, rotation: -45 } as unknown as WorkplaneShape;
    expect(magnetsMeetGridCells(gridBox(), { pockets: [], posts: [inwardPost] }, 50, 50)).toBe(true);
  });

  it("checks corner screw post reach when posts are a single mesh", () => {
    // M3 corner screw: hole 4, wall 1.6, head 6.3 -> reach = max(2 + 1.6, 3.15 + 0.8) = 3.95 mm.
    // Pocket at (23.07, 23.07) is 3.28 mm from cell corner (20.75, 20.75): outside 2 + MAGNET_POCKET_WALL (3.2) but inside 3.95.
    const meshPost = { kind: "mesh", x: 0, z: 0, width: 60, depth: 60 } as unknown as WorkplaneShape;
    const pockets = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => ({
      kind: "cylinder",
      x: sx * 23.07,
      z: sz * 23.07,
      width: 4,
      depth: 4,
    }) as unknown as WorkplaneShape);
    const magnets: LidShapeMagnets = {
      pockets,
      posts: [meshPost],
      cornerScrews: { hole: 4, depth: 6.7, wall: 1.6, shaft: 3.4, head: 6.3, sink: 1.45 },
    };
    expect(Math.hypot(23.07 - 20.75, 23.07 - 20.75)).toBeGreaterThan(2 + MAGNET_POCKET_WALL);
    expect(magnetsMeetGridCells(gridBox(), magnets, 60, 60)).toBe(true);
  });
});
