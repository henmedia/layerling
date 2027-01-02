import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { OcctKernel } from "occt-wasm";
import { buildInsetSketchSolid } from "@/lib/cadSketchInset";
import { regeneratedToolInsertShape, TOOL_INSERT_COLOR, TOOL_INSERT_INLAY_COLOR, toolInsertInlayShape, toolInsertOf, toolInsertShape, toolInsertTestShape } from "@/lib/editorToolInsert";
import { GRIDFINITY_MAGNET_DEPTH, GRIDFINITY_MAGNET_DIAMETER } from "@/lib/gridfinityGeometry";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { pathWire } from "@/lib/sketchCadWire";
import { boxOfRings, pocketOutline, pocketSketchProfile, TOOL_INSERT_DEFAULTS, toolField, toolInsertPlan, type ToolInsertSettings, type ToolPicture } from "@/lib/toolInsert";
import { clashingPockets, correctedOutline, outlineWithPointAdded, outlineWithPointAt, outlineSpotAt, withPocketCorrection } from "@/lib/toolInsertOutline";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * The tool insert built as the editor builds it, with the real Manifold kernel: the tray, the pockets cut
 * into its top and the grip recesses in one group, as a box and as a Gridfinity block - and the pockets'
 * outline, traced from a picture, built as an exact body by the real OCCT kernel.
 */

// The sketch worker is not here: the pockets' body is a box round their outline, standing where the kernel
// puts a sketch body - at the middle of its outline.
vi.mock("@/lib/editorSketchCad", async () => {
  const { createLocalId } = await import("@/lib/localIds");
  return {
    cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number) => {
      const xs = sketchProfile.points.map((point) => point.x);
      const zs = sketchProfile.points.map((point) => point.z);
      const width = Math.max(...xs) - Math.min(...xs);
      const depth = Math.max(...zs) - Math.min(...zs);
      return { id: createLocalId("sketch-extrusion"), name: "Sketch", kind: "box", color: "#888888", x: (Math.max(...xs) + Math.min(...xs)) / 2, z: (Math.max(...zs) + Math.min(...zs)) / 2, elevation: 0, size: width, width, depth, height, rotation: 0, sketchProfile, sketchOperation: "extrude" };
    },
  };
});

const LIMIT = 250_000;
const PIXELS_PER_MM = 4;
const STEEL: [number, number, number] = [40, 42, 48];

/** A sheet of `width` x `height` mm seen from above, 4 pixels to the millimetre: `tool` says for a spot in mm whether a tool lies there. */
function sheet(width: number, height: number, tool: (x: number, y: number) => boolean): ToolPicture {
  const pixelWidth = width * PIXELS_PER_MM;
  const pixelHeight = height * PIXELS_PER_MM;
  const data = new Uint8ClampedArray(pixelWidth * pixelHeight * 4);
  for (let row = 0; row < pixelHeight; row += 1) {
    for (let column = 0; column < pixelWidth; column += 1) {
      let dark = 0;
      for (let sy = 0; sy < 3; sy += 1) for (let sx = 0; sx < 3; sx += 1) if (tool((column + (sx + 0.5) / 3) / PIXELS_PER_MM, (row + (sy + 0.5) / 3) / PIXELS_PER_MM)) dark += 1 / 9;
      data.set([...STEEL.map((value) => 245 + (value - 245) * dark), 255], (row * pixelWidth + column) * 4);
    }
  }
  return { pixels: { width: pixelWidth, height: pixelHeight, data }, pixelsPerMm: PIXELS_PER_MM };
}

/** A bar of 60 x 20 mm, its left top corner 30 mm from the left and 25 mm from the top of the sheet. */
const bar = (x: number, y: number) => x >= 30 && x <= 90 && y >= 25 && y <= 45;
/** The bar, and a round of 30 mm beside it. */
const barAndRound = (x: number, y: number) => bar(x, y) || Math.hypot(x - 125, y - 35) <= 15;

const outlineOf = (picture: ToolPicture, clearance: number) => pocketOutline(toolField(picture, 60), clearance);
const settings = (patch: Partial<ToolInsertSettings>): ToolInsertSettings => ({ ...TOOL_INSERT_DEFAULTS, ...patch });

/** The volume of a closed triangle soup, from the signed tetrahedra to the origin. */
function meshVolume(positions: readonly number[]) {
  let volume = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return Math.abs(volume);
}

/** How far a shape's own mesh reaches each way, in mm. */
function extent(shape: WorkplaneShape) {
  const positions = shape.importedMesh!.positions;
  const span = (offset: number) => {
    let min = Infinity;
    let max = -Infinity;
    for (let i = offset; i < positions.length; i += 3) {
      min = Math.min(min, positions[i]);
      max = Math.max(max, positions[i]);
    }
    return max - min;
  };
  return { width: span(0), height: span(1), depth: span(2) };
}

/** The bar's pocket with the middle of its left side pulled `by` mm further left, as it is dragged in the window's picture. */
function pulledBar(found: ReturnType<typeof outlineOf>, by: number) {
  const hold = outlineSpotAt(found.rings, { x: 29, y: 35 }, 2)!;
  const ring = hold.share === null ? hold.ring : outlineWithPointAdded(hold.ring, hold.index, hold.share);
  const index = hold.share === null ? hold.index : hold.index + 1;
  const corrections = withPocketCorrection([], hold.ring, outlineWithPointAt(ring, index, { x: hold.x - by, y: hold.y }));
  const outline = correctedOutline(found, corrections);
  expect(clashingPockets(outline.rings, corrections).rings).toEqual([]);
  return outline;
}

describe("the tool insert as a group", () => {
  it("cuts the pockets into the top of a block that is as large as they need", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    const set = settings({ clearance: 1, pocketDepth: 8, floor: 2, rim: 5, cornerRadius: 0 });
    const plan = toolInsertPlan(set, outline.box);
    // The bar and 1 mm round it, and a rim of 5 mm round that.
    expect(Math.abs(plan.width - 72)).toBeLessThan(0.6);
    expect(Math.abs(plan.depth - 32)).toBeLessThan(0.6);
    expect(plan.height).toBe(10);

    const insert = await toolInsertShape(outline, set, LIMIT);
    expect(insert.name).toBe("Tool insert");
    expect(insert.groupOperation).toBe("group");
    expect(insert.hole).toBeFalsy();
    expect([insert.x, insert.z, insert.elevation]).toEqual([0, 0, 0]);
    const [tray, pockets, ...grips] = insert.groupedShapes ?? [];
    expect(tray).toMatchObject({ name: "Insert tray", kind: "box", width: plan.width, depth: plan.depth, height: 10 });
    expect(tray.hole).toBeFalsy();
    // The pockets start 8 mm under the top and reach a little above it, so no skin is left.
    expect(pockets).toMatchObject({ name: "Insert pockets", hole: true, elevation: 2 });
    expect(pockets.height).toBeCloseTo(8.2, 6);
    expect(grips).toHaveLength(0);

    const size = extent(insert);
    expect(size.width).toBeCloseTo(plan.width, 3);
    expect(size.depth).toBeCloseTo(plan.depth, 3);
    expect(size.height).toBeCloseTo(10, 3);
    // The block less the pocket, which here is the box round the bar grown by 1 mm.
    expect(Math.abs(pockets.width - 62)).toBeLessThan(0.6);
    expect(Math.abs(pockets.depth! - 22)).toBeLessThan(0.6);
    expect(Math.abs(meshVolume(insert.importedMesh!.positions) - (plan.width * plan.depth * 10 - pockets.width * pockets.depth! * 8))).toBeLessThan(3);
  });

  it("cuts a grip recess as deep as the pockets where it was set, and none that lies beside the insert", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    const plain = settings({ clearance: 1, pocketDepth: 8, floor: 2, rim: 10, cornerRadius: 0, gripDiameter: 20 });
    // One across the bar's lower edge, half beside it; one far off the insert.
    const gripped = { ...plain, grips: [{ id: "a", x: 60, y: 45 }, { id: "b", x: 400, y: 300 }] };
    const plan = toolInsertPlan(gripped, outline.box);
    const without = await toolInsertShape(outline, plain, LIMIT);
    const insert = await toolInsertShape(outline, gripped, LIMIT);
    const grips = (insert.groupedShapes ?? []).slice(2);
    expect(grips).toHaveLength(1);
    expect(grips[0]).toMatchObject({ name: "Grip recess", kind: "cylinder", hole: true, width: 20, depth: 20, elevation: 2 });
    expect(grips[0].x).toBeCloseTo(60 - plan.centre.x, 3);
    expect(grips[0].z).toBeCloseTo(45 - plan.centre.y, 3);
    // It takes away what of its round lies outside the pocket: about half of it, 8 mm deep.
    const taken = meshVolume(without.importedMesh!.positions) - meshVolume(insert.importedMesh!.positions);
    const half = (Math.PI * 10 * 10 * 8) / 2;
    expect(taken).toBeGreaterThan(half * 0.8);
    expect(taken).toBeLessThan(half * 1.2);
    expect(extent(insert).height).toBeCloseTo(10, 3);
  });

  it("hollows a round grip recess down to the pockets' floor: half an ellipsoid as wide as set", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    const plain = settings({ clearance: 1, pocketDepth: 8, floor: 2, rim: 10, cornerRadius: 0, gripDiameter: 20 });
    const round = { ...plain, gripShape: "round" as const, grips: [{ id: "a", x: 60, y: 45 }] };
    const without = await toolInsertShape(outline, plain, LIMIT);
    const insert = await toolInsertShape(outline, round, LIMIT);
    const grips = (insert.groupedShapes ?? []).slice(2);
    expect(grips).toHaveLength(1);
    // Its middle at the top, 10 mm deep, its bottom on the pockets' floor 8 mm down.
    expect(grips[0]).toMatchObject({ name: "Grip recess", kind: "sphere", hole: true, width: 20, depth: 20, height: 16, elevation: 2 });
    // About half of the half ellipsoid lies outside the pocket: 2/3 x π x 10 x 10 x 8, halved.
    const taken = meshVolume(without.importedMesh!.positions) - meshVolume(insert.importedMesh!.positions);
    const half = ((2 / 3) * Math.PI * 10 * 10 * 8) / 2;
    expect(taken).toBeGreaterThan(half * 0.75);
    expect(taken).toBeLessThan(half * 1.25);
    // Less than the straight recess takes, and no deeper than the pockets: the floor stays whole.
    expect(taken).toBeLessThan((Math.PI * 10 * 10 * 8) / 2);
    expect(extent(insert).height).toBeCloseTo(10, 3);
  });

  it("cuts the grip recesses as deep as set for them, shallower and deeper than the pockets (Discussion #3249)", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    const plain = settings({ clearance: 1, pocketDepth: 8, floor: 3, rim: 10, cornerRadius: 0, gripDiameter: 20 });
    // One on the pocket's middle, all of it inside: only what lies below the pocket's floor is taken away.
    const inside = [{ id: "a", x: 60, y: 35 }];
    const solid = async (patch: Partial<ToolInsertSettings>) => meshVolume((await toolInsertShape(outline, { ...plain, ...patch }, LIMIT)).importedMesh!.positions);
    const without = await solid({});
    expect(Math.abs(without - await solid({ grips: inside, gripDepth: 4 }))).toBeLessThan(1);
    const deeper = without - await solid({ grips: inside, gripDepth: 10 });
    expect(deeper).toBeGreaterThan(Math.PI * 100 * 2 * 0.97);
    expect(deeper).toBeLessThan(Math.PI * 100 * 2 * 1.01);
    // Beside the pocket, half as deep takes half as much.
    const beside = [{ id: "a", x: 60, y: 45 }];
    const full = without - await solid({ grips: beside });
    expect((without - await solid({ grips: beside, gripDepth: 4 })) / full).toBeCloseTo(0.5, 2);
    const round = await toolInsertShape(outline, { ...plain, grips: beside, gripShape: "round", gripDepth: 50 }, LIMIT);
    // Held at 0.6 mm of floor, and the insert keeps the depth that was asked for.
    expect(round.groupedShapes![2]).toMatchObject({ kind: "sphere", height: 20.8 });
    expect(round.groupedShapes![2].elevation).toBeCloseTo(0.6, 6);
    expect(extent(round).height).toBeCloseTo(11, 3);
    expect(toolInsertOf(round)?.settings.gripDepth).toBe(50);
  });

  it("makes a Gridfinity block of half cells, each with a foot of its own, as wide as one and a half (Discussion #3249)", async () => {
    // 50 x 20 mm of pocket: two cells of 42 mm wide, or three of 21.
    const outline = outlineOf(sheet(120, 70, (x, y) => x >= 30 && x <= 78 && y >= 25 && y <= 43), 1);
    const set = settings({ base: "gridfinity", clearance: 1, pocketDepth: 8, floor: 2, rim: 3 });
    expect(toolInsertPlan(set, outline.box)).toMatchObject({ cells: { x: 2, z: 1 }, width: 83.5, depth: 41.5 });
    const half = { ...set, halfGrid: true };
    expect(toolInsertPlan(half, outline.box)).toMatchObject({ cells: { x: 3, z: 2 }, width: 62.5, depth: 41.5 });
    const insert = await toolInsertShape(outline, half, LIMIT);
    expect(insert.groupedShapes![0]).toMatchObject({ kind: "gridfinity", gridfinityHalfGrid: true, width: 62.5, depth: 41.5 });
    const size = extent(insert);
    expect(size.width).toBeCloseTo(62.5, 2);
    expect(size.depth).toBeCloseTo(41.5, 2);
    expect(toolInsertOf(insert)?.settings.halfGrid).toBe(true);
    // Six feet stand on the plate, not the one and a half of the whole grid.
    const { positions } = insert.importedMesh!;
    const lowest = Math.min(...positions.filter((_, index) => index % 3 === 1));
    const feet = new Set<string>();
    for (let index = 0; index < positions.length; index += 3) if (positions[index + 1] < lowest + 1e-3) feet.add(`${Math.floor((positions[index] + 31.5) / 21)},${Math.floor((positions[index + 2] + 21) / 21)}`);
    expect(feet.size).toBe(6);
  });

  it("bevels the pockets' rims: a body of its own round their tops, as wide as the bevel, taking a wedge along the rim", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    const plain = settings({ clearance: 1, pocketDepth: 8, floor: 2, rim: 5, cornerRadius: 0 });
    const without = await toolInsertShape(outline, plain, LIMIT);
    const insert = await toolInsertShape(outline, { ...plain, chamfer: 1.5 }, LIMIT);
    const [tray, pockets, bevel, ...rest] = insert.groupedShapes ?? [];
    expect(tray.name).toBe("Insert tray");
    expect(rest).toHaveLength(0);
    expect(bevel).toMatchObject({ name: "Insert pocket bevel", kind: "mesh", hole: true });
    // From 1.5 mm under the top to a little above it, 1.5 mm wider all round than the pocket.
    expect(bevel.elevation).toBeCloseTo(10 - 1.5, 6);
    expect(bevel.height).toBeCloseTo(1.5 + 0.2, 3);
    expect(bevel.width - pockets.width).toBeCloseTo(3, 1);
    expect(bevel.depth! - pockets.depth!).toBeCloseTo(3, 1);
    // A wedge of 1.5 x 1.5 mm, halved, along the pocket's rim (the bar's 62 x 22 mm), in steps of a print layer that reach
    // the bevel's line at their tops: a little more than the smooth wedge.
    const taken = meshVolume(without.importedMesh!.positions) - meshVolume(insert.importedMesh!.positions);
    const wedge = 2 * (62 + 22) * (1.5 * 1.5) / 2;
    expect(taken).toBeGreaterThan(wedge * 0.9);
    expect(taken).toBeLessThan(wedge * 1.4);
    const size = extent(insert);
    expect(size.width).toBeCloseTo(without.width, 3);
    expect(size.height).toBeCloseTo(10, 3);
  });

  it("keeps the bevel inside the insert's sides and no deeper than the pockets", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    // A rim of 1 mm leaves 0.2 mm above the thinnest wall of 0.8 mm: the bevel is that much at most.
    const narrow = await toolInsertShape(outline, settings({ clearance: 1, pocketDepth: 8, floor: 2, rim: 1, cornerRadius: 0, chamfer: 3 }), LIMIT);
    const bevel = narrow.groupedShapes![2];
    expect(bevel.name).toBe("Insert pocket bevel");
    expect(bevel.height).toBeLessThan(0.2 + 0.2 + 0.05);
    const size = extent(narrow);
    expect(size.width).toBeCloseTo(narrow.groupedShapes![0].width, 3);
    // Pockets 2 mm deep take a bevel of 2 mm at most, however much is set.
    const shallow = await toolInsertShape(outline, settings({ clearance: 1, pocketDepth: 2, floor: 2, rim: 10, cornerRadius: 0, chamfer: 5 }), LIMIT);
    expect(shallow.groupedShapes![2].height).toBeCloseTo(2 + 0.2, 3);
  });

  it("rounds the block's corners, and makes it exactly as wide and deep as set", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 0.5);
    const insert = await toolInsertShape(outline, settings({ fixedSize: true, width: 100, depth: 50, cornerRadius: 6, pocketDepth: 6, floor: 3 }), LIMIT);
    const tray = insert.groupedShapes![0];
    expect(tray).toMatchObject({ kind: "roundedBox", width: 100, depth: 50, height: 9, cornerFillet: 6 });
    const size = extent(insert);
    expect(size.width).toBeCloseTo(100, 2);
    expect(size.depth).toBeCloseTo(50, 2);
    // The pocket lies in the block's middle, wherever the bar lay on the sheet.
    const pockets = insert.groupedShapes![1];
    expect(pockets.x).toBeCloseTo(0, 1);
    expect(pockets.z).toBeCloseTo(0, 1);
  });

  it("refuses a block the pockets do not fit, and a picture without a tool", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    await expect(toolInsertShape(outline, settings({ fixedSize: true, width: 50, depth: 50 }), LIMIT)).rejects.toThrow(/at least \d+(\.\d+)? × \d+(\.\d+)? mm/);
    const empty = outlineOf(sheet(60, 40, () => false), 1);
    expect(empty.rings).toHaveLength(0);
    await expect(toolInsertShape(empty, settings({}), LIMIT)).rejects.toThrow(/No tool was found/);
  });

  it("builds a Gridfinity block of whole cells and units, filled to its top, without a stacking lip", async () => {
    const outline = outlineOf(sheet(180, 70, barAndRound), 1);
    expect(outline.rings).toHaveLength(2);
    const set = settings({ base: "gridfinity", clearance: 1, pocketDepth: 12, floor: 2 });
    const plan = toolInsertPlan(set, outline.box);
    // 112 mm of tools and room, a rim of 4 mm each side: three cells of 42 mm; 12 + 2 mm on the feet: three units.
    expect(plan.cells).toEqual({ x: 3, z: 1, y: 3 });
    expect(plan).toMatchObject({ width: 125.5, depth: 41.5, height: 21 });

    const insert = await toolInsertShape(outline, set, LIMIT);
    const [tray, pockets] = insert.groupedShapes ?? [];
    expect(tray).toMatchObject({ name: "Insert tray", kind: "gridfinity", gridfinityType: "bin", width: 125.5, depth: 41.5, height: 21, gridfinityLip: false, gridfinityFloorHeight: 21 });
    expect(pockets).toMatchObject({ hole: true, elevation: 9 });
    const size = extent(insert);
    expect(size.width).toBeCloseTo(125.5, 2);
    expect(size.depth).toBeCloseTo(41.5, 2);
    expect(size.height).toBeCloseTo(21, 2);
    // Solid but for the pockets: more than a block from the feet's top up, less than the whole box.
    const volume = meshVolume(insert.importedMesh!.positions);
    const pocket = pockets.width * pockets.depth! * 12;
    expect(volume).toBeLessThan(125.5 * 41.5 * 21 - pocket);
    expect(volume).toBeGreaterThan(125.5 * 41.5 * (21 - 4.75) - pocket);
  });

  it("gives a Gridfinity block the usual magnet holes under its feet when asked, four to a cell (Discussion #2427)", async () => {
    const outline = outlineOf(sheet(180, 70, barAndRound), 1);
    const plain = settings({ base: "gridfinity", clearance: 1, pocketDepth: 12, floor: 2 });
    const without = await toolInsertShape(outline, plain, LIMIT);
    const insert = await toolInsertShape(outline, { ...plain, magnets: true }, LIMIT);
    const [tray] = insert.groupedShapes ?? [];
    expect(tray).toMatchObject({ kind: "gridfinity", gridfinityType: "bin", gridfinityMagnets: true, width: 125.5, height: 21 });
    expect(without.groupedShapes?.[0].gridfinityMagnets).not.toBe(true);
    // Three cells, four holes each: as much less as twelve holes of 6.5 x 2.4 mm take, the rest as it was.
    const holes = 12 * Math.PI * (GRIDFINITY_MAGNET_DIAMETER / 2) ** 2 * GRIDFINITY_MAGNET_DEPTH;
    const taken = meshVolume(without.importedMesh!.positions) - meshVolume(insert.importedMesh!.positions);
    expect(taken).toBeGreaterThan(holes * 0.9);
    expect(taken).toBeLessThan(holes * 1.1);
    const size = extent(insert);
    expect(size.height).toBeCloseTo(21, 2);
  });

  it("keeps its settings and pockets, and is made anew from them where it stands (Discussion #2427)", async () => {
    const outline = outlineOf(sheet(180, 70, barAndRound), 1);
    const first = await toolInsertShape(outline, settings({ clearance: 1, pocketDepth: 8 }), LIMIT);
    const kept = toolInsertOf(first);
    expect(kept?.settings).toMatchObject({ base: "box", pocketDepth: 8, clearance: 1, magnets: false });
    expect(kept?.pockets.rings).toHaveLength(2);
    expect(kept?.pockets.box).toEqual(outline.box);

    // Moved and turned on the plate, then made anew as a Gridfinity block with magnets from the kept pockets.
    const placed = { ...first, name: "Pliers", x: 40, z: -25, elevation: 3, rotation: 90 };
    const next = await regeneratedToolInsertShape(placed, kept!.pockets, { ...kept!.settings, base: "gridfinity", magnets: true }, LIMIT);
    expect(next).toMatchObject({ id: first.id, name: "Pliers", x: 40, z: -25, elevation: 3, rotation: 90, groupOperation: "group" });
    expect(next.groupedShapes?.[0]).toMatchObject({ kind: "gridfinity", gridfinityMagnets: true });
    expect(toolInsertOf(next)?.settings).toMatchObject({ base: "gridfinity", magnets: true, pocketDepth: 8 });
    expect(toolInsertOf(next)?.pockets.rings).toHaveLength(2);
  });

  it("engraves the labels beside their pockets as deep as set, and keeps them when it is made anew (Discussion #3084)", async () => {
    const outline = outlineOf(sheet(180, 70, barAndRound), 1);
    const set = settings({
      clearance: 1, pocketDepth: 8, floor: 2, rim: 5, cornerRadius: 0, labelSize: 8, labelDepth: 1,
      labels: [{ id: "label-1", x: 60, y: 35, text: "PLIERS" }, { id: "label-2", x: 125, y: 35, text: "Tape", turned: true }],
    });
    const plain = await toolInsertShape(outline, { ...set, labels: [] }, LIMIT);
    const insert = await toolInsertShape(outline, set, LIMIT);
    const texts = (insert.groupedShapes ?? []).filter((part) => part.kind === "text").sort((a, b) => (a.name < b.name ? -1 : 1));
    expect(texts.map((part) => [part.name, part.text, part.hole, part.rotation])).toEqual([["PLIERS", "PLIERS", true, 0], ["Tape", "Tape", true, 90]]);
    // From the top 1 mm down, and a little above it, so no skin is left.
    texts.forEach((part) => expect(part.elevation).toBeCloseTo(9, 6));
    // The tray is larger by the labels at its front and its right, and as high as before.
    const [before, after] = [extent(plain), extent(insert)];
    expect(after.depth).toBeGreaterThan(before.depth);
    expect(after.width).toBeGreaterThan(before.width + 8);
    expect(after.height).toBeCloseTo(10, 3);
    // Letters are cut into the top: a floor 1 mm under it, where nothing else has one.
    const depths = (shape: WorkplaneShape) => {
      const { positions } = shape.importedMesh!;
      let top = -Infinity;
      for (let i = 1; i < positions.length; i += 3) top = Math.max(top, positions[i]);
      const found: [number, number][] = [];
      for (let i = 0; i < positions.length; i += 3) if (Math.abs(top - 1 - positions[i + 1]) < 1e-3) found.push([positions[i], positions[i + 2]]);
      return found;
    };
    expect(depths(plain)).toHaveLength(0);
    const engraved = depths(insert);
    expect(engraved.length).toBeGreaterThan(50);
    // The turned one stands at the right and is taller than wide there.
    const right = engraved.filter(([x]) => x > texts[1].x! - texts[1].depth! / 2 - 0.01);
    const span = (values: number[]) => Math.max(...values) - Math.min(...values);
    expect(span(right.map(([, z]) => z))).toBeCloseTo(texts[1].width!, 1);
    expect(span(right.map(([x]) => x))).toBeCloseTo(texts[1].depth!, 1);

    const kept = toolInsertOf(insert)!;
    expect(kept.settings.labels).toEqual(set.labels);
    const next = await regeneratedToolInsertShape(insert, kept.pockets, { ...kept.settings, pocketDepth: 12 }, LIMIT);
    expect((next.groupedShapes ?? []).filter((part) => part.kind === "text").map((part) => part.text).sort()).toEqual(["PLIERS", "Tape"]);
  });

  it("is as large as an outline corrected by hand needs, and keeps the correction when it is made anew (Discussion #2427)", async () => {
    const found = outlineOf(sheet(180, 70, barAndRound), 1);
    const outline = pulledBar(found, 12);
    const set = settings({ clearance: 1, pocketDepth: 8, floor: 2, rim: 5, cornerRadius: 0 });
    const [before, after] = [await toolInsertShape(found, set, LIMIT), await toolInsertShape(outline, set, LIMIT)];
    // Pulled 12 mm to the left, where the bar's edge was the pockets' own.
    expect(extent(after).width).toBeCloseTo(extent(before).width + 12, 0);
    const kept = toolInsertOf(after)!;
    expect(kept.pockets.rings).toEqual(outline.rings);
    const next = await regeneratedToolInsertShape(after, kept.pockets, { ...kept.settings, pocketDepth: 12 }, LIMIT);
    expect(extent(next).width).toBeCloseTo(extent(after).width, 3);
  });

  it("never engraves deeper than the pockets, so the floor stays whole (Discussion #3084)", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    const insert = await toolInsertShape(outline, settings({ clearance: 1, pocketDepth: 1, floor: 0.6, labelDepth: 5, labels: [{ id: "label-1", x: 60, y: 35, text: "Saw" }] }), LIMIT);
    const [text] = (insert.groupedShapes ?? []).filter((part) => part.kind === "text");
    expect(text.elevation).toBeCloseTo(0.6, 6);
  });
});

describe("the pockets' outline as an exact body", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  it("is built by the kernel as one valid solid per tool, as large as the tool and the room round it", () => {
    const outline = outlineOf(sheet(180, 70, barAndRound), 1);
    let id = 0;
    const profile = pocketSketchProfile(outline, { x: 0, y: 0 }, (prefix) => `${prefix}-${(id += 1)}`);
    const regions = cadSketchRegions(profile);
    expect(regions).toHaveLength(2);
    const solids = regions.map((region) => {
      expect(region.holes).toHaveLength(0);
      // As the sketch worker extrudes an area: a face in the outline, raised.
      const solid = cad.extrude(cad.makeFace(pathWire(cad, region.outer)), 0, 10, 0);
      expect(cad.isValid(solid)).toBe(true);
      return cad.getBoundingBox(solid);
    }).sort((a, b) => a.xmin - b.xmin);
    const spans = solids.map((box) => [box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin].sort((a, b) => a - b));
    // The bar of 60 x 20 mm and the round of 30 mm, each 1 mm larger all round, 10 mm high.
    expect(Math.abs(spans[0][0] - 10)).toBeLessThan(1e-6);
    expect(Math.abs(spans[0][1] - 22)).toBeLessThan(0.5);
    expect(Math.abs(spans[0][2] - 62)).toBeLessThan(0.5);
    expect(Math.abs(spans[1][1] - 32)).toBeLessThan(0.5);
    expect(Math.abs(spans[1][2] - 32)).toBeLessThan(0.5);
    // Where they lie on the sheet: the bar's left edge 29 mm from the left, the round's right edge at 141 mm.
    expect(Math.abs(solids[0].xmin - 29)).toBeLessThan(0.5);
    expect(Math.abs(solids[1].xmax - 141)).toBeLessThan(0.5);
  });

  it("is a valid solid as well where an outline was corrected by hand (Discussion #2427)", () => {
    const outline = pulledBar(outlineOf(sheet(180, 70, barAndRound), 1), 12);
    let id = 0;
    const regions = cadSketchRegions(pocketSketchProfile(outline, { x: 0, y: 0 }, (prefix) => `${prefix}-${(id += 1)}`));
    expect(regions).toHaveLength(2);
    const boxes = regions.map((region) => {
      const solid = cad.extrude(cad.makeFace(pathWire(cad, region.outer)), 0, 10, 0);
      expect(cad.isValid(solid)).toBe(true);
      return cad.getBoundingBox(solid);
    });
    expect(Math.min(...boxes.map((box) => box.xmin))).toBeCloseTo(17, 0);
  });
});

describe("the coloured inlays of a tool insert (Discussion #2427)", () => {
  const set = settings({ clearance: 1, rim: 5, cornerRadius: 0 });

  it("are one piece for each pocket, set in by the gap, where the pockets lie in the insert", async () => {
    const outline = outlineOf(sheet(160, 70, barAndRound), 1);
    const made = await toolInsertInlayShape(outline, set, { gap: 0.3, thickness: 1.2 }, LIMIT);
    expect(made).toMatchObject({ groupOperation: "bundle", name: "Insert inlays" });
    expect(made.height).toBeCloseTo(1.2, 4);
    expect(toolInsertOf(made)).toBeNull();
    const pieces = made.groupedShapes!;
    expect(pieces).toHaveLength(2);
    // Where the stand-in puts a body: the middle of its outline's points.
    const middle = (index: number) => {
      const xs = outline.rings[index].nodes.map((node) => node.x);
      return (Math.min(...xs) + Math.max(...xs)) / 2;
    };
    pieces.forEach((piece, index) => {
      // The kernel sets the outline in (the stand-in here leaves it as it is): the sketch keeps the pocket's line and the gap.
      expect(piece).toMatchObject({ name: "Insert inlay", color: TOOL_INSERT_INLAY_COLOR, sketchProfile: { inset: { distance: 0.3, radius: 0 } } });
      expect(piece.hole).toBeFalsy();
      expect(piece.x - pieces[0].x).toBeCloseTo(middle(index) - middle(0), 2);
    });
    // No gap: the outline itself.
    const tight = await toolInsertInlayShape(outline, set, { gap: 0, pockets: [0] }, LIMIT);
    expect(tight.groupedShapes).toBeUndefined();
    expect(tight.sketchProfile!.inset).toBeUndefined();
    expect(tight).toMatchObject({ x: 0, z: 0, height: 1 });
  });

  it("come in a plate as thick as they are, which keeps its own colour", async () => {
    const outline = outlineOf(sheet(160, 70, barAndRound), 1);
    const plan = toolInsertPlan(set, outline.box);
    const made = await toolInsertInlayShape(outline, { ...set, grips: [{ id: "a", x: 60, y: 45 }] }, { plate: true, thickness: 2 }, LIMIT);
    expect(made.groupedShapes!.map((piece) => piece.name)).toEqual(["Insert test print", "Insert inlay", "Insert inlay"]);
    expect(made.groupedShapes!.map((piece) => piece.color)).toEqual([TOOL_INSERT_COLOR, TOOL_INSERT_INLAY_COLOR, TOOL_INSERT_INLAY_COLOR]);
    for (const piece of made.groupedShapes!) expect(piece.height).toBeCloseTo(2, 4);
    expect(made.width).toBeCloseTo(plan.width, 2);
    // No grip recess in the plate.
    expect(made.groupedShapes![0].groupedShapes!.some((part) => part.kind === "cylinder")).toBe(false);
  });

  it("are refused, by the pocket's number, where the gap leaves nothing of a piece", async () => {
    const outline = outlineOf(sheet(160, 70, (x, y) => (x > 30 && x < 90 && y > 30 && y < 32) || Math.hypot(x - 125, y - 35) < 15), 0.2);
    expect(outline.rings).toHaveLength(2);
    await expect(toolInsertInlayShape(outline, set, { gap: 2 }, LIMIT)).rejects.toThrow(/Pocket 1 /);
    const round = outline.rings.findIndex((ring) => ring.nodes[0].x > 100);
    await expect(toolInsertInlayShape(outline, set, { gap: 2, pockets: [round] }, LIMIT)).resolves.toMatchObject({ name: "Insert inlay" });
    await expect(toolInsertInlayShape(outline, { ...set, fixedSize: true, width: 20, depth: 20 }, {}, LIMIT)).rejects.toThrow(/do not fit/);
  });

  it("are built by the kernel as exact bodies, smaller than the pocket by the gap on every side", async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    const cad = await OcctKernel.init({ wasm });
    const outline = outlineOf(sheet(180, 70, barAndRound), 1);
    let id = 0;
    for (const ring of outline.rings) {
      const solid = buildInsetSketchSolid(cad, pocketSketchProfile({ rings: [ring] }, { x: 0, y: 0 }, (prefix) => `${prefix}-${(id += 1)}`), { distance: 0.25, radius: 0 }, 1);
      expect(solid).not.toBeNull();
      expect(cad.isValid(solid!)).toBe(true);
      const pocket = boxOfRings([ring])!;
      const piece = cad.getBoundingBox(solid!);
      const spans = [piece.xmax - piece.xmin, piece.ymax - piece.ymin, piece.zmax - piece.zmin].sort((a, b) => a - b);
      const sides = [pocket.maxX - pocket.minX, pocket.maxY - pocket.minY].sort((a, b) => a - b);
      expect(spans[0]).toBeCloseTo(1, 5);
      expect(spans[1]).toBeCloseTo(sides[0] - 0.5, 1);
      expect(spans[2]).toBeCloseTo(sides[1] - 0.5, 1);
    }
  });
});

describe("the test print of a tool insert (Discussion #2427)", () => {
  const set = settings({ clearance: 1, rim: 5, cornerRadius: 0 });

  it("cuts the pockets and the recesses right through a thin plate as large as the insert", async () => {
    const outline = outlineOf(sheet(160, 70, barAndRound), 1);
    const plan = toolInsertPlan(set, outline.box);
    const plate = await toolInsertTestShape(outline, set, {}, LIMIT);
    expect(extent(plate).height).toBeCloseTo(1, 4);
    expect(extent(plate).width).toBeCloseTo(plan.width, 2);
    expect(extent(plate).depth).toBeCloseTo(plan.depth, 2);
    // The stand-in sketch body is one box round both pockets; it goes through the whole plate, so only the rest is left.
    const pocket = plate.groupedShapes![1];
    expect(meshVolume(plate.importedMesh!.positions)).toBeCloseTo(plan.width * plan.depth - pocket.width * pocket.depth!, 0);
    // It is not the insert: nothing offers to make it anew with the insert's settings.
    expect(toolInsertOf(plate)).toBeNull();
    const one = await toolInsertTestShape(outline, { ...set, gripShape: "round", gripDiameter: 20, grips: [{ id: "a", x: 60, y: 45 }] }, { pockets: [outline.rings.findIndex((ring) => ring.nodes[0].x < 100)], thickness: 2 }, LIMIT);
    expect(one.width).toBeLessThan(75);
    expect(one.height).toBeCloseTo(2, 4);
    expect(one.groupedShapes![2]).toMatchObject({ kind: "cylinder", hole: true, width: 20 });
  });

  it("frames the outside edge, and lays plate and frame clear of each other, the longer side kept short", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    const round = { ...set, cornerRadius: 6 };
    const plan = toolInsertPlan(round, outline.box);
    const frame = await toolInsertTestShape(outline, round, { part: "edge", thickness: 1 }, LIMIT);
    expect(extent(frame).width).toBeCloseTo(plan.width, 2);
    expect(extent(frame).height).toBeCloseTo(1, 4);
    const ring = plan.width * plan.depth - (plan.width - 8) * (plan.depth - 8);
    const volume = meshVolume(frame.importedMesh!.positions);
    expect(volume).toBeLessThan(ring);
    expect(volume).toBeGreaterThan(ring * 0.9);
    const both = await toolInsertTestShape(outline, round, { part: "both" }, LIMIT);
    expect(both).toMatchObject({ groupOperation: "bundle" });
    expect(both.width).toBeCloseTo(plan.width, 1);
    expect(both.depth).toBeCloseTo(2 * plan.depth + 8, 1);
    // A tall insert's pieces stand beside each other.
    const tall = outlineOf(sheet(70, 120, (x, y) => bar(y, x)), 1);
    const beside = await toolInsertTestShape(tall, round, { part: "both" }, LIMIT);
    expect(beside.width).toBeCloseTo(2 * toolInsertPlan(round, tall.box).width + 8, 1);
    expect(both.groupedShapes!.map((piece) => piece.name)).toEqual(["Insert test print", "Insert test frame"]);
  });

  it("is refused where the insert itself would be", async () => {
    const outline = outlineOf(sheet(120, 70, bar), 1);
    await expect(toolInsertTestShape(outline, { ...set, fixedSize: true, width: 20, depth: 20 }, {}, LIMIT)).rejects.toThrow(/do not fit/);
  });
});
