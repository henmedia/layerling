import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection, restoreGroupedChildren } from "@/lib/editorBooleans";
import { keptPartsGroup } from "@/lib/groupKeepParts";
import { groupNeedsThreadRecut, threadRecutGroup } from "@/lib/groupThreadRecut";
import { threadWallBounds } from "@/lib/threadGeometry";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const LIMIT = 250_000;

function cyl(id: string, diameter: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id, name: id, kind: "cylinder", color: "#3f8fd2",
    x: 0, z: 0, elevation: 0, rotation: 0,
    width: diameter, depth: diameter, height, size: diameter,
    ...extra,
  } as WorkplaneShape;
}

function threadPart(id: string, diameter: number, pitch: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id, name: id, kind: "thread", color: "#999999",
    x: 0, z: 0, elevation: 0, rotation: 0,
    width: diameter, depth: diameter, height, size: diameter,
    threadRole: "rod", threadDiameter: diameter, threadPitch: pitch, threadQuality: 36,
    ...extra,
  } as WorkplaneShape;
}

/**
 * Checks on the cut mesh itself that vertices in the middle axial band lie between the thread's
 * root and crest radii — proving the thread turns are physically cut into / raised on the body,
 * not swallowed into a smooth bore or smooth cylinder.
 */
function midBandRadiiInRange(shape: WorkplaneShape, minR: number, maxR: number, axis: "y" | "z" = "y"): number[] {
  const pos = shape.importedMesh!.positions;
  const radii: number[] = [];
  const halfH = (axis === "y" ? shape.height : shapeDepth(shape)) / 2;
  const lo = axis === "y" ? shape.height * 0.3 : -halfH * 0.4;
  const hi = axis === "y" ? shape.height * 0.7 : halfH * 0.4;
  for (let i = 0; i + 2 < pos.length; i += 3) {
    const x = pos[i];
    const y = pos[i + 1];
    const z = pos[i + 2];
    const along = axis === "y" ? y : z;
    if (along < lo || along > hi) continue;
    const r = axis === "y" ? Math.hypot(x, z) : Math.hypot(x, y - shape.height / 2);
    if (r >= minR && r <= maxR) radii.push(r);
  }
  return radii;
}

const build = (parts: WorkplaneShape[]) => buildGroupedShapeFromSelection(parts, LIMIT);

describe("kernel: thread on the wall of a round body grows with resized group (#3213)", () => {
  it("inside thread (102 -> 112 and multi-step 102 -> 104 -> 107 -> 112) stays cut into the bore", async () => {
    const made = (await build([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadPart("thread", 97, 4, 25, { hole: true }),
    ])).group!;
    expect(made.importedMesh).toBeTruthy();

    let current = made;
    for (const next of [104, 107, 112]) {
      const stretched: WorkplaneShape = { ...current, width: next, depth: next, size: next };
      expect(groupNeedsThreadRecut(stretched)).toBe(true);
      current = (await threadRecutGroup(stretched, build))!;
      expect(groupNeedsThreadRecut(current)).toBe(false);
    }
    expect(shapeWidth(current)).toBeCloseTo(112, 2);

    const thread = restoreGroupedChildren(current).find((p) => p.kind === "thread")!;
    const bounds = threadWallBounds(thread);
    expect(bounds.diameter).toBeCloseTo(97 * (112 / 102), 3);
    // Bore radius is 94 * (112/102) / 2 = 51.608; thread crest is ~53.255.
    // Vertices strictly outside the smooth bore (> 51.8) up to the crest prove the thread grooves are cut in.
    const grooveVerts = midBandRadiiInRange(current, 51.8, bounds.major + 0.15);
    expect(grooveVerts.length).toBeGreaterThan(40);
    expect(Math.max(...grooveVerts)).toBeGreaterThan(bounds.major - 0.25);
  });

  it("outside thread (cylinder 90, bore 80, thread 97 -> 106.7) stays raised and group is 106.7 wide", async () => {
    const made = (await build([
      cyl("body", 90, 25),
      cyl("bore", 80, 25, { hole: true }),
      threadPart("thread", 97, 4, 25),
    ])).group!;
    const stretched: WorkplaneShape = { ...made, width: 106.7, depth: 106.7, size: 106.7 };
    const recut = (await threadRecutGroup(stretched, build))!;
    expect(groupNeedsThreadRecut(recut)).toBe(false);
    expect(shapeWidth(recut)).toBeCloseTo(106.7, 2);
    expect(shapeDepth(recut)).toBeCloseTo(106.7, 2);

    const thread = restoreGroupedChildren(recut).find((p) => p.kind === "thread")!;
    const bounds = threadWallBounds(thread);
    expect(bounds.diameter).toBeCloseTo(106.7, 3);
    // Cylinder grew to 99 (r = 49.5); thread root is ~51.18, crest ~53.35.
    const teethVerts = midBandRadiiInRange(recut, bounds.minor - 0.15, bounds.major + 0.15);
    expect(teethVerts.length).toBeGreaterThan(40);
    expect(Math.max(...teethVerts)).toBeGreaterThan(bounds.major - 0.25);
    expect(Math.min(...teethVerts)).toBeLessThan(bounds.minor + 0.25);
  });

  it("keepParts (102 -> 112) cuts the thread into the grown 104 mm bore", async () => {
    const made = {
      ...(await build([
        cyl("body", 102, 25),
        cyl("bore", 94, 25, { hole: true }),
        threadPart("thread", 97, 4, 25, { hole: true }),
      ])).group!,
      groupResize: "keepParts" as const,
    };
    const resized: WorkplaneShape = { ...made, width: 112, depth: 112, size: 112 };
    const rebuilt = await keptPartsGroup(resized, async (_orig, parts) => {
      const res = await build(parts);
      return res.group ? { group: res.group, mergeWarning: "" } : { group: null, failure: "failed" };
    });
    expect(rebuilt.group).toBeTruthy();
    const group = rebuilt.group!;
    expect(groupNeedsThreadRecut(group)).toBe(false);
    const thread = restoreGroupedChildren(group).find((p) => p.kind === "thread")!;
    const bounds = threadWallBounds(thread);
    expect(bounds.diameter).toBeCloseTo(107, 3);
    // Bore grew to 104 (r = 52); thread crest is 53.5.
    const grooveVerts = midBandRadiiInRange(group, 52.2, bounds.major + 0.15);
    expect(grooveVerts.length).toBeGreaterThan(40);
    expect(Math.max(...grooveVerts)).toBeGreaterThan(bounds.major - 0.25);
  });
});
