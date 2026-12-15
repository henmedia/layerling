import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { previewSplitConnectors, splitFitNotice, splitFitPiecesOverBed, splitFitPlaneGroups, splitFitRefusal, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoGrid } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { MAX_SPLIT_PIECES } from "@/lib/modelSplit";
import {
  MAX_SPLIT_FIT_PIECES,
  clampSplitFitBedHeight,
  clampSplitFitBedSide,
  clampSplitFitMargin,
  splitFitBedOf,
  splitFitBedRoom,
  splitFitCell,
  splitFitConnectorOverhang,
  splitFitConnectorReach,
  splitFitDirections,
  splitFitPieceFits,
  splitFitPieceName,
  splitFitPieceSize,
  splitFitPlan,
  splitSessionWithMode,
  type SplitFitBed,
} from "@/lib/splitFit";
import { normalizeSplitConnectorOptions, splitConnectorDefaults, type SplitConnectorOptions } from "@/lib/splitConnectors";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Split to fit the printer: a part too large for the plate cut into as few pieces as fit it, in X, Y and Z at once, with
 * the margin to the plate's edges and the connectors' length taken off the room, the connectors of one direction kept
 * clear of the cuts of the others, and every piece measured again afterwards.
 */

function box(id: string, width: number, depth: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#2f9bd8", x: 0, z: 0, elevation: 0, size: Math.max(width, depth), width, depth, height, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape;
}

/** The corners of a box `width` x `depth` x `height` (mm, X x Y x Z as the panel names them) standing on the plate. */
function corners(width: number, depth: number, height: number): Array<[number, number, number]> {
  return [[-width / 2, 0, -depth / 2], [width / 2, height, depth / 2]];
}

const connectors = (patch: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions(patch, splitConnectorDefaults(null));
const bed = (width: number, depth: number, height = 0, round = false): SplitFitBed => ({ width, depth, height, ...(round ? { round: true } : {}) });

describe("Split to fit: where the planes go", () => {
  it("takes the margin off both edges of the plate, and the height only where there is a build height", () => {
    expect(splitFitBedRoom(bed(180, 200, 250), "x", 5)).toBe(170);
    expect(splitFitBedRoom(bed(180, 200, 250), "z", 5)).toBe(190);
    expect(splitFitBedRoom(bed(180, 200, 250), "y", 5)).toBe(250);
    expect(splitFitBedRoom(bed(180, 200, 0), "y", 5)).toBe(Infinity);
    // A round plate holds a square as wide as its diameter over the square root of 2.
    expect(splitFitBedRoom(bed(200, 200, 0, true), "x", 0)).toBeCloseTo(141.421, 3);
  });

  it("cuts a part of 360 mm on a plate of 180 into the fewest pieces of the same length that fit", () => {
    const plan = splitFitPlan(corners(360, 100, 20), bed(180, 180), 0, 0);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    expect(plan.axes.map((entry) => entry.count)).toEqual([2, 1, 1]);
    expect(plan.axes[0].positions).toEqual([0]);
    expect(plan.total).toBe(2);
    expect(plan.pieceSize.x).toBe(180);
  });

  it("takes the peg's length off the room, so the piece that carries it still fits (the web tools' 186.4 mm piece)", () => {
    const plugs = connectors({ kind: "plugs", diameter: 8, depth: 6.7 });
    const overhang = splitFitConnectorOverhang(plugs);
    expect(overhang).toBeCloseTo(6.4, 6);
    // Without the peg two pieces of 180 would do; with it each piece may be 173.6 long, so it takes three.
    const plan = splitFitPlan(corners(360, 100, 20), bed(180, 180), 0, overhang);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    expect(plan.axes[0].count).toBe(3);
    expect(plan.pieceSize.x + overhang).toBeLessThanOrEqual(180);
  });

  it("keeps the margin, and takes the connector off only in a direction that is cut", () => {
    const plan = splitFitPlan(corners(340, 150, 20), bed(180, 180), 5, 4);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    // X: room 180 - 10 - 4 = 166, so 340 needs three; Y fits whole (150 <= 170), no connector comes off it.
    expect(plan.axes.map((entry) => [entry.axis, entry.count, entry.room])).toEqual([["x", 3, 166], ["z", 1, 170], ["y", 1, Infinity]]);
  });

  it("cuts across the height only with a build height, and names the counts X, Y, Z", () => {
    const flat = splitFitPlan(corners(100, 100, 400), bed(256, 256, 0), 5, 0);
    expect(flat?.status).toBe("fits");
    const tall = splitFitPlan(corners(100, 100, 400), bed(256, 256, 256), 5, 0);
    if (tall?.status !== "ready") throw new Error(String(tall?.status));
    expect(tall.axes.map((entry) => entry.count)).toEqual([1, 1, 2]);
    expect(tall.planes.map((plane) => [plane.axis, plane.position])).toEqual([["y", 200]]);
    expect(splitFitDirections(tall)).toBe(1);
  });

  it("lays out a grid in two directions, X planes first", () => {
    const plan = splitFitPlan(corners(400, 300, 20), bed(180, 180), 5, 0);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    expect(plan.axes.map((entry) => entry.count)).toEqual([3, 2, 1]);
    expect(plan.total).toBe(6);
    expect(plan.planes.map((plane) => plane.axis)).toEqual(["x", "x", "z"]);
    expect(splitFitDirections(plan)).toBe(2);
  });

  it("says when the plate has no room left, or when it would take too many pieces", () => {
    expect(splitFitPlan(corners(400, 100, 20), bed(20, 180), 10, 0)).toEqual({ status: "noRoom", axis: "x", room: 0 });
    // A plate exactly as wide as the margins leaves no room either.
    expect(splitFitPlan(corners(400, 100, 20), bed(30, 180), 5, 20)?.status).toBe("noRoom");
    expect(splitFitPlan(corners(1100, 100, 20), bed(100, 100), 0, 0)).toEqual({ status: "tooMany", total: 11, axis: "x" });
    // Turned, the deeper plate takes it in 7.
    expect(splitFitPlan(corners(1100, 100, 20), bed(100, 180), 0, 0)).toMatchObject({ status: "ready", turned: true, total: 7 });
    expect(splitFitPlan(corners(1000, 1000, 20), bed(100, 100), 0, 0)).toEqual({ status: "tooMany", total: MAX_SPLIT_PIECES * MAX_SPLIT_PIECES });
    // Exactly the room: one piece, not two for the sums' last digits.
    expect(splitFitPlan(corners(170, 100, 20), bed(180, 180), 5, 0)?.status).toBe("fits");
    expect(splitFitPlan(corners(170.01, 100, 20), bed(180, 180), 5, 0)?.status).toBe("ready");
    expect(MAX_SPLIT_FIT_PIECES).toBe(64);
  });

  it("refuses a dovetail or a lip on a part cut in more than one direction, and allows it in one", async () => {
    await setLanguage("en", false);
    const grid = splitFitPlan(corners(400, 300, 20), bed(180, 180), 5, 0);
    const row = splitFitPlan(corners(400, 100, 20), bed(180, 180), 5, 0);
    expect(splitFitRefusal(grid, { kind: "dovetail" })).toContain("one direction");
    expect(splitFitRefusal(grid, { kind: "lip" })).toContain("one direction");
    expect(splitFitRefusal(grid, { kind: "plugs" })).toBeNull();
    expect(splitFitRefusal(row, { kind: "dovetail" })).toBeNull();
    expect(splitFitRefusal(splitFitPlan(corners(100, 100, 20), bed(180, 180), 5, 0), { kind: "none" })).toContain("nothing to cut");
  });

  it("lays a part on a rectangular plate turned, where that takes fewer pieces, and says so", async () => {
    // 120 x 180 mm on the workplane's 200 x 140: as it lies it would be cut in two, turned it fits whole.
    const whole = splitFitPlan(corners(120, 180, 20), bed(200, 140), 5, 0);
    expect(whole).toMatchObject({ status: "fits", turned: true, total: 1 });
    expect(splitFitRefusal(whole, connectors({ kind: "none" }))).toBe("The selection fits the plate turned by 90°: there is nothing to cut.");
    // 400 x 100 mm on a plate of 140 x 200: four pieces as it lies, three turned, each 133 mm long across the 190 mm room.
    const long = splitFitPlan(corners(400, 100, 20), bed(140, 200), 5, 0);
    if (long?.status !== "ready") throw new Error(String(long?.status));
    expect(long.turned).toBe(true);
    expect(long.axes.map((entry) => entry.count)).toEqual([3, 1, 1]);
    expect(splitFitPieceFits({ width: long.pieceSize.x, depth: long.pieceSize.y, height: 20 }, bed(140, 200))).toBe(true);
    // As many pieces either way: as it lies, without the note.
    expect(splitFitPlan(corners(300, 100, 20), bed(160, 200), 5, 0)).not.toHaveProperty("turned");
    // A square or round plate is the same turned.
    expect(splitFitPlan(corners(120, 180, 20), bed(150, 150), 5, 0)).not.toHaveProperty("turned");
  });

  it("steps the build height down from the smallest plate side to none and up from none to it, not back to 10", () => {
    expect(clampSplitFitBedHeight(9, 10)).toBe(0);
    expect(clampSplitFitBedHeight(1, 0)).toBe(10);
    expect(clampSplitFitBedHeight(5, 200)).toBe(0);
    expect(clampSplitFitBedHeight(0, 10)).toBe(0);
    expect(clampSplitFitBedHeight(11, 10)).toBe(11);
    expect(clampSplitFitBedHeight(2000, 10)).toBe(1000);
    expect(clampSplitFitBedHeight(Number.NaN, 10)).toBe(0);
  });

  it("ends a face pick when the panel turns to Fit printer, which places its planes itself", () => {
    const picking = { mode: "split" as "split" | "stretch" | "fit", picking: true, error: "old" as string | null };
    expect(splitSessionWithMode(picking, "fit")).toEqual({ mode: "fit", picking: false, error: null });
    expect(splitSessionWithMode(picking, "stretch")).toEqual({ mode: "stretch", picking: true, error: null });
  });

  it("ends a face pick when the panel turns to By colour, which cuts along the colours and has no plane", () => {
    const picking = { mode: "split" as "split" | "stretch" | "fit" | "colors", picking: true, error: "old" as string | null };
    expect(splitSessionWithMode(picking, "colors")).toEqual({ mode: "colors", picking: false, error: null });
  });

  it("takes the plate from the printer, a round one as a circle, or else the workplane without a build height", () => {
    expect(splitFitBedOf({ width: 256, depth: 256, height: 256 }, { width: 200, depth: 200 })).toEqual({ width: 256, depth: 256, height: 256 });
    expect(splitFitBedOf({ width: 200, depth: 200, height: 300, round: true }, { width: 200, depth: 200 })).toEqual({ width: 200, depth: 200, height: 300, round: true });
    expect(splitFitBedOf(null, { width: 220, depth: 180 })).toEqual({ width: 220, depth: 180, height: 0 });
    expect([clampSplitFitBedSide(5), clampSplitFitBedSide(5000), clampSplitFitBedSide(-1, true), clampSplitFitBedSide(Number.NaN, true)]).toEqual([10, 1000, 0, 0]);
    expect([clampSplitFitMargin(-3), clampSplitFitMargin(80), clampSplitFitMargin("x"), clampSplitFitMargin(2.5)]).toEqual([0, 50, 5, 2.5]);
  });

  it("knows how far each connector stands out and how deep it reaches", () => {
    expect(splitFitConnectorOverhang(connectors({ kind: "dowels" }))).toBe(0);
    expect(splitFitConnectorOverhang(connectors({ kind: "magnets" }))).toBe(0);
    expect(splitFitConnectorOverhang(connectors({ kind: "dovetail", dovetailDepth: 4 }))).toBe(4);
    expect(splitFitConnectorOverhang(connectors({ kind: "none" }))).toBe(0);
    expect(splitFitConnectorReach(connectors({ kind: "dowels", depth: 6, clearance: 0.2 }))).toBeCloseTo(6.3, 6);
    expect(splitFitConnectorReach(connectors({ kind: "none" }))).toBe(0);
  });
});

describe("Split to fit: names and the check afterwards", () => {
  it("names a piece after where it lies, or counts it as Split does when one direction is cut", () => {
    const grid = splitFitPlan(corners(400, 300, 20), bed(180, 180), 5, 0);
    if (grid?.status !== "ready") throw new Error(String(grid?.status));
    expect(splitFitCell([150, 10, -100], grid.axes)).toEqual([3, 1, 1]);
    expect(splitFitPieceName("Box", [3, 1, 1], grid.axes)).toBe("Box (X3 Y1)");
    const row = splitFitPlan(corners(400, 100, 20), bed(180, 180), 5, 0);
    if (row?.status !== "ready") throw new Error(String(row?.status));
    expect(splitFitPieceName("Box", [2, 1, 1], row.axes)).toBe("Box (2/3)");
  });

  it("measures a piece as it lies or turned a quarter, within the height and a round plate", () => {
    const size = splitFitPieceSize([[0, 0, 0], [200, 50, 100]]);
    expect(size).toEqual({ width: 200, depth: 100, height: 50 });
    expect(splitFitPieceFits(size!, bed(200, 100))).toBe(true);
    // Turned a quarter it fits a plate 100 wide and 200 deep.
    expect(splitFitPieceFits(size!, bed(100, 200))).toBe(true);
    expect(splitFitPieceFits(size!, bed(150, 150))).toBe(false);
    expect(splitFitPieceFits(size!, bed(250, 250, 40))).toBe(false);
    expect(splitFitPieceFits({ width: 100, depth: 100, height: 10 }, bed(141, 141, 0, true))).toBe(false);
    expect(splitFitPieceFits({ width: 100, depth: 100, height: 10 }, bed(142, 142, 0, true))).toBe(true);
    expect(splitFitPieceSize([])).toBeNull();
  });
});

describe("Split to fit: the cut", () => {
  beforeAll(async () => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    await setLanguage("en", false);
  });

  const cutWith = (options?: SplitConnectorOptions) => (targets: WorkplaneShape[], plane: Parameters<typeof splitShapesByPlane>[1]) => splitShapesByPlane(targets, plane, () => true, splitShapeIfCrossed, options);

  it("cuts a plate of 300 x 200 into a grid of pieces that each fit a plate of 160, named after where they lie", async () => {
    const target = box("Plate", 300, 200, 10);
    const printer = bed(160, 160);
    const plan = splitFitPlan(meshForShape(target).vertices, printer, 5, 0);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    expect(plan.axes.map((entry) => entry.count)).toEqual([2, 2, 1]);
    const outcome = await splitShapesIntoGrid([target], splitFitPlaneGroups(plan.planes, 0), plan.axes, cutWith());
    if (outcome.status !== "done") throw new Error(outcome.status);
    const pieces = outcome.replacements.get("Plate")!;
    expect(pieces.map((piece) => piece.name)).toEqual(["Plate (X1 Y1)", "Plate (X1 Y2)", "Plate (X2 Y1)", "Plate (X2 Y2)"]);
    pieces.forEach((piece) => {
      expect(piece.width).toBeCloseTo(150, 4);
      expect(piece.depth).toBeCloseTo(100, 4);
    });
    expect(splitFitPiecesOverBed(pieces, printer)).toEqual([]);
    expect(splitFitNotice(pieces, printer, "Cut into 4 pieces to fit the printer", connectors({ kind: "none" }))).toBe("Cut into 4 pieces to fit the printer. Every piece fits the plate.");
    // Measured on a smaller plate, all four are named as too large.
    expect(splitFitPiecesOverBed(pieces, bed(120, 90)).length).toBe(4);
    expect(splitFitNotice(pieces, bed(120, 90), "Cut", connectors({ kind: "none" }))).toBe("Cut. 4 pieces still do not fit the plate: Plate (X1 Y1), Plate (X1 Y2), Plate (X2 Y1), ….");
  });

  it("keeps the connectors of the first cut clear of the cut that crosses its face, so no peg is cut in half", async () => {
    // One connector per piece of the cut face: on the whole face it would stand in its middle, right where the Y cut goes.
    const plugs = connectors({ kind: "plugs", count: 1, diameter: 5, depth: 6 });
    const target = box("Block", 300, 200, 40);
    // 170 less the margins and the 5.7 mm peg leaves 154.3: two pieces each way.
    const printer = bed(170, 170);
    const plan = splitFitPlan(meshForShape(target).vertices, printer, 5, splitFitConnectorOverhang(plugs));
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    const groups = splitFitPlaneGroups(plan.planes, splitFitConnectorReach(plugs));
    const [xCut] = groups[0];
    const [yCut] = groups[1];
    expect(xCut.connectorDividers?.map((divider) => divider.position)).toEqual([yCut.position]);
    const parted = await previewSplitConnectors([target], xCut, plugs);
    const whole = await previewSplitConnectors([target], { axis: xCut.axis, normal: xCut.normal, position: xCut.position }, plugs);
    // Without the divider the one peg stands on the Y cut; with it each half of the face gets its own, clear of it.
    expect(whole.points.length).toBe(1);
    expect(Math.abs(whole.points[0][2] - yCut.position)).toBeLessThan(1);
    expect(parted.points.length).toBe(2);
    parted.points.forEach((point) => expect(Math.abs(point[2] - yCut.position)).toBeGreaterThanOrEqual(splitFitConnectorReach(plugs)));

    const outcome = await splitShapesIntoGrid([target], groups, plan.axes, cutWith(plugs));
    if (outcome.status !== "done") throw new Error(outcome.status);
    const pieces = outcome.replacements.get("Block")!;
    expect(pieces.length).toBe(4);
    // Two pegs on the X cut face and one on each half of the Y cut: four in all, none cut through.
    expect(outcome.connectors?.placed).toBe(4);
    // Each piece is one closed body, and with its peg still fits the plate.
    expect(splitFitPiecesOverBed(pieces, printer)).toEqual([]);
  });

  it("lays the loose dowels of every cut in a row in front of the pieces, on their floor", async () => {
    const dowels = connectors({ kind: "dowels", count: 1 });
    const target = box("Slab", 300, 200, 20, { elevation: 5 });
    const plan = splitFitPlan(meshForShape(target).vertices, bed(160, 160), 5, 0);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    const outcome = await splitShapesIntoGrid([target], splitFitPlaneGroups(plan.planes, splitFitConnectorReach(dowels)), plan.axes, cutWith(dowels));
    if (outcome.status !== "done") throw new Error(outcome.status);
    const parts = outcome.replacements.get("Slab")!;
    const loose = parts.filter((part) => part.name === "Slab (dowels)");
    expect(parts.length - loose.length).toBe(4);
    expect(loose.length).toBeGreaterThan(0);
    loose.forEach((set) => {
      expect(set.elevation).toBeCloseTo(5, 4);
      // In front of the slab, which reaches to z = 100.
      expect(set.z - set.depth / 2).toBeGreaterThan(100);
    });
  });

  it("cuts across the height too with a build height, into a grid in all three directions", async () => {
    const target = box("Tower", 200, 200, 300);
    const printer = bed(120, 120, 160);
    const plan = splitFitPlan(meshForShape(target).vertices, printer, 5, 0);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    expect(plan.axes.map((entry) => entry.count)).toEqual([2, 2, 2]);
    const outcome = await splitShapesIntoGrid([target], splitFitPlaneGroups(plan.planes, 0), plan.axes, cutWith());
    if (outcome.status !== "done") throw new Error(outcome.status);
    const pieces = outcome.replacements.get("Tower")!;
    expect(pieces.length).toBe(8);
    expect(pieces[0].name).toBe("Tower (X1 Y1 Z1)");
    pieces.forEach((piece) => expect(piece.height).toBeCloseTo(150, 4));
    expect(splitFitPiecesOverBed(pieces, printer)).toEqual([]);
    // Without the build height the same plate leaves the height whole.
    expect(splitFitPiecesOverBed(pieces, bed(120, 120, 100)).length).toBe(8);
  });

  it("leaves a target the planes miss as it is", async () => {
    const big = box("Big", 300, 100, 10);
    const small = box("Small", 20, 20, 10, { x: 0, z: 200 });
    const plan = splitFitPlan([...meshForShape(big).vertices, ...meshForShape(small).vertices], bed(160, 400), 5, 0);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    // The plane at x = 0 goes through the small one too; one at 75 would not. Moved aside it is missed.
    const aside = { ...small, x: 120 };
    const outcome = await splitShapesIntoGrid([big, aside], splitFitPlaneGroups(plan.planes, 0), plan.axes, cutWith());
    if (outcome.status !== "done") throw new Error(outcome.status);
    expect([...outcome.replacements.keys()]).toEqual(["Big"]);
  });
});
