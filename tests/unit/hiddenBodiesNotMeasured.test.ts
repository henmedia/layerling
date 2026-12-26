import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { alignmentStatuses, laidFlatShapes } from "@/components/LayerlingEditor";
import { shapeFrameSnap } from "@/components/WorkplaneViewport";
import { wallSnapForSelection } from "@/components/workplane/viewportPicking";
import { alignedShapesForSelection, middleOnSideAlignmentState } from "@/lib/alignMiddleOnSide";
import { carriedOntoFace } from "@/lib/carryOntoFace";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { shapeGivingAxes } from "@/lib/keyboardNudge";
import { mirroredShapesForSelection } from "@/lib/mirrorPivot";
import { loadTextFonts } from "@/lib/textFonts";
import { textsOnOneBaseline } from "@/lib/textBaselineAlign";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { PlacementWorkplane, WorkplaneShape } from "@/types/layerling";

/*
 * What is seen of a selection gives the measure of a move (snapping, the landing, the mirror's plane, the line parts are
 * put on); a hidden body of it takes part, and changes nothing of where the visible ones go (GP 35, S6-8).
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

const box = (id: string, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...fields } as WorkplaneShape);
const v = (x: number, y: number, z: number) => ({ x, y, z });
const PLATE = { origin: v(0, 0, 0), normal: v(0, 1, 0), xAxis: v(1, 0, 0), zAxis: v(0, 0, 1) } as PlacementWorkplane;
const a = box("a", { x: 10, elevation: 5 });
const b = box("b", { x: 40, z: 6, elevation: 9 });
const hidden = box("hidden", { x: 200, z: -80, elevation: -30, hidden: true });
const byId = (shapes: WorkplaneShape[]) => new Map(shapes.map((shape) => [shape.id, shape]));
const place = (shape: WorkplaneShape | undefined) => [shape!.x, shape!.elevation ?? 0, shape!.z];
const step = (from: WorkplaneShape, to: WorkplaneShape | undefined) => place(to).map((value, index) => value - place(from)[index]);

describe("a hidden body of the selection gives no measure", () => {
  beforeAll(async () => {
    await getManifoldRuntime();
    await loadTextFonts();
  });

  it("laid flat, the visible ones land on the plate and it keeps its place to them", () => {
    const up = v(0, 1, 0);
    // High up, so that it is the lowest once they are turned over.
    const high = { ...hidden, elevation: 90 };
    const alone = byId(laidFlatShapes([a, b], [a, b], up, PLATE));
    const now = byId(laidFlatShapes([a, b, high], [a, b, high], up, PLATE));
    for (const id of ["a", "b"]) place(now.get(id)).forEach((value, index) => expect(value).toBeCloseTo(place(alone.get(id))[index], 4));
    // Turned over about the middle of a and b (x 25, height 12, z 3), then 7 down onto the plate.
    expect(Math.min(now.get("a")!.elevation!, now.get("b")!.elevation!)).toBeCloseTo(0, 4);
    const away = (from: Map<string, WorkplaneShape>, to: string) => Math.hypot(...place(from.get("hidden")).map((value, index) => value - place(from.get(to))[index]));
    expect(away(now, "a")).toBeCloseTo(away(byId([a, b, high]), "a"), 4);
    expect(away(now, "b")).toBeCloseTo(away(byId([a, b, high]), "b"), 4);
  });

  it("the mirror's plane stands in the middle of the visible ones", () => {
    const now = byId(mirroredShapesForSelection([a, b, hidden], ["a", "b", "hidden"], [a, b, hidden], "x").nextShapes);
    expect([now.get("a")!.x, now.get("b")!.x, now.get("hidden")!.x]).toEqual([40, 10, -150]);
  });

  it("parts line up with the box of the visible ones, and the buttons say so", () => {
    const all = [a, b, hidden];
    const ids = all.map((shape) => shape.id);
    const now = byId(alignedShapesForSelection(all, ids, all, null, "x", "max").nextShapes);
    expect([now.get("a")!.x, now.get("b")!.x, now.get("hidden")!.x]).toEqual([40, 40, 40]);
    const middle = byId(alignedShapesForSelection(all, ids, all, null, "x", "max", null, true).nextShapes);
    expect([middle.get("a")!.x, middle.get("hidden")!.x]).toEqual([45, 45]);
    expect(middleOnSideAlignmentState([...middle.values()], null, "x", "max").aligned).toBe(false);
    // Only the hidden one is off the line: the button brings it there.
    const status = alignmentStatuses([box("a"), box("b", { z: 20 }), hidden], null).find((entry) => entry.axis === "x" && entry.target === "max")!;
    expect([status.aligned, status.disabled]).toEqual([false, false]);
    const done = alignmentStatuses([box("a"), box("b", { z: 20 }), box("hidden", { z: 90, hidden: true })], null).find((entry) => entry.axis === "x" && entry.target === "max")!;
    expect(done.aligned).toBe(true);
  });

  it("the texts go onto the line of a visible one", () => {
    const text = (id: string, z: number, fields: Partial<WorkplaneShape> = {}) => box(id, { kind: "text", text: "Ab", z, ...fields } as Partial<WorkplaneShape>);
    const texts = [text("t0", 50, { hidden: true }), text("t1", 0), text("t2", 7)];
    const result = textsOnOneBaseline(texts, ["t0", "t1", "t2"]);
    expect(result.referenceId).toBe("t1");
    expect(result.moved).toBe(2);
  });

  it("carried onto a face, a visible part leads", () => {
    const leaning = box("hidden", { x: 30, rotation: 35, hidden: true });
    const target = { point: v(100, 0, 50), normal: v(0, 1, 0) };
    const now = carriedOntoFace([leaning, a], ["hidden", "a"], target, "hidden");
    const alone = carriedOntoFace([a], ["a"], target, "a");
    expect(now.get("a")).toEqual(alone.get("a"));
    expect(step(leaning, { ...leaning, ...now.get("hidden") })).toEqual(step(a, { ...a, ...now.get("a") }));
  });

  it("moves along a shape's own axes take a visible one's", () => {
    expect(shapeGivingAxes(["a", "hidden"], [a, hidden])?.id).toBe("a");
    expect(shapeGivingAxes(["a", "b", "hidden"], [a, { ...b, locked: true }, hidden])?.id).toBe("a");
    expect(shapeGivingAxes(["hidden"], [hidden])?.id).toBe("hidden");
  });

  it("a dragged body snaps as what is seen of it", () => {
    const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const start = viewport.slice(viewport.indexOf("const draggedAsSeen = "), viewport.indexOf("if (moveDimensionsEnabledRef.current && usesWorldHorizontalAxes)"));
    expect(start).toContain("measuredOf(shapesRef.current.filter(");
    expect(start.match(/draggedAsSeen/g)).toHaveLength(5);
    // What the drag asks these with: the ids of the visible ones only.
    const wall = wallSnapForSelection([a, hidden, b], new Set(["a"]))!;
    expect(wall.height).toEqual({ min: 5, max: 15 });
    expect(wall.skip.has("hidden")).toBe(true);
    expect(shapeFrameSnap(PLATE, a, [a, b, hidden], new Set(["a"]), [])).toMatchObject({ moving: { minX: 5, maxX: 15 }, targets: [{ minX: 35, maxX: 45 }] });
  });

  it("Alt+D, the middle of the workplane and the assistant's lay flat measure the visible ones", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const part = (from: string, to: string) => editor.slice(editor.indexOf(from), editor.indexOf(to, editor.indexOf(from)));
    expect(part("const dropSelectedToWorkplane = useCallback(", "commitShapes(")).toContain("measuredOf(shapes.filter((shape) => selected.has(shape.id) && !shape.locked))");
    const centre = part("const centerSelectionOnWorkplane = useCallback(", "const activateWorkplaneTool");
    expect(centre).toContain("workplaneFootprintBounds(measuredOf(movable), workplane)");
    expect(centre).toContain("boundsForShapes(measuredOf(movable))");
    expect(part('command.action === "lay_flat"', 'command.action === "place_on_face"')).not.toContain("movable[0]");
    expect(part('command.action === "place_on_face"', 'command.action === "perforate_face"')).not.toContain("movable[0]");
  });
});
