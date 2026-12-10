import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { splitFitPiecesOverBed, splitFitPlaneGroups, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoGrid, splitShapesIntoPieces } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { gridfinityLabelTextLeftOut } from "@/lib/gridfinityLabelText";
import { gridfinityBuiltLabelColor } from "@/lib/gridfinityLetterColor";
import { setLanguage } from "@/lib/i18n";
import { splitFitConnectorReach, splitFitPieceAcross, splitFitPieceFits, splitFitPieceSize, splitFitPlan, type SplitFitBed } from "@/lib/splitFit";
import { normalizeSplitConnectorOptions, splitConnectorDefaults, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 32, fork C: Split to fit on a round plate plans on its circle and measures a piece by the smallest
 * circle round it (7.1); the cut counts its pieces apart from the dowels (7.2); a bin whose letters are all left out asks
 * for no letter filament (11.4).
 */

type P = [number, number, number];

const bed = (diameter: number, height = 0): SplitFitBed => ({ width: diameter, depth: diameter, height, round: true });

/** A cylinder's outline as points: `sides` corners round, at the bottom and the top. */
function cylinderPoints(diameter: number, height: number, sides = 96): P[] {
  const points: P[] = [];
  for (let index = 0; index < sides; index += 1) {
    const angle = (index / sides) * Math.PI * 2;
    const [x, z] = [Math.cos(angle) * diameter / 2, Math.sin(angle) * diameter / 2];
    points.push([x, 0, z], [x, height, z]);
  }
  return points;
}

function corners(width: number, depth: number, height: number): P[] {
  return [[-width / 2, 0, -depth / 2], [width / 2, height, depth / 2]];
}

describe("Split to fit on a round plate (7.1)", () => {
  it("cuts a cylinder of 160 mm that fits a 220 mm plate only across its height", () => {
    const plan = splitFitPlan(cylinderPoints(160, 400), bed(220, 250), 5, 0);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    expect(plan.axes.map((entry) => entry.count)).toEqual([1, 1, 2]);
    expect(plan.total).toBe(2);
  });

  it("takes a strip whose diagonal fits the circle whole", () => {
    expect(splitFitPlan(corners(180, 20, 5), bed(220), 5, 0)?.status).toBe("fits");
  });

  it("never needs more pieces than the square in the circle, and every rectangle it plans lies in the circle", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let run = 0; run < 2000; run += 1) {
      const diameter = 120 + random() * 280;
      const margin = random() * 10;
      const overhang = random() < 0.5 ? 0 : random() * 8;
      const [w, d] = [20 + random() * 900, 20 + random() * 900];
      const round = splitFitPlan(corners(w, d, 10), bed(diameter), margin, overhang);
      // The square in the circle, as the plan was before.
      const side = diameter / Math.SQRT2;
      if (round?.status !== "ready" && round?.status !== "fits") continue;
      const [x, z] = [round.axes.find((a) => a.axis === "x")!, round.axes.find((a) => a.axis === "z")!];
      const px = w / x.count + (x.count > 1 ? overhang : 0);
      const pz = d / z.count + (z.count > 1 ? overhang : 0);
      expect(Math.hypot(px, pz)).toBeLessThanOrEqual(diameter - 2 * margin + 1e-6);
      const oldX = Math.ceil(w <= side - 2 * margin ? 1 : w / (side - 2 * margin - overhang) - 1e-6);
      const oldZ = Math.ceil(d <= side - 2 * margin ? 1 : d / (side - 2 * margin - overhang) - 1e-6);
      if (side - 2 * margin - overhang > 1e-6 && oldX <= 16 && oldZ <= 16) expect(round.total).toBeLessThanOrEqual(oldX * oldZ);
    }
  });

  it("measures a piece by the smallest circle round it, not by its box's diagonal", () => {
    const points = cylinderPoints(160, 100);
    const size = splitFitPieceSize(points)!;
    expect(splitFitPieceAcross(points)).toBeCloseTo(160, 6);
    expect(splitFitPieceFits(size, bed(220))).toBe(false);
    expect(splitFitPieceFits(size, bed(220), splitFitPieceAcross(points))).toBe(true);
    expect(splitFitPieceFits(size, bed(150), splitFitPieceAcross(points))).toBe(false);
    // A right triangle's smallest circle has its long side as diameter.
    expect(splitFitPieceAcross([[0, 0, 0], [60, 0, 0], [0, 0, 80], [10, 0, 10]])).toBeCloseTo(100, 9);
  });
});

describe("Split's pieces counted apart from the dowels (7.2)", () => {
  beforeAll(async () => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    await setLanguage("en", false);
  });

  const box = (id: string, width: number, depth: number, height: number, extra: Partial<WorkplaneShape> = {}) =>
    ({ id, name: id, kind: "box", color: "#2f9bd8", x: 0, z: 0, elevation: 0, size: Math.max(width, depth), width, depth, height, rotation: 0, locked: false, hidden: false, ...extra }) as WorkplaneShape;
  const connectors = (patch: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions(patch, splitConnectorDefaults(null));
  const cutWith = (options?: SplitConnectorOptions) => (targets: WorkplaneShape[], plane: Parameters<typeof splitShapesByPlane>[1]) => splitShapesByPlane(targets, plane, () => true, splitShapeIfCrossed, options);

  it("names four pieces of a grid with dowels as four, and keeps the dowels apart even when renamed", async () => {
    const dowels = connectors({ kind: "dowels", count: 1 });
    const target = box("Slab", 300, 200, 20);
    const plan = splitFitPlan(meshForShape(target).vertices, { width: 160, depth: 160, height: 0 }, 5, 0);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    const outcome = await splitShapesIntoGrid([target], splitFitPlaneGroups(plan.planes, splitFitConnectorReach(dowels)), plan.axes, cutWith(dowels));
    if (outcome.status !== "done") throw new Error(outcome.status);
    const parts = outcome.replacements.get("Slab")!;
    expect(parts.length).toBeGreaterThan(4);
    expect(outcome.pieceCount).toBe(4);
    expect(splitFitPiecesOverBed(parts, { width: 160, depth: 160, height: 0 })).toEqual([]);
  });

  it("counts the pieces of several planes, and the pieces of a hole cut on its own", async () => {
    const planes = [0, 1].map((index) => ({ axis: "x" as const, normal: [1, 0, 0] as [number, number, number], position: -50 + index * 100 }));
    const solid = await splitShapesIntoPieces([box("Bar", 300, 40, 20)], planes, cutWith(connectors({ kind: "dowels", count: 1 })));
    if (solid.status !== "done") throw new Error(solid.status);
    expect(solid.pieceCount).toBe(3);
    const hole = await splitShapesIntoPieces([box("Gap", 300, 40, 20, { hole: true })], planes, cutWith());
    if (hole.status !== "done") throw new Error(hole.status);
    expect(hole.pieceCount).toBe(3);
  });
});

describe("A bin whose letters are all left out asks for no letter colour (11.4)", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  const bin = (text: string) => canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 41.5, width: 41.5, depth: 41.5, height: 25.4, rotation: 0, color: "#4f7fa8", gridfinityType: "bin", gridfinityLabelBack: true, gridfinityLabelBackText: text, gridfinityLabelColor: "#f2c200" } as WorkplaneShape);

  it("gives the colour for letters that are built and none for a text too long to come out 3 mm high", () => {
    expect(gridfinityBuiltLabelColor(bin("AB"))).toBe("#f2c200");
    const long = bin("ABCDEFGHIJKLMNOPQRSTUVWXYZ ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect(gridfinityLabelTextLeftOut(long, "back")).toBe(true);
    expect(gridfinityBuiltLabelColor(long)).toBeUndefined();
  });
});
