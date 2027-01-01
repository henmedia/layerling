import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { checkClearance, clearanceMeshShape, clearancePairKey, clearanceSurroundings, type ClearanceResult } from "@/lib/clearanceCheck";
import { buildGroupedShapeFromSelection, buildIntersectionShapeFromSelection, exportSolidVolume, groupedShape, splitShapeIfCrossed } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { fitPairKey, fitPairOf, fitPiece, fitPieceRefusalText, type FitPieceResult } from "@/lib/fitPiece";
import { setLanguage } from "@/lib/i18n";
import { lidBodyUp, lidClosedOnBox } from "@/lib/lidGroup";
import { lidForShapes, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { derivedLocalId } from "@/lib/localIds";
import { sceneShape } from "@/lib/shapeCatalog";
import { normalizeSplitConnectorOptions, splitConnectorDefaults } from "@/lib/splitConnectors";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The fit piece of Check clearance (Discussion #3128): the place where two parts go into each other, cut out of both. The
 * pieces are closed bodies with the design's own gap between them, and the design stays as it is.
 */

/** Stands in for the kernel running out of memory in one step: "group" or "intersection". */
const broken = vi.hoisted(() => ({ step: "" }));
vi.mock("@/lib/editorBooleans", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/editorBooleans")>();
  const failureNotice = "out of memory";
  return {
    ...real,
    buildGroupedShapeFromSelection: (async (...given) => (broken.step === "group"
      ? { group: null, booleanSelection: [], hasSolid: false, hasHole: false, hasImportedMesh: false, consumed: false, failureNotice }
      : real.buildGroupedShapeFromSelection(...given))) as typeof real.buildGroupedShapeFromSelection,
    buildIntersectionShapeFromSelection: (async (...given) => (broken.step === "intersection"
      ? { group: null, empty: false, failureNotice }
      : real.buildIntersectionShapeFromSelection(...given))) as typeof real.buildIntersectionShapeFromSelection,
  };
});

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  setLanguage("en");
});

const part = (id: string, given: Partial<WorkplaneShape>) => sceneShape({ id, name: id, color: "#c00", kind: "box", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 20, height: 20, ...given });
const group = async (id: string, ...parts: WorkplaneShape[]) =>
  canonicalizeShape({ ...(await buildGroupedShapeFromSelection(parts, 1_000_000)).group!, groupOperation: "group", id, name: id });

/** A peg in the hole of a plate 60 x 60 x 10, `gap` mm of room all round. */
async function pegged(kind: "cylinder" | "box", width: number, gap: number): Promise<WorkplaneShape[]> {
  const side = Math.max(60, width + 20);
  return [
    await group("Plate", part("solid", { width: side, depth: side, height: 10 }), part("bore", { kind, width: width + 2 * gap, depth: width + 2 * gap, height: 30, elevation: -5, hole: true })),
    part("Peg", { kind, width, depth: width, height: 30, elevation: -5 }),
  ];
}

async function lidded(given: Partial<LidOptions>, width = 80): Promise<WorkplaneShape[]> {
  const options = normalizeLidOptions(given);
  const box = await group("Box", part("outside", { width, depth: 60, height: 30 }), part("inside", { width: width - 4, depth: 56, height: 30, elevation: 2, hole: true }));
  const made = await lidForShapes([box], options);
  if (!made.lid) throw new Error(made.error);
  return [box, { ...(options.placeOnBox ? lidClosedOnBox(made.lid, made.closed!) : made.lid), id: "Lid", name: "Lid", lidFor: { body: box.id, options: { ...options }, up: lidBodyUp(box) } }];
}

const firstRow = (result: ClearanceResult) => result.lids[0]?.key
  ?? [...result.overlaps, ...result.touching, ...result.tight, ...result.fine, ...result.unchecked].map((entry) => clearancePairKey(entry.a, entry.b))[0];

async function cut(shapes: WorkplaneShape[], size?: number) {
  const before = structuredClone(shapes);
  const result = await checkClearance(shapes);
  const made = await fitPiece(shapes, fitPairOf(result, firstRow(result))!, { make: true, size });
  expect(shapes).toEqual(before);
  return made;
}
const volumeOf = async (piece: WorkplaneShape) => (await exportSolidVolume([piece])).volumeMm3;
function done(made: FitPieceResult) {
  if (made.refused !== null) throw new Error(made.refused);
  expect(made.loose).toBe(false);
  return { ...made, pieces: made.pieces! };
}
const gapOf = async (shapes: readonly WorkplaneShape[]) => {
  const found = await checkClearance([...shapes]);
  expect(found.overlaps).toEqual([]);
  expect(found.notClosed).toEqual([]);
  return [...found.tight, ...found.fine][0]?.gapMm;
};

describe("a fit piece", () => {
  it.each([0.1, 0.3])("takes a round peg whole and keeps its gap of %s mm", async (gap) => {
    const made = done(await cut(await pegged("cylinder", 40, gap)));
    expect(made.whole).toBeCloseTo(40, 0);
    expect(made).toMatchObject({ size: made.whole, least: made.whole });
    const [plate, peg] = made.pieces;
    expect(plate.name).toBe("Plate (fit piece)");
    // The wall round the hole and the peg itself, not the plate's 60 mm nor the peg's 30.
    expect(plate.width).toBeCloseTo(46, 0);
    expect(peg.height).toBeCloseTo(16, 1);
    expect(Math.abs((await gapOf(made.pieces))! - gap)).toBeLessThan(0.02);
  });

  it.each<[string, Partial<WorkplaneShape>]>([
    ["five-sided peg", { kind: "polygon", sides: 5 }],
    ["star", { kind: "star" }],
    ["teardrop", { kind: "teardrop", rotationX: 90 }],
    ["latch tongue", { kind: "box", depth: 24 }],
  ])("never cuts a single peg in half: a %s", async (name, given) => {
    const upright = async (id: string, size: number, height: number) => {
      const solid = part(id, { width: size, depth: size, height, elevation: 5 - height / 2, ...given, ...(given.depth ? { depth: given.depth + size - 40 } : {}) });
      if (given.rotationX) Object.assign(solid, { height: size, depth: height, elevation: 5 - size / 2 });
      // The tongue of a latch: one end runs out in a slant.
      return name === "latch tongue" ? group(id, solid, part("slant", { width: 60, depth: 30, height: 60, x: 22, z: 16, elevation: -25, rotation: 45, hole: true })) : solid;
    };
    const plate = await group("Plate", part("solid", { width: 80, depth: 80, height: 10 }), { ...await upright("bore", 40.4, 30), hole: true });
    const peg = await upright("Peg", 40, 30);
    const made = done(await cut([plate, peg], 1000));
    expect(made.whole).toBeGreaterThan(38);
    // The tongue is long and straight: one end of it does. Of the others only the whole does.
    if (name !== "latch tongue") expect(made.least).toBe(made.whole);
    // The plate's 10 mm and 3 mm on both sides of the peg's 30, the whole of its section.
    expect(await volumeOf(made.pieces[1]) / (await volumeOf(peg) * 16 / 30)).toBeCloseTo(1, 1);
  }, 60_000);

  it("takes one corner of a long straight fit, as long as asked", async () => {
    const shapes = await pegged("box", 100, 0.2);
    const made = done(await cut(shapes));
    expect(made).toMatchObject({ size: 20, least: 0 });
    expect(made.pieces[1].width).toBeCloseTo(20, 0);
    expect(made.pieces[1].depth).toBeCloseTo(20, 0);
    expect(await gapOf(made.pieces)).toBeCloseTo(0.2, 2);
    expect(done(await cut(shapes, 50)).pieces[1].width).toBeCloseTo(50, 0);
    // No longer than the fit, no shorter than 5 mm.
    expect(done(await cut(shapes, 1000)).size).toBe(made.whole);
    expect(done(await cut(shapes, 1)).size).toBe(5);
  });

  it("cuts a round peg through when asked, and says from where it stays whole", async () => {
    const made = done(await cut(await pegged("cylinder", 40, 0.2), 15));
    expect(made.size).toBe(15);
    expect(made.least).toBeGreaterThan(made.size);
  });

  it.each([false, true])("cuts a lid as it closes its box, on the box: %s", async (placeOnBox) => {
    const made = done(await cut(await lidded({ type: "plug", gap: 0.2, placeOnBox })));
    expect(made.size).toBeLessThan(40);
    const [lid, box] = made.pieces;
    for (const piece of [lid, box]) expect(Math.max(piece.width, piece.depth)).toBeLessThan(made.size + 8);
    // The lid's piece is as the lid prints: its plate down, the rim that goes into the box up.
    const layer = async (elevation: number) => volumeOf((await buildIntersectionShapeFromSelection([lid, part("slab", { width: 400, depth: 400, height: 0.5, elevation })], 1_000_000)).group!);
    const bottom = lid.elevation ?? 0;
    expect(await layer(bottom)).toBeGreaterThan(1.5 * await layer(bottom + lid.height - 0.5));
  });

  it("cuts the lid of a bundle and of its copy, each from its own box", async () => {
    const bundle = canonicalizeShape({ ...groupedShape(await lidded({ type: "plug", gap: 0.2 }))!, groupOperation: "bundle", id: "bundle", name: "Bundle" });
    const [copy] = cloneWorkplaneShapesWithFreshIds([bundle], "copy");
    const shapes = [bundle, { ...copy, x: 300 }];
    const result = await checkClearance(shapes);
    expect(result.lids).toHaveLength(2);
    for (const { key, body } of result.lids) {
      const { pieces } = done(await fitPiece(shapes, fitPairOf(result, key)!, { make: true }));
      expect(pieces.map((piece) => piece.name)).toEqual(["Lid (fit piece)", "Box (fit piece)"]);
      for (const piece of pieces) expect(piece.x > 150).toBe(body === copy.id);
    }
  }, 60_000);

  it("tells a lid from its box where both ids have one base", async () => {
    // As Make lid named it up to 1.217.0 for a box that was in a group once.
    const [box, lid] = await lidded({ type: "plug", gap: 0.2 });
    const id = derivedLocalId("box-1", "ungroup");
    const shapes = [{ ...box, id }, { ...lid, id: `${id}-lid-7`, lidFor: { ...lid.lidFor!, body: id } }];
    const bundle = canonicalizeShape({ ...groupedShape(shapes)!, groupOperation: "bundle", id: "bundle", name: "Bundle" });
    for (const design of [shapes, [bundle]]) {
      expect(done(await cut(design)).pieces.map((piece) => piece.name)).toEqual(["Lid (fit piece)", "Box (fit piece)"]);
    }
  }, 60_000);

  it("keeps a dovetail's section whole", async () => {
    const block = part("Bar", { width: 80, depth: 40, height: 20 });
    const { parts } = await splitShapeIfCrossed(block, { axis: "x", normal: [1, 0, 0], position: 0 } as Parameters<typeof splitShapeIfCrossed>[1],
      normalizeSplitConnectorOptions({ kind: "dovetail", count: 1, clearance: 0.2 }, splitConnectorDefaults(null)));
    const made = done(await cut(parts!.slice(0, 2)));
    expect(made.least).toBeGreaterThan(5);
    expect(made.size).toBeGreaterThanOrEqual(made.least);
  });

  // The tongue of a bar turned by 45 degrees runs across the corners of its box: in those lies only the seam.
  it.each([8, 16])("keeps some of the tongue of a turned dovetail in a piece of %s mm", async (size) => {
    const bar = part("Bar", { width: 76, depth: 76, height: 24, rotation: 45 });
    const { parts } = await splitShapeIfCrossed(bar, { axis: "y", normal: [0, 1, 0], position: 12 } as Parameters<typeof splitShapeIfCrossed>[1],
      normalizeSplitConnectorOptions({ kind: "dovetail", count: 1, clearance: 0.3 }, splitConnectorDefaults(null)));
    const { pieces } = done(await cut(parts!.slice(0, 2), size));
    const [low, high] = [...pieces].sort((one, other) => one.elevation - other.elevation);
    // The seam is at 12: the tongue stands above it, in the groove of the other piece.
    expect(low.elevation + low.height).toBeGreaterThan(15);
    expect(high.elevation).toBeCloseTo(12, 1);
    const above = part("above", { width: 400, depth: 400, height: 10, elevation: 12.1 });
    expect(await volumeOf((await buildIntersectionShapeFromSelection([low, above], 1_000_000)).group!)).toBeGreaterThan(5);
  });

  it("takes a short piece of a six-sided peg at a corner, and says when a length holds too little", async () => {
    const pair = async (given: Partial<WorkplaneShape>, width: number) => [
      await group("Plate", part("solid", { width: width + 40, depth: width + 40, height: 10 }), part("bore", { ...given, width: width + 0.4, depth: width + 0.4, height: 30, elevation: -5, hole: true })),
      part("Peg", { ...given, width, depth: width, height: 30, elevation: -5 }),
    ];
    const { pieces } = done(await cut(await pair({ kind: "polygon", sides: 6 }, 100), 8));
    expect(await gapOf(pieces)).toBeCloseTo(0.2, 1);
    // 5 mm of so large a round peg is as good as flat: the two pieces would only lie against each other.
    const made = await cut(await pair({ kind: "cylinder" }, 300), 5);
    expect(made).toEqual({ refused: "short" });
    expect(fitPieceRefusalText("short")).toBe("No fit piece: this length holds too little of the fit, take a longer one.");
  });

  // The faces of a three-sided peg stand 120 degrees apart: none of them looks straight at another.
  it("takes one of two three-sided pegs, not both with all that lies between them", async () => {
    const at = [-30, 30];
    const shapes = [
      await group("Plate", part("solid", { width: 120, depth: 60, height: 10 }),
        ...at.map((x) => part(`bore${x}`, { kind: "polygon", sides: 3, width: 20.8, depth: 20.8, height: 30, elevation: -5, x, hole: true }))),
      await group("Pegs", part("cap", { width: 120, depth: 60, height: 4, elevation: 12 }),
        ...at.map((x) => part(`peg${x}`, { kind: "polygon", sides: 3, width: 20, depth: 20, height: 14, elevation: -2, x }))),
    ];
    expect(done(await cut(shapes)).whole).toBeLessThan(40);
  });

  it("still cuts a press fit whose faces all look one way, at the proposed length and as a whole", async () => {
    // Pressed 0.5 mm into each other: hardly anything but the two level faces lies beside the other part.
    const slabs = [part("Under", { width: 50, depth: 50, height: 10 }), part("Over", { width: 80, depth: 80, height: 10, elevation: 9.5 })];
    for (const size of [undefined, 50]) expect(await cut(slabs, size)).toMatchObject({ refused: null });
  });

  it("cuts parts that stand turned square to their own faces", async () => {
    const straight = await pegged("box", 20, 0.2);
    const turned = done(await cut(straight.map((shape) => ({ ...shape, rotation: 33 }))));
    expect(Math.abs(await volumeOf(turned.pieces[1]) - 20 * 20 * 16)).toBeLessThan(20);
    expect(await gapOf(turned.pieces)).toBeCloseTo(0.2, 2);
  });

  it("finds parts inside a bundle, and takes a loose hole along", async () => {
    const shapes = await pegged("cylinder", 20, 0.2);
    const bundle = canonicalizeShape({ ...groupedShape(shapes, { vertices: [], faces: [] }), groupOperation: "bundle", id: "bundle", name: "Bundle" });
    const plain = done(await cut([bundle]));
    const drilled = done(await cut([...shapes, part("Drill", { kind: "cylinder", width: 6, depth: 6, height: 60, elevation: -20, hole: true })]));
    expect(await volumeOf(drilled.pieces[1])).toBeLessThan(await volumeOf(plain.pieces[1]) - 300);
  });

  it("tells parts of a bundle apart that were cut from one body taken out of a group", async () => {
    // The halves of a split, or the pieces of a puzzle: put into a bundle, their ids have one base.
    const [plate, peg] = await pegged("cylinder", 20, 0.2);
    const [other, wide] = await pegged("cylinder", 30, 0.4);
    const named = [plate, peg, { ...other, x: other.x + 90 }, { ...wide, x: wide.x + 90 }].map((shape, index) => ({ ...shape, id: `body-ungroup-a-b-c-split-${index}-d-e-f`, name: `Part ${index + 1}` }));
    const bundle = { ...groupedShape(named)!, id: "Bundle", groupOperation: "bundle" as const };
    const result = await checkClearance([bundle]);
    const gaps = [...result.tight, ...result.fine];
    expect(gaps).toHaveLength(2);
    for (const gap of gaps) {
      const made = done(await fitPiece([bundle], fitPairOf(result, clearancePairKey(gap.a, gap.b))!, { make: true }));
      const names = [gap.a, gap.b].map((key) => result.parts.find((entry) => entry.key === key)!.name);
      expect(made.pieces.map(({ name }) => name)).toEqual(names.map((name) => `${name} (fit piece)`));
      expect(Math.abs((await gapOf(made.pieces))! - gap.gapMm)).toBeLessThan(0.02);
    }
  });

  it("takes the loose holes round a selection along", async () => {
    const shapes = await pegged("cylinder", 20, 0.2);
    const drill = part("Drill", { kind: "cylinder", width: 12, depth: 12, height: 60, elevation: -20, hole: true });
    const bundle = canonicalizeShape({ ...groupedShape([drill, part("Far", { x: 200 })], { vertices: [], faces: [] })!, groupOperation: "bundle", id: "bundle", name: "Bundle" });
    for (const hole of [drill, bundle]) {
      const { all, ...around } = clearanceSurroundings(shapes, [...shapes, hole, part("Other", { x: 100 })]);
      expect(all).toEqual([hole]);
      const result = await checkClearance(shapes, around);
      expect(result.parts.map(({ id }) => id)).toEqual(["Plate", "Peg"]);
      const made = done(await fitPiece([...shapes, ...all], fitPairOf(result, firstRow(result))!, { make: true }));
      expect(Math.abs(await volumeOf(made.pieces[1]) - Math.PI * (10 ** 2 - 6 ** 2) * 16)).toBeLessThan(25);
    }
    expect(clearanceSurroundings(shapes, [...shapes, { ...drill, hidden: true }]).all).toEqual([]);
  }, 60_000);

  it.each(["group", "intersection"])("tells that the kernel ran out of memory in the %s step", async (step) => {
    const shapes = [...await pegged("cylinder", 20, 0.2), part("Drill", { kind: "cylinder", width: 6, depth: 6, height: 60, elevation: -20, hole: true })];
    const result = await checkClearance(shapes);
    broken.step = step;
    try {
      await expect(fitPiece(shapes, fitPairOf(result, firstRow(result))!, { make: true })).rejects.toThrow("out of memory");
    } finally {
      broken.step = "";
    }
  });

  it("says why there is none", async () => {
    const box = (id: string, x: number) => part(id, { x });
    expect(await cut([box("A", 0), box("B", 20)])).toEqual({ refused: "flat" });
    expect(await cut([box("A", 0), box("B", 20.5)])).toEqual({ refused: "flat" });
    expect(await cut(await lidded({ type: "slide" }))).toEqual({ refused: "kind" });
    const both = (await buildGroupedShapeFromSelection([box("A", 0), box("B", 20.5)], 1_000_000)).group!;
    expect(await cut([both])).toEqual({ refused: "same" });
    expect(fitPieceRefusalText("screw")).toBe("No fit piece: screw lids are not possible yet.");
  });

  it("names a screw lid as one", async () => {
    const [box, lid] = await lidded({ type: "plug", gap: 0.2 });
    expect(await cut([box, { ...lid, lidFor: { ...lid.lidFor!, options: { ...lid.lidFor!.options, type: "screw" } } }])).toEqual({ refused: "screw" });
  });

  it("cuts a lid whose box was grouped with other parts since, and knows a screw lid there too", async () => {
    const [box, lid] = await lidded({ type: "plug", gap: 0.2 });
    const outer = await group("Outer", { ...box, id: derivedLocalId("Box", "group-child") }, part("Drain", { kind: "cylinder", width: 8, depth: 8, height: 10, elevation: -4, hole: true }));
    const design = [outer, lid];
    expect(clearanceSurroundings([lid], design).lidMates).toEqual([outer]);
    const drill = part("Drill", { kind: "cylinder", width: 12, depth: 12, height: 200, elevation: -50, x: 30, z: 20, hole: true });
    for (const holes of [[], [drill]]) {
      const { all, ...around } = clearanceSurroundings([lid], [...design, ...holes]);
      const result = await checkClearance([lid], around);
      expect(result.lids).toMatchObject([{ body: "Outer", unchecked: null }]);
      const made = done(await fitPiece([lid, ...all], fitPairOf(result, result.lids[0].key)!, { make: true }));
      expect(made.pieces.map((piece) => piece.name)).toEqual(["Lid (fit piece)", "Outer (fit piece)"]);
    }
    const screw = { ...lid, lidFor: { ...lid.lidFor!, options: { ...lid.lidFor!.options, type: "screw" as const } } };
    expect(await cut([outer, screw])).toEqual({ refused: "screw" });
  }, 60_000);

  it("does not take the break-off tabs of a draw latch for a fit, also beside a loose hole", async () => {
    const open = await group("open", part("outside", { width: 90, depth: 60, height: 40 }), part("inside", { width: 84, depth: 54, height: 40, elevation: 3, hole: true }));
    const result = await lidForShapes([open], normalizeLidOptions({ latchStyle: "draw", latches: 1, latchSides: "front" }));
    const levers = result.latch!.clips!;
    const box = { ...(await buildGroupedShapeFromSelection([open, result.latch!.body], 1_000_000)).group!, id: "Box", name: "Box" };
    const lid = { ...result.lid!, id: "Lid", name: "Lid", x: result.lid!.x + 200, lidFor: { body: "Box", options: { latches: 1, latchStyle: "draw" }, parts: [levers.id] } } as WorkplaneShape;
    const drill = part("Drill", { kind: "cylinder", width: 12, depth: 12, height: 60, elevation: -20, hole: true });
    // Merged into one body only the lid still says whose box it is.
    const merged = { ...box, groupedShapes: undefined };
    for (const body of [box, merged]) {
      const { lidMates, looseHoles } = clearanceSurroundings([body, levers], [body, lid, levers, drill]);
      expect([lidMates, looseHoles]).toEqual([[lid], [drill]]);
      const found = await checkClearance([body, levers], { lidMates, looseHoles });
      expect(found.overlaps).toEqual([]);
      // The link has room to the box, but none of it can be tried apart: it all prints in place.
      const pair = fitPairOf(found, fitPairKey(found, ["Box", levers.id])!)!;
      expect(await fitPiece([body, levers, lid, drill], pair)).toEqual({ refused: "latch" });
    }
    // The lid itself does not go straight down.
    const all = await checkClearance([box, lid, levers]);
    expect(await fitPiece([box, lid, levers], fitPairOf(all, fitPairKey(all, ["Lid", "Box"])!)!)).toEqual({ refused: "kind" });
  }, 60_000);

  it("finds the pair by the two objects' ids, a lid first", async () => {
    const shapes = await lidded({ type: "plug", gap: 0.2, placeOnBox: true });
    const result = await checkClearance(shapes);
    expect(fitPairKey(result, ["Lid", "Box"])).toBe(result.lids[0].key);
    expect(fitPairKey(result, ["Box", "Lid"])).toBe(result.lids[0].key);
    expect(fitPairKey(result, ["Box", "Other"])).toBeNull();
  });
});

describe("the clearance check and bodies that are not closed", () => {
  it("names them instead of passing over them", async () => {
    // Two walls of the cube that meet are missing: an opening the check does not close.
    const corner = (at: number) => [at & 1, (at >> 1) & 1, at >> 2].map((value) => value * 20);
    const walls = [[0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [1, 3, 7, 5]];
    const shell = clearanceMeshShape("shell", "Shell", "#c00", walls.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(corner)))!;
    const found = await checkClearance([shell, { ...shell, id: "other", x: 200 }, part("A", { x: 100 }), part("B", { x: 120.2 })]);
    expect(found.notClosed).toEqual(["Shell"]);
    expect(found.tight).toHaveLength(1);
  });
});
