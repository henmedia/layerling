import { describe, expect, it } from "vitest";
import { groupedShape, groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { holePatternCustomFootprint } from "@/lib/holePatternShapes";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { SHAPED_CYLINDER_KEYS } from "@/lib/shapedCylinder";
import { normalizeWorkspaceSettings, type ShapeCustomization } from "@/lib/workplaneSettings";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/* The shaped cylinder (Discussion #3065) in a resized group, scaled by percent, saved as default and as the hole of a pattern. */

/** What its mesh encloses. */
const volume = (shape: WorkplaneShape) => {
  const { vertices, faces } = meshForShape(shape);
  return Math.abs(faces.reduce((sum, [a, b, c]) => {
    const [p, q, r] = [vertices[a], vertices[b], vertices[c]];
    return sum + (p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }, 0));
};
const asset = shapeDefaultsAsset("shapedCylinder")!;
const shaped = (more: Partial<WorkplaneShape> = {}) => ({ ...makeShapeFromAsset(asset), id: "shaped", x: 0, z: 0, elevation: 0, width: 40, depth: 40, size: 40, height: 14, ...more }) as WorkplaneShape;

const PARTS: Record<string, Partial<WorkplaneShape>> = {
  "a dome": { shapedTop: 6, shapedTopRim: 0, shapedBottomRim: 0 },
  "a dish that follows": { shapedTop: -4, shapedBottomMode: "follow", shapedTopRim: 0, shapedBottomRim: 0 },
  "a lens": { shapedTop: 3, shapedBottomMode: "mirror", shapedTopRim: 0, shapedBottomRim: 0 },
  "a ring": { shapedTop: 3, shapedWall: 6, shapedTopRim: 0, shapedBottomRim: 0 },
  "a bean": { width: 50, depth: 34, size: 50, shapedTop: 4, shapedSide: -45, shapedWidest: 40, shapedFullness: 30, shapedTopRim: 0, shapedBottomRim: 0 },
  "one with rims": { shapedTop: 4, shapedBottom: -2, shapedTopRim: 1.5, shapedBottomRim: 1 },
  "a ring with rims": { shapedTop: 4, shapedWall: 8, shapedTopRim: 1.5, shapedBottomRim: 1 },
};

describe("a shaped cylinder grows as a whole", () => {
  it.each(Object.entries(PARTS))("scaled by percent: %s", (_, part) => {
    const before = shaped(part);
    for (const percent of [50, 200]) {
      const result = scaleShapesByPercent([before], percent, "together", () => 1000);
      if (!result.ok) throw new Error(result.reason);
      const after = { ...before, ...result.patches[0].patch };
      expect(volume(after) / (volume(before) * (percent / 100) ** 3)).toBeCloseTo(1, 2);
    }
  });
});

describe("a resized group with a shaped cylinder opens into its parts only where they are what it is drawn as", () => {
  const box = { ...makeShapeFromAsset(shapeDefaultsAsset("box")!), id: "box", x: 45, z: 0, elevation: 0, width: 20, depth: 60, height: 30, size: 60 } as WorkplaneShape;
  const opens = (part: Partial<WorkplaneShape>, scale: [number, number, number]) => {
    const child = shaped(part);
    const whole = groupedShape([child, box], [child.id, box.id])!;
    const group = { ...whole, width: shapeWidth(whole) * scale[0], height: whole.height * scale[1], depth: shapeDepth(whole) * scale[2] } as WorkplaneShape;
    const share = volume(restoreGroupedChildren(group)[0]) / (volume(child) * scale[0] * scale[1] * scale[2]);
    return { opens: groupOpensAsDrawn(group), sameBody: Math.abs(share - 1) < 0.01 };
  };

  it.each(Object.keys(PARTS).flatMap((name) => [[name, 0.5], [name, 2]] as const))("%s, x%d all round", (name, factor) => {
    expect(opens(PARTS[name], [factor, factor, factor])).toEqual({ opens: true, sameBody: true });
  });
  it.each(["a dome", "a dish that follows", "a lens", "a bean", "a ring"])("%s, higher", (name) => {
    expect(opens(PARTS[name], [1, 2, 1])).toEqual({ opens: true, sameBody: true });
  });
  it("a dome, wider: an oval dome", () => {
    expect(opens(PARTS["a dome"], [2, 1, 1])).toEqual({ opens: true, sameBody: true });
  });
  it("a ring, wider: its one wall thickness is drawn uneven", () => {
    expect(opens(PARTS["a ring"], [2, 1, 1]).opens).toBe(false);
  });
});

describe("a shaped cylinder saved as default", () => {
  it.each(Object.entries(PARTS))("starts as it was saved: %s", (_, part) => {
    const shape = shaped(part);
    const entry = shapeDefaultsFromShape(shape);
    const read = entry ? normalizeWorkspaceSettings({ shapeCustomizations: { shapedCylinder: entry } }).shapeCustomizations.shapedCylinder : {};
    const next = makeShapeFromAsset(asset, undefined, read as ShapeCustomization);
    for (const key of [...SHAPED_CYLINDER_KEYS, "width", "depth", "height"] as const) expect([key, next[key]]).toEqual([key, shape[key]]);
  });
});

describe("a shaped cylinder as the hole of a pattern", () => {
  it("counts as round only while its outline is", () => {
    expect(holePatternCustomFootprint(shaped({ hole: true })).customRound).toBe(true);
    expect(holePatternCustomFootprint(shaped({ hole: true, shapedSide: -45 })).customRound).toBe(false);
    expect(holePatternCustomFootprint(shaped({ hole: true, shapedFullness: 60 })).customRound).toBe(false);
  });
});
