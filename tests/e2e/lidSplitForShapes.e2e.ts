import { beforeAll, describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A lid split over a box's dividers made from the editor's shapes (asked in the drucktipps3d.de forum): the lids and how
 * many there are come back for the editor to name in its status line, also for a box that stands turned.
 */

// Manifold loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

let lidTool: typeof import("@/lib/lidTool");
let canonicalizeShape: typeof import("@/lib/workplaneShapes").canonicalizeShape;

beforeAll(async () => {
  lidTool = await import("@/lib/lidTool");
  ({ canonicalizeShape } = await import("@/lib/workplaneShapes"));
});

function shape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({ id: "box", name: "Box", kind: "box", color: "#d97813", x: 0, z: 0, elevation: 0, size: 100, width: 100, depth: 70, height: 35, rotation: 0, ...overrides } as WorkplaneShape);
}

/**
 * A box 100 x 70 x 35 of a floor, four walls 2 mm thick and two dividers across, all turned `turn` degrees. The dividers
 * reach `reach` mm from the front to the back: 70 into the walls, 66 only up to them.
 */
function dividedBox(turn = 0, reach = 70) {
  const rad = (turn * Math.PI) / 180;
  const part = (id: string, x: number, z: number, width: number, depth: number, height: number, elevation: number) =>
    shape({ id, x: x * Math.cos(rad) + z * Math.sin(rad), z: -x * Math.sin(rad) + z * Math.cos(rad), rotation: turn, width, depth, height, elevation, size: Math.max(width, depth) });
  return [
    part("floor", 0, 0, 100, 70, 2, 0),
    part("left", -49, 0, 2, 70, 33, 2),
    part("right", 49, 0, 2, 70, 33, 2),
    part("back", 0, -34, 100, 2, 33, 2),
    part("front", 0, 34, 100, 2, 33, 2),
    part("wall1", -16, 0, 1.2, reach, 33, 2),
    part("wall2", 16, 0, 1.2, reach, 33, 2),
  ];
}

describe("a lid split over the compartments, from the editor's shapes (real Manifold kernel)", () => {
  it("hands back the lids and how many there are, labels with their compartments", async () => {
    const result = await lidTool.lidForShapes(dividedBox(), lidTool.normalizeLidOptions({ split: "custom", splitCounts: [1, 2], labelSide: "outside", labels: ["A", "B", "C"] }));
    if (!result.lid) throw new Error(result.error);
    expect(result.lids).toBe(2);
    expect(result.labels!.map((label) => label.text)).toEqual(["A", "B", "C"]);
    expect(result.rooms).toHaveLength(3);
  });

  it("splits a box that stands turned along its own sides", async () => {
    const result = await lidTool.lidForShapes(dividedBox(30), lidTool.normalizeLidOptions({ split: "each", hinge: true }));
    if (!result.lid) throw new Error(result.error);
    expect(result.lids).toBe(3);
    expect(result.hinge!.count).toBeGreaterThanOrEqual(9);
  });

  it("closes the hairline a divider only set against the wall leaves, turned, at each lid's cut", async () => {
    const result = await lidTool.lidForShapes(dividedBox(30, 66), lidTool.normalizeLidOptions({ split: "each" }));
    if (!result.lid) throw new Error(result.error);
    expect(result.lids).toBe(3);
  });

  it("names what is wrong with counts that do not add up", async () => {
    const result = await lidTool.lidForShapes(dividedBox(), lidTool.normalizeLidOptions({ split: "custom", splitCounts: [1, 1] }));
    expect(result.lid).toBeNull();
    expect(result.error).toBe(lidTool.lidErrorMessage({ code: "splitCounts", columns: 3, given: 2 }));
  });
});
