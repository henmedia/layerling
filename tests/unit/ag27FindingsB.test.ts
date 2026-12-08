import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { plateCenterX, plateCenterZ } from "@/lib/buildPlates";
import { dragReach } from "@/lib/dragReach";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { originDimensionOrigin, workplaneSnapCenters } from "@/lib/plateOrigins";
import type { WorkplaneShape } from "@/types/layerling";

// Antigravity round 27, findings 6, 8, 11, 14 and 16.

const viewport = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/WorkplaneViewport.tsx", import.meta.url)), "utf8");

const threePlates = { width: 200, depth: 160, plates: ["", "", ""] };
const base = horizontalPlacementWorkplane();
const face: PlacementWorkplane = { ...base, origin: { x: 10, y: 20, z: 5 } };
const cube = (x: number, z = 0): WorkplaneShape => ({ id: `c${x}`, kind: "box", x, z, width: 20, depth: 20, height: 20, elevation: 0, rotation: 0, color: "#fff" } as unknown as WorkplaneShape);

describe("a drag reaches every plate (finding 6)", () => {
  it("reaches one plate width past the last plate, not the first", () => {
    // Plate 3 lies at 340..540 mm; the old limit stopped at 300 mm.
    expect(dragReach(threePlates, []).x).toBe(540 + 200);
    expect(dragReach({ ...threePlates, platesPerRow: 1 }, []).z).toBe(2 * 180 + 80 + 160);
  });

  it("stays as it was with one plate", () => {
    expect(dragReach({ width: 200, depth: 160 }, [])).toEqual({ x: 300, z: 240 });
  });

  it("works its reach out again when the plates change", () => {
    expect(viewport).toMatch(/cached\.plates !== bounds\.plates \|\| cached\.platesPerRow !== bounds\.platesPerRow/);
  });
});

describe("the distances to the origin count from the body's own plate (finding 8)", () => {
  it("measures a body on plate 2 from the middle of plate 2", () => {
    const origin = originDimensionOrigin(threePlates, base, [cube(220)]);
    expect(origin).toEqual({ x: plateCenterX(threePlates, 1), y: 0, z: plateCenterZ(threePlates, 1) });
    expect(origin.x).toBe(220);
  });

  it("keeps the workplane's origin with one plate or on a workplane of its own", () => {
    expect(originDimensionOrigin({ width: 200, depth: 160 }, base, [cube(220)])).toBe(base.origin);
    expect(originDimensionOrigin(threePlates, face, [cube(220)])).toBe(face.origin);
  });

  it("is used for the overlay", () => {
    expect(viewport).toMatch(/originFrameForShapes\(shapes, \{ \.\.\.workplane, origin: originDimensionOrigin\(workspace, workplane, shapes\) \}, accuracy\)/);
  });
});

describe("a moved body snaps to the middle of every plate (finding 11)", () => {
  it("gives the middle of each plate on the plain plate", () => {
    expect(workplaneSnapCenters(threePlates, base)).toEqual([{ x: 0, z: 0 }, { x: 220, z: 0 }, { x: 440, z: 0 }]);
    expect(workplaneSnapCenters({ ...threePlates, platesPerRow: 2 }, base)).toEqual([{ x: 0, z: 0 }, { x: 220, z: 0 }, { x: 0, z: 180 }]);
  });

  it("gives only the origin of a workplane of its own", () => {
    expect(workplaneSnapCenters(threePlates, face)).toEqual([{ x: 10, z: 5 }]);
  });

  it("is what moveSnapTargets snaps to", () => {
    expect(viewport).toMatch(/\.\.\.\[\.\.\.points, \.\.\.workplaneSnapCenters\(workspace, workplane\)\]/);
  });
});

describe("a paint stroke ends cleanly (finding 14)", () => {
  it("frees the editor when the tool closes during a stroke", () => {
    expect(viewport).toMatch(/const dropPaintStroke = useCallback\([\s\S]{0,600}onInteractionActiveChangeRef\.current\?\.\(false\);/);
    expect(viewport).toMatch(/dropPaintStroke\("brush"\);\s*if \(paintPick\?\.mode !== "magnet"/);
    expect(viewport).toMatch(/if \(paintPick\?\.mode === "lasso" \|\| surfaceRegionDrawing\) return;\s*dropPaintStroke\("lasso"\);/);
  });

  it("lets Escape throw the stroke away", () => {
    expect(viewport).toMatch(/event\.key === "Escape" && \([^)]*paintBrushRef\.current \|\| paintLassoRef\.current \|\| gridfinityDividerDragRef\.current\)/);
    expect(viewport).toMatch(/if \(dropPaintStroke\("brush"\) \|\| dropPaintStroke\("lasso"\)\) return true;/);
  });
});

describe("a handle drag ends cleanly (finding 16)", () => {
  it("takes the way shown and the snap lines away on Escape", () => {
    expect(viewport).toMatch(/clearMoveDimensions\(\);\s*if \(state\) \{\s*syncObjectSnapGuides\(state, \[\], 0\);\s*setSelectionHelpersVisible/);
  });

  it("ends a handle drag whose release was lost as the release would", () => {
    expect(viewport).toMatch(/if \(transformRef\.current && !paintLassoRef\.current && !paintBrushRef\.current\) finishTransformRef\.current\(event\);/);
  });
});
