import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { mergeSplitConnectorPreviews, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoPieces, withConnectorsNote, withLooseDowelsClear } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { shapeBedFootprint } from "@/lib/printBed";
import { clampSplitPieces, modelSplitPieces, splitPiecePositions } from "@/lib/modelSplit";
import { NO_CONNECTORS, normalizeSplitConnectorOptions, splitConnectorDefaults, type SplitConnectorOptions } from "@/lib/splitConnectors";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#2f9bd8", x, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape;
}

const level = (position: number) => ({ axis: "y" as const, normal: [0, 1, 0] as [number, number, number], position });

function cutWith(connectors?: SplitConnectorOptions) {
  return (targets: WorkplaneShape[], plane: ReturnType<typeof level>) => splitShapesByPlane(targets, plane, () => true, splitShapeIfCrossed, connectors);
}

// Discussion #2244: "let me put the number of parts I want it split into, and let it calculate an equal distance".
describe("Split into more pieces", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("spreads pieces - 1 planes evenly over the reach, the lowest first", () => {
    expect(splitPiecePositions(0, 100, 4)).toEqual([25, 50, 75]);
    expect(splitPiecePositions(-10, 20, 3)).toEqual([0, 10]);
    expect(splitPiecePositions(0, 100, 2)).toEqual([50]);
    expect(splitPiecePositions(5, 5, 4)).toEqual([]);
    expect([clampSplitPieces(1), clampSplitPieces(3.4), clampSplitPieces(50), clampSplitPieces("4")]).toEqual([2, 3, 10, 2]);
  });

  it("gives the planes of a count as the first with the rest in `others`; two pieces keep the one plane", () => {
    const points: Array<[number, number, number]> = [[0, 0, 0], [30, 90, 30]];
    const plane = modelSplitPieces(points, "y", 3);
    expect(plane?.position).toBe(30);
    expect(plane?.others?.map((other) => other.position)).toEqual([60]);
    expect(plane?.others?.[0].preview.center[1]).toBe(60);
    expect(modelSplitPieces(points, "y", 2)).toBeNull();
  });

  it("cuts a box 100 mm tall into four pieces 25 mm tall, named and counted from the bottom up", async () => {
    const target = box("Box", 0, 100);
    const outcome = await splitShapesIntoPieces([target], [25, 50, 75].map(level), cutWith());
    if (outcome.status !== "done") throw new Error(outcome.status);
    expect(outcome.splitCount).toBe(1);
    const pieces = outcome.replacements.get("Box")!;
    expect(pieces.map((piece) => piece.name)).toEqual(["Box (1/4)", "Box (2/4)", "Box (3/4)", "Box (4/4)"]);
    pieces.forEach((piece, index) => {
      expect(piece.height).toBeCloseTo(25, 4);
      expect(piece.elevation).toBeCloseTo(index * 25, 4);
      expect(piece.width).toBeCloseTo(30, 4);
    });
    expect(new Set(pieces.map((piece) => piece.id)).size).toBe(4);
  });

  it("gives every cut its dowels and never cuts a loose dowel again", async () => {
    const dowels = normalizeSplitConnectorOptions({ kind: "dowels", count: 2 }, splitConnectorDefaults(null));
    const outcome = await splitShapesIntoPieces([box("Box", 0, 90)], [30, 60].map(level), cutWith(dowels));
    if (outcome.status !== "done") throw new Error(outcome.status);
    const parts = outcome.replacements.get("Box")!;
    expect(parts.map((part) => part.name)).toEqual(["Box (1/3)", "Box (2/3)", "Box (3/3)", "Box (dowels)", "Box (dowels)"]);
    // Two pins per cut, each lying whole beside the box, none cut through by the second plane.
    expect(outcome.connectors?.placed).toBe(4);
    expect(outcome.connectors?.faces).toBe(2);
    const [first, second] = parts.slice(3);
    [first, second].forEach((pins) => expect(pins.height).toBeLessThan(15));
    // Both sets stand on the box's floor, the second in front of the first, not in the air at the second cut.
    expect(first.elevation).toBeCloseTo(0, 4);
    expect(second.elevation).toBeCloseTo(0, 4);
    expect(second.x).toBeCloseTo(first.x, 4);
    expect(second.z - first.z).toBeCloseTo(first.depth + 3, 4);
  });

  it("leaves a target a plane misses for the next, and one no plane crosses as it is", async () => {
    const tall = box("Tall", 0, 90);
    const short = box("Short", 60, 40);
    const low = box("Low", -60, 20);
    const outcome = await splitShapesIntoPieces([tall, short, low], [30, 60].map(level), cutWith());
    if (outcome.status !== "done") throw new Error(outcome.status);
    expect(outcome.splitCount).toBe(2);
    expect(outcome.replacements.get("Tall")!.map((piece) => piece.name)).toEqual(["Tall (1/3)", "Tall (2/3)", "Tall (3/3)"]);
    const shortPieces = outcome.replacements.get("Short")!;
    expect(shortPieces.map((piece) => piece.name)).toEqual(["Short (1/2)", "Short (2/2)"]);
    expect(shortPieces[1].height).toBeCloseTo(10, 4);
    expect(outcome.replacements.has("Low")).toBe(false);
  });

  it("adds up the connectors of every plane's preview", () => {
    const one = { tally: { ...NO_CONNECTORS, placed: 2, faces: 1 }, points: [[0, 30, 0]] as Array<[number, number, number]>, holes: 0 };
    const two = { tally: { ...NO_CONNECTORS, placed: 3, faces: 1, tooSmall: 1 }, points: [[0, 60, 0]] as Array<[number, number, number]>, holes: 1 };
    const merged = mergeSplitConnectorPreviews([one, two]);
    expect(merged.tally).toMatchObject({ placed: 5, faces: 2, tooSmall: 1 });
    expect(merged.points).toEqual([[0, 30, 0], [0, 60, 0]]);
    expect(merged.holes).toBe(1);
  });

  it("keeps each point's plane normal where the planes face different ways, and none where they all face one way", () => {
    const one = { tally: { ...NO_CONNECTORS, placed: 2, faces: 1 }, points: [[0, 30, 0], [0, 40, 0]] as Array<[number, number, number]>, holes: 0 };
    const two = { tally: { ...NO_CONNECTORS, placed: 1, faces: 1 }, points: [[5, 60, 0]] as Array<[number, number, number]>, holes: 0 };
    expect(mergeSplitConnectorPreviews([one, two], [[1, 0, 0], [0, 0, 1]]).normals).toEqual([[1, 0, 0], [1, 0, 0], [0, 0, 1]]);
    expect(mergeSplitConnectorPreviews([one, two], [[1, 0, 0], [1, 0, 0]]).normals).toBeUndefined();
    expect(mergeSplitConnectorPreviews([one, two]).normals).toBeUndefined();
  });

  it("speaks of the pieces, not of two halves, in the status after a split into more", () => {
    const tally = { ...NO_CONNECTORS, placed: 4, faces: 2 };
    expect(withConnectorsNote("Split", "dowels", tally, undefined, true)).toBe("Split. 4 dowels stand beside the pieces, to print with them.");
    expect(withConnectorsNote("Split", "dowels", tally)).toBe("Split. 4 dowels stand beside the halves, to print with them.");
    expect(withConnectorsNote("Split", "plugs", tally, undefined, true)).toBe("Split. 4 plugs line the pieces up.");
    expect(withConnectorsNote("Split", "dovetail", { ...tally, placed: 1 }, undefined, true)).toContain("holds two pieces together");
    expect(withConnectorsNote("Split", "lip", { ...tally, placed: 0 }, undefined, true)).toBe("Split. No lip fit on the cut faces, so the parts were split without.");
    expect(withConnectorsNote("Split", "dowels", tally, 11, true)).toContain("pieces of 1.75 mm filament");
  });
  // Discussion #2583: split the three strips of a first split again and the dowels of each strip stood inside the next.
  it("stands the dowels of a second split clear of the neighbouring pieces, none hidden in a plate", async () => {
    const plate = box("Box", 0, 20, { width: 90, depth: 90, size: 90 });
    const dowels = normalizeSplitConnectorOptions({ kind: "dowels", count: 3 }, splitConnectorDefaults(null));
    const across = (axis: "x" | "z", position: number) => ({ axis, normal: (axis === "x" ? [1, 0, 0] : [0, 0, 1]) as [number, number, number], position });
    const cut = (connectors: SplitConnectorOptions) => (targets: WorkplaneShape[], plane: ReturnType<typeof across>) => splitShapesByPlane(targets, plane, () => true, splitShapeIfCrossed, connectors);
    const first = await splitShapesIntoPieces([plate], [-15, 15].map((position) => across("x", position)), cut(dowels));
    if (first.status !== "done") throw new Error(first.status);
    const made = first.replacements.get("Box")!;
    const strips = made.filter((part) => !part.name.includes("dowels"));
    const scene = made;
    expect(strips).toHaveLength(3);
    const second = await splitShapesIntoPieces(strips, [-15, 15].map((position) => across("z", position)), cut(dowels));
    if (second.status !== "done") throw new Error(second.status);
    const hiddenIn = (map: typeof second.replacements) => {
      const all = [...map.values()].flat();
      const solid = [...scene.filter((part) => !strips.includes(part)), ...all].filter((part) => !part.name.includes("dowels"));
      return all.filter((pin) => pin.name.includes("dowels") && solid.some((body) => {
        const a = shapeBedFootprint(pin);
        const b = shapeBedFootprint(body);
        return a.minX < b.maxX - 1e-6 && b.minX < a.maxX - 1e-6 && a.minZ < b.maxZ - 1e-6 && b.minZ < a.maxZ - 1e-6;
      })).length;
    };
    // The cuts alone leave dowels standing inside the neighbouring strips.
    expect(hiddenIn(second.replacements)).toBeGreaterThan(0);
    const cleared = withLooseDowelsClear(second.replacements, scene);
    expect(hiddenIn(cleared)).toBe(0);
    const parts = [...cleared.values()].flat();
    const pins = parts.filter((part) => part.name.includes("dowels"));
    const bodies = [...scene.filter((part) => !strips.includes(part)), ...parts.filter((part) => !part.name.includes("dowels"))];
    expect(pins).toHaveLength(6);
    expect(bodies.filter((body) => !body.name.includes("dowels"))).toHaveLength(9);
    for (const pin of pins) {
      const a = shapeBedFootprint(pin);
      for (const body of bodies) {
        if (body.name.includes("dowels") && body.id === pin.id) continue;
        const b = shapeBedFootprint(body);
        const overlap = a.minX < b.maxX - 1e-6 && b.minX < a.maxX - 1e-6 && a.minZ < b.maxZ - 1e-6 && b.minZ < a.maxZ - 1e-6;
        expect(overlap, `${pin.name} at ${pin.x}, ${pin.z} lies in ${body.name}`).toBe(false);
      }
    }
    // Nothing to move: the same map comes back.
    expect(withLooseDowelsClear(first.replacements, [plate])).toBe(first.replacements);
  });
  it("moves a dowel that lies on another dowel of the same split (Antigravity round 1, #2583)", () => {
    const pin = (id: string, x: number): WorkplaneShape => box(id, x, 11, { name: "Box (dowels)", width: 11, depth: 5, elevation: 0, z: 0 });
    const sources = [box("A", 0, 20), box("B", 40, 20)];
    const replacements = new Map([["A", [pin("pa", 70)]], ["B", [pin("pb", 72)]]]);
    const named = sources.map((source) => ({ ...source, name: "Box" }));
    const out = withLooseDowelsClear(replacements, named);
    const [a] = out.get("A")!;
    const [b] = out.get("B")!;
    expect(shapeBedFootprint(b).minX).toBeGreaterThanOrEqual(shapeBedFootprint(a).maxX);
    expect(shapeBedFootprint(a).minX).toBeCloseTo(70 - 5.5, 6);
  });
});
