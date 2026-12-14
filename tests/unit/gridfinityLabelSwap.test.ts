import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { createShapeObject, shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { exportColorOrder } from "@/lib/editorBooleans";
import { colorUses } from "@/lib/exportColors";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { boundsForShapes, meshForShape } from "@/lib/editorMeshCore";
import {
  GRIDFINITY_LIP_HEIGHT,
  GRIDFINITY_SWAP_LABEL_THICKNESS,
  gridfinityCompartmentLabelCell,
  gridfinityCompartmentLabelMaxWidth,
  gridfinityCompartmentPieces,
  gridfinityHasLabelText,
  gridfinityLabelMaxWidth,
  gridfinityLabelPieces,
  gridfinityLabelProfileEnds,
  gridfinityLabelSlotCuts,
  gridfinityLabelTextPlaces,
  gridfinityPlan,
  gridfinitySceneWithLabels,
  gridfinitySwapLabelPlaces,
  gridfinitySwapLabelProfile,
  gridfinitySwapLabels,
} from "@/lib/gridfinityGeometry";
import { gridfinityLabelTextLeftOut, gridfinitySwapLabelLetterBox } from "@/lib/gridfinityLabelText";
import { gridfinityLabelLayout, gridfinityLabelSlot, gridfinityLabelWithText, gridfinityLabelsToFollow, gridfinityLabelsTooLow, gridfinitySceneWithLabelsFollowed, gridfinitySwapLabelShapes } from "@/lib/gridfinitySwapLabelShapes";
import { groupLinksOf } from "@/lib/groupMarks";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Swappable labels (Discussion #2509): a slot in each label shelf's top for a label printed apart, pushed in from the
 * shelf's front edge under a lip at each end. The numbers are worked out by hand for a bin of 2 x 3 x 6 units with the
 * 0.95 mm wall and the lip: 81.6 x 123.6 mm inside, the shelves' top at 42 - 0.85 = 41.15 mm, the inner corners rounded
 * 3.75 - 0.95 = 2.8 mm, and the lip's support 0.8 mm in front of the wall at the shelves' top.
 */

beforeAll(async () => {
  await loadTextFonts();
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const bin = (fields: Record<string, unknown> = {}) => ({ width: 83.5, depth: 125.5, height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true, gridfinityLabelBack: true, ...fields });
const swap = (fields: Record<string, unknown> = {}) => bin({ gridfinityLabelSwap: true, ...fields });

function binShape(fields: Record<string, unknown> = {}) {
  return canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 125.5, rotation: 0, color: "#4f7fa8", ...swap(fields) } as WorkplaneShape);
}

/** Stand-ins for the plates built from each slot's section (the worker's sketch body): its length by 1 mm, pushed its width. */
function builtPlates(bin: WorkplaneShape) {
  return gridfinitySwapLabels(bin).map(({ length, width }) => canonicalizeShape({ id: "built", name: "built", kind: "box", x: 0, z: 0, elevation: 0, size: length, width: length, depth: GRIDFINITY_SWAP_LABEL_THICKNESS, height: width, rotation: 0, color: "#000000" }));
}

function ids() {
  let n = 0;
  return () => `l${(n += 1)}`;
}

describe("Gridfinity swappable labels: the slots", () => {
  it("cuts a slot into the back shelf between rails clear of the corners' rounding, 0.4 mm in front of the lip's support", () => {
    const pieces = gridfinityLabelPieces(swap())!;
    expect(pieces.land).toBe(2.6);
    // The room runs to 40.8 - 2.8 = 38 mm either side; the rails take 1.2 mm of it, and the slot starts 0.4 + 0.8 mm out.
    // Its label 0.4 mm shorter at each end, 73.6 - 0.8; 14 mm of shelf less the 1.2 behind the slot and 1 in front.
    expect(pieces.shelves[0].slot).toEqual({ from: -36.8, to: 36.8, back: expect.closeTo(1.2, 9), label: { length: expect.closeTo(72.8, 9), width: expect.closeTo(11.8, 9) } });
    const [under, open] = gridfinityLabelSlotCuts(pieces, pieces.shelves[0]);
    // Under the lips, 0.6 mm thick at their inner edges, from 1.8 mm under the top, pushed from the slot's back 1.2 mm out
    // to past the shelf's 14 mm.
    // The roof slopes down at 45 degrees under each lip, from its inner edge 1 mm in to 1.2 - 1 = 0.2 mm over the floor at
    // the slot's end; between the lips open at the top.
    const section = [[-36.8, 39.35], [36.8, 39.35], [36.8, 39.55], [35.8, 40.55], [-35.8, 40.55], [-36.8, 39.55]];
    section.forEach(([x, y], k) => {
      expect(under.start[k][0]).toBeCloseTo(x, 9);
      expect(under.start[k][1]).toBeCloseTo(y, 9);
      expect(under.start[k][2]).toBeCloseTo(-60.6, 9);
      expect(under.end[k][2]).toBeCloseTo(-46.8, 9);
    });
    expect(open.start.map(([x]) => x)).toEqual([-35.8, 35.8, 35.8, -35.8].map((x) => expect.closeTo(x, 9)));
    expect(open.start[2][1]).toBeGreaterThan(41.15);
  });

  it("bevels a label's ends at its top to follow the roof under the lips, 0.2 mm clear of it square to the slope", () => {
    // The 72.8 mm label: 1 mm thick, its top ends bevelled 0.2 * sqrt 2 + 1 - 0.2 - 0.4 = 0.6828 mm; drawn with its top
    // towards -z.
    const bevel = 0.2 * Math.SQRT2 + 0.4;
    expect(gridfinitySwapLabelProfile(72.8).points.map(({ x, z }) => [x, z])).toEqual(
      [[-36.4, 0], [36.4, 0], [36.4, bevel - 1], [36.4 - bevel, -1], [-36.4 + bevel, -1], [-36.4, bevel - 1]].map(([x, z]) => [expect.closeTo(x, 9), expect.closeTo(z, 9)]),
    );
    // In the slot, 0.4 mm from its end: carried on to the slot's end, the bevel is 1 - 0.6828 - 0.4 over the floor there,
    // the roof 0.2, 0.2828 apart upright, which is 0.2 mm square to the slope.
    const pieces = gridfinityLabelPieces(swap())!;
    const [under] = gridfinityLabelSlotCuts(pieces, pieces.shelves[0]);
    const [floor, roofAtEnd] = [under.start[0][1], under.start[5][1]];
    const bevelAtEnd = floor + 1 - bevel - 0.4;
    expect((roofAtEnd - bevelAtEnd) / Math.SQRT2).toBeCloseTo(0.2, 9);
  });

  it("leaves a bin without the switch exactly as before", () => {
    const pieces = gridfinityLabelPieces(bin())!;
    expect(pieces.land).toBe(1.2);
    expect(pieces.shelves[0].slot).toBeUndefined();
    expect(gridfinityLabelSlotCuts(pieces, pieces.shelves[0])).toEqual([]);
    expect(gridfinitySwapLabels(bin())).toEqual([]);
  });

  it("deepens the front strip to 2.6 mm, so the widest shelf is 1.4 mm / tan 36 narrower", () => {
    expect(gridfinityLabelMaxWidth(bin(), "back") - gridfinityLabelMaxWidth(swap(), "back")).toBeCloseTo(1.4 / Math.tan((36 * Math.PI) / 180), 9);
  });

  it("keeps a slot clear of the corner piece where two shelves meet, so the label can be pushed in past it", () => {
    const pieces = gridfinityLabelPieces(swap({ gridfinityLabelLeft: true, gridfinityLabelRight: true }))!;
    const [back, left] = pieces.shelves;
    // The back shelf stops its room at the side shelves' fronts, 40.8 - 14 = 26.8 mm out; the rails take 1.2 of it.
    expect(back.slot).toMatchObject({ from: expect.closeTo(-24.3, 9), to: expect.closeTo(24.3, 9) });
    // The left shelf meets the back one 61.8 - 14 = 47.8 mm along it, where a 2 mm corner piece stands, 0.5 mm kept from it.
    expect(left.slot).toMatchObject({ from: expect.closeTo(-57.8, 9), to: expect.closeTo(45.3, 9) });
  });

  it("cuts no slot in a shelf too short or narrow for a label of 10 x 4 mm, which keeps its letters", () => {
    const slot = (fields: Record<string, unknown>) => gridfinityLabelPieces(swap(fields))!.shelves[0].slot;
    const short = swap({ gridfinityLabelBackLength: 12, gridfinityLabelBackText: "M3" });
    expect(gridfinityLabelPieces(short)!.shelves[0].slot).toBeUndefined();
    expect(gridfinityLabelTextPlaces(short)).toHaveLength(1);
    // Square corners: a 14 mm shelf's room is 13.2 mm, its slot 10.8 and its label 10, just long enough.
    expect(slot({ gridfinityLabelCornerSize: 0, gridfinityLabelBackLength: 14 })?.label.length).toBeCloseTo(10, 9);
    expect(slot({ gridfinityLabelCornerSize: 0, gridfinityLabelBackLength: 13.9 })).toBeUndefined();
    // A 6.2 mm shelf's label is 6.2 - 1.2 - 1 = 4 mm wide, just wide enough.
    expect(slot({ gridfinityLabelBackWidth: 6.2 })?.label.width).toBeCloseTo(4, 9);
    expect(slot({ gridfinityLabelBackWidth: 6.1 })).toBeUndefined();
  });

  it("cuts no slot where the label could not be pushed in past the shelf or the wall facing it", () => {
    // 1 unit deep: 39.6 mm inside, two 14 mm shelves leave 11.6 mm for a label 11.8 wide; the wall alone, less 1.2, leaves 24.4.
    const shallow = swap({ depth: 41.5, gridfinityLabelFront: true });
    expect(gridfinityLabelPieces(shallow)!.shelves.map((shelf) => shelf.slot)).toEqual([undefined, undefined]);
    expect(gridfinityLabelPieces(swap({ depth: 41.5 }))!.shelves[0].slot).toBeDefined();
    // Four compartments 1 unit across: each about 29 mm deep, too little in front of a 14 mm shelf for its label.
    const narrow = swap({ gridfinityLabelBack: false, width: 41.5, depth: 83.5, gridfinityCompartmentsZ: 4, gridfinityCompartmentLabels: [{ column: 0, row: 1, side: "back" }] });
    expect(gridfinityCompartmentPieces(narrow)!.cells.filter((cell) => cell.labels)).toHaveLength(1);
    expect(gridfinitySwapLabels(narrow)).toEqual([]);
  });

  it("stops a slot short of a shelf at its end that starts in front of it closer than the label is wide", () => {
    const from = (offset: number) => gridfinityLabelPieces(swap({ gridfinityLabelLeft: true, gridfinityLabelLeftLength: 30, gridfinityLabelLeftOffset: offset }))!.shelves[0].slot?.from;
    // 30 mm towards the back, the left shelf ends 16.8 mm in front of the back wall, within 14 + 11.8: the slot stops 1.2 mm
    // short of its 14 mm, 40.8 - 15.2 from the middle. At 20 it ends 26.8 mm out, past the label's way, and the slot runs on.
    expect(from(-30)).toBeCloseTo(-25.6, 9);
    expect(from(-20)).toBeCloseTo(-36.8, 9);
  });

  it("starts a slot 0.4 mm from a divider, where no lip's support leans in", () => {
    const divided = swap({ gridfinityLabelBack: false, gridfinityCompartmentsZ: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }, { column: 0, row: 1, side: "back" }] });
    const backs = gridfinityCompartmentPieces(divided)!.cells.map((cell) => cell.labels?.shelves[0].slot?.back);
    expect(backs).toEqual([expect.closeTo(1.2, 9), expect.closeTo(0.4, 9)]);
  });

  it("takes the 2.6 mm strip's top as a crease the dividers' height snaps to", () => {
    const plain = gridfinityPlan(swap({ gridfinityCompartmentsX: 2 }));
    const near = plain.dividerTop - 2.6 - plain.floor + 0.005;
    expect(gridfinityPlan(swap({ gridfinityCompartmentsX: 2, gridfinityDividerHeight: near })).dividerHeightTop).toBe(plain.dividerTop - 2.6);
    expect(gridfinityPlan(bin({ gridfinityCompartmentsX: 2, gridfinityDividerHeight: near })).dividerHeightTop).toBeCloseTo(plain.dividerTop - 2.595, 9);
  });

  it("gives a corner piece in front of a shelf an underside rising at 45 degrees from the shelf's front and the wall", () => {
    // The back shelf runs into both side walls: a 2 mm rounded corner stands in front of it against each.
    const [left] = gridfinityLabelPieces(swap())!.corners;
    expect(left.under).toEqual([
      { wall: "back", width: 14, from: -41.8, to: 41.8 },
      { wall: "back", width: 14, from: -41.8, to: 41.8, slope: true },
      { wall: "left", width: 0, from: -62.8, to: 62.8, slope: true },
    ]);
    // The band in front of the shelf: flat at 41.15 - 2.6 under the shelf, then up to the top 2.6 mm in front of its 14 mm.
    const { start } = gridfinityLabelProfileEnds(gridfinityLabelPieces(swap())!, left.under[1]);
    expect(start.map(([, y, z]) => [y, z])).toEqual([[41.15, -62.8], [41.15, -45.2], [38.55, -47.8], [38.55, -62.8]].map(([y, z]) => [expect.closeTo(y, 9), expect.closeTo(z, 9)]));
    // A rounding's furthest point from both is 0.29 of its size from them, a chamfer's half its size: past 2.6 mm the
    // slope would not reach all of its top, and the piece keeps the flat band. Without the switch it always does.
    const band = (fields: Record<string, unknown>) => gridfinityLabelPieces(fields)!.corners[0].under[1];
    expect(band(swap({ gridfinityLabelCornerSize: 8.8 }))).toMatchObject({ slope: true });
    expect(band(swap({ gridfinityLabelCornerSize: 9 }))).toEqual({ wall: "back", width: 23, from: -41.8, to: 41.8, strip: true });
    expect(band(swap({ gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 5.2 }))).toMatchObject({ slope: true });
    expect(band(swap({ gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 5.3 }))).toMatchObject({ strip: true });
    expect(band(bin())).toEqual({ wall: "back", width: 16, from: -41.8, to: 41.8, strip: true });
  });

  it("keeps the 1.2 mm front strip and cuts no slot where a 2.6 mm one would reach the floor", () => {
    const low = { width: 80, depth: 40, height: 6.5, gridfinityType: "tray" as const, gridfinityLabelBack: true, gridfinityLabelSwap: true };
    const pieces = gridfinityLabelPieces(low)!;
    expect(pieces.land).toBe(1.2);
    expect(pieces.shelves[0].slot).toBeUndefined();
  });

  it("lowers a tray's shelves for letters left on a shelf, not for a text moved onto a label", () => {
    const tray = (fields: Record<string, unknown>) => ({ width: 80, depth: 40, height: 20, gridfinityType: "tray" as const, gridfinityLabelBack: true, gridfinityLabelSwap: true, gridfinityLabelBackText: "M3", ...fields });
    expect(gridfinityLabelPieces(tray({}))!.top).toBe(20);
    expect(gridfinityLabelPieces(tray({ gridfinityLabelBackLength: 12 }))!.top).toBeCloseTo(19.6, 9);
    const divided = tray({ gridfinityLabelBack: false, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", text: "M3" }] });
    expect(gridfinityCompartmentPieces(divided)!.cells[0].labels!.top).toBe(20);
  });

  it("keeps a compartment shelf with a slot and a text 0.05 mm clear of lowered dividers at the tray's top it is built at", () => {
    const rise = Math.tan((36 * Math.PI) / 180);
    // Dividers whose top the shelf's underside would meet at the wall or where the corner rounds, had it been narrowed 0.4 mm lower.
    for (const height of [8.0627, 6.0284]) {
      const tray = { width: 83.5, depth: 83.5, height: 20, gridfinityType: "tray" as const, gridfinityLabelSwap: true, gridfinityCompartmentsX: 2, gridfinityDividerHeight: height, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" as const, text: "M3" }] };
      const plan = gridfinityPlan(tray);
      const pieces = gridfinityCompartmentPieces(tray)!.cells[0].labels!;
      expect(pieces.shelves[0].slot, `${height}`).toBeDefined();
      for (const from of [plan.innerRadius, 0]) {
        expect(Math.abs(pieces.top - pieces.land - (pieces.shelves[0].profile.width - from) * rise - plan.dividerHeightTop), `${height} ${from}`).toBeGreaterThanOrEqual(0.05 - 1e-9);
      }
    }
  });

  it("takes the 2.6 mm strip into a compartment label's widest and its clearance over lowered dividers", () => {
    const divided = (fields: Record<string, unknown>) => swap({ gridfinityLabelBack: false, depth: 41.5, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }], ...fields });
    const rise = Math.tan((36 * Math.PI) / 180);
    // 3 units tall, where the floor limits the label: 1.4 mm / tan 36 narrower at most.
    const low = divided({ height: 21 + GRIDFINITY_LIP_HEIGHT });
    const cell = gridfinityCompartmentLabelCell(low, 0, 0, "back")!;
    expect(gridfinityCompartmentLabelMaxWidth({ ...low, gridfinityLabelSwap: false }, cell, "back") - gridfinityCompartmentLabelMaxWidth(low, cell, "back")).toBeCloseTo(1.4 / rise, 9);
    // Dividers lowered to 0.02 mm over where a 14 mm shelf's underside meets the wall with the 2.6 mm strip: it is narrowed
    // by (0.05 + 0.02) / tan 36 to pass 0.05 mm over them; with the 1.2 mm strip it is 1.38 mm clear and stays 14 mm.
    const plan = gridfinityPlan(divided({}));
    const height = plan.dividerTop - 2.6 - 14 * rise + 0.02 - plan.floor;
    const width = (fields: Record<string, unknown>) => gridfinityCompartmentPieces(divided({ gridfinityDividerHeight: height, ...fields }))!.cells[0].labels!.shelves[0].profile.width;
    expect(width({})).toBeCloseTo(14 - 0.07 / rise, 9);
    expect(width({ gridfinityLabelSwap: false })).toBe(14);
  });

  it("puts a slot in a compartment's label too", () => {
    const divided = swap({ gridfinityLabelBack: false, height: 21 + GRIDFINITY_LIP_HEIGHT, depth: 41.5, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", text: "Screws" }] });
    expect(gridfinitySwapLabels(divided)).toEqual([expect.objectContaining({ text: "Screws" })]);
    expect(gridfinityLabelTextPlaces(divided)).toEqual([]);
  });
});

describe("Gridfinity swappable labels: the letters and the labels", () => {
  it("moves a slotted shelf's text from the shelf onto its label", () => {
    const lettered = swap({ gridfinityLabelBackText: "Screws" });
    expect(gridfinityLabelTextPlaces(lettered)).toEqual([]);
    expect(gridfinityHasLabelText(lettered)).toBe(false);
    // The letters 0.4 mm in from the label's sides, and from its ends 0.6 mm under the lips and 0.4 more: 72.8 - 2, 11.8 - 0.8.
    expect(gridfinitySwapLabels(lettered)).toEqual([{ shelf: "back", text: "Screws", length: expect.closeTo(72.8, 9), width: expect.closeTo(11.8, 9), room: { length: expect.closeTo(70.8, 9), height: expect.closeTo(11, 9) } }]);
  });

  it("fits the label's letters into its room as on a shelf, at most the bin's letter size", () => {
    const [label] = gridfinitySwapLabels(swap({ gridfinityLabelBackText: "Screws" }));
    const free = gridfinitySwapLabelLetterBox(swap(), label)!;
    expect(free.depth).toBeCloseTo(11, 6);
    expect(free.width).toBeLessThanOrEqual(70.8 + 1e-9);
    const capped = gridfinitySwapLabelLetterBox(swap({ gridfinityLabelTextSize: 4 }), label)!;
    expect(capped.depth).toBeLessThan(free.depth);
    expect(gridfinitySwapLabelLetterBox(swap(), { ...label, text: "" })).toBeNull();
  });

  it("notes a text left out for its capitals under 3 mm against the label's room, not the shelf's", () => {
    const long = swap({ gridfinityLabelBackLength: 30, gridfinityLabelBackText: "W".repeat(24) });
    expect(gridfinitySwapLabels(long)).toHaveLength(1);
    expect(gridfinityLabelTextLeftOut(long, "back")).toBe(true);
    expect(gridfinityLabelTextLeftOut(swap({ gridfinityLabelBackText: "Screws" }), "back")).toBe(false);
  });

  it("lays the labels out one under the other in front of the bin, 4 mm apart", () => {
    expect(gridfinitySwapLabelPlaces({ minX: -41.75, maxZ: 62.75 }, [{ length: 72.8, width: 11.8 }, { length: 50, width: 10 }])).toEqual([
      { x: expect.closeTo(-5.35, 9), z: expect.closeTo(72.65, 9) },
      { x: expect.closeTo(-16.75, 9), z: expect.closeTo(87.55, 9) },
    ]);
  });

  it("makes each label a 1 mm plate in the bin's colour, with its letters on it in their own colour as a bundle, marked as the bin's and its slot's", () => {
    const shape = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "Screws", gridfinityLabelColor: "#ffffff" });
    const [lettered, plain] = gridfinitySwapLabelShapes(shape, { minX: -41.75, maxZ: 62.75, minY: 0 }, builtPlates(shape), "Swappable label", ids());
    expect(lettered).toMatchObject({ name: "Swappable label", groupOperation: "bundle", gridfinityLabelOf: "g", gridfinityLabelShelf: "back" });
    const [plate, text] = lettered.groupedShapes!;
    expect(plate).toMatchObject({ color: "#4f7fa8", rotationX: 90 });
    expect(text).toMatchObject({ kind: "text", text: "Screws", color: "#ffffff", textKerning: true, elevation: GRIDFINITY_SWAP_LABEL_THICKNESS });
    // The built plate is its 72.8 mm section pushed 11.8 mm, laid flat about its middle with its underside on the level.
    expect(plain).toMatchObject({ name: "Swappable label", gridfinityLabelOf: "g", gridfinityLabelShelf: "front", rotationX: 90, width: expect.closeTo(72.8, 9), height: expect.closeTo(11.8, 9), elevation: expect.closeTo(0.5 - 5.9, 9) });
    expect(boundsForShapes([plain])).toMatchObject({ minY: expect.closeTo(0, 4), maxY: expect.closeTo(1, 4), minX: expect.closeTo(-41.75, 4), maxX: expect.closeTo(31.05, 4) });
  });

  it("gives the letters a colour that stands out against the plate when the bin has none of its own for them", () => {
    const letters = (fields: Record<string, unknown>) => {
      const shape = binShape({ gridfinityLabelBackText: "Screws", ...fields });
      return gridfinitySwapLabelShapes(shape, { minX: 0, maxZ: 0, minY: 0 }, builtPlates(shape), "Swappable label", ids())[0].groupedShapes![1].color;
    };
    expect(letters({})).toBe("#ffffff");
    expect(letters({ color: "#f0f0f0" })).toBe("#111111");
    // The bin's own colour picked for them is kept: a label in one colour.
    expect(letters({ gridfinityLabelColor: "#4f7fa8" })).toBe("#4f7fa8");
    expect(letters({ gridfinityLabelColor: "#e03030" })).toBe("#e03030");
    // Where a shelf keeps its letters, the bin's own colour counts as none, for the labels too.
    expect(letters({ gridfinityLabelColor: "#4f7fa8", gridfinityLabelFront: true, gridfinityLabelFrontLength: 12, gridfinityLabelFrontText: "M3" })).toBe("#ffffff");
  });

  it("keeps a label its bin's through Done in an opened bundle", () => {
    const label = { ...binShape(), id: "l", gridfinityLabelOf: "g" };
    expect(groupLinksOf(label, 2)).toMatchObject({ gridfinityLabelOf: "g" });
  });

  it("gives copied labels the copied bin, and a label copied on its own its own bin and slot", () => {
    const label = { ...binShape(), id: "l", gridfinityLabelOf: "g", gridfinityLabelShelf: "back" as const };
    const [copy, copied] = cloneWorkplaneShapesWithFreshIds([binShape(), label], "copy");
    expect(copied.gridfinityLabelOf).toBe(copy.id);
    // A dozen copies of one label, each with a text of its own (Discussion #2509).
    expect(cloneWorkplaneShapesWithFreshIds([label], "copy")[0]).toMatchObject({ gridfinityLabelOf: "g", gridfinityLabelShelf: "back" });
    expect(cloneWorkplaneShapesWithFreshIds([label], "paste")[0]).toMatchObject({ gridfinityLabelOf: "g", gridfinityLabelShelf: "back" });
    // A tool's copy (an offset, a cut) is no label of the bin, nor is a copy of one laid out before slots had names.
    const own = { ...label, gridfinityLabelOwnText: "Washers" };
    expect(cloneWorkplaneShapesWithFreshIds([own], "offset")[0]).not.toHaveProperty("gridfinityLabelOf");
    expect(cloneWorkplaneShapesWithFreshIds([own], "cutout")[0]).not.toHaveProperty("gridfinityLabelOwnText");
    expect(cloneWorkplaneShapesWithFreshIds([{ ...label, gridfinityLabelShelf: undefined }], "copy")[0].gridfinityLabelOf).toBeUndefined();
  });

  it("asks for no letter filament for a bin whose letters all moved to labels", () => {
    const fields = { gridfinityLabelBackText: "Screws", gridfinityLabelColor: "#ffffff" };
    expect(exportColorOrder([binShape(fields)])).toEqual(["#4F7FA8"]);
    expect(exportColorOrder([binShape({ ...fields, gridfinityLabelSwap: false })])).toEqual(["#4F7FA8", "#FFFFFF"]);
    // Nor does it count as a use of that colour when two similar colours are merged.
    expect(colorUses([binShape(fields)]).get("#FFFFFF")).toBeUndefined();
    expect(colorUses([binShape({ ...fields, gridfinityLabelSwap: false })]).get("#FFFFFF")).toBe(1);
  });

  it("replaces the labels laid out for the bin before, and only those", () => {
    const old = { ...binShape(), id: "old", gridfinityLabelOf: "g" };
    const other = { ...binShape(), id: "other", gridfinityLabelOf: "h" };
    const fresh = { ...binShape(), id: "new", gridfinityLabelOf: "g" };
    expect(gridfinitySceneWithLabels([binShape(), old, other], "g", [fresh]).map((shape) => shape.id)).toEqual(["g", "other", "new"]);
  });

  it("keeps the labels with a text of their own when the labels are laid out again", () => {
    const old = { ...binShape(), id: "old", gridfinityLabelOf: "g" };
    const own = { ...old, id: "own", gridfinityLabelOwnText: "Washers" };
    const fresh = { ...old, id: "new" };
    expect(gridfinitySceneWithLabels([binShape(), old, own], "g", [fresh]).map((shape) => shape.id)).toEqual(["g", "own", "new"]);
  });
});

describe("Gridfinity swappable labels: following their shelf", () => {
  const laidOut = (bin: WorkplaneShape) => gridfinitySwapLabelShapes(bin, { minX: -41.75, maxZ: 62.75, minY: 0 }, builtPlates(bin), "Swappable label", ids());
  const byId = (shapes: WorkplaneShape[]) => new Map(shapes.map((shape) => [shape.id, shape]));
  const follow = (shapes: WorkplaneShape[], was: WorkplaneShape, bin: WorkplaneShape) => gridfinitySceneWithLabelsFollowed(shapes, was, bin, builtPlates(bin), "Swappable label", ids());

  it("finds a bin whose slots, letters or colours changed while its labels stayed as they were", () => {
    const bin = binShape();
    const labels = laidOut(bin);
    const before = byId([bin, ...labels]);
    const narrow = binShape({ gridfinityLabelBackWidth: 10 });
    expect(gridfinityLabelsToFollow(before, [narrow, ...labels])).toEqual([{ was: bin, bin: narrow }]);
    expect(gridfinityLabelsToFollow(before, [binShape({ gridfinityLabelBackText: "M3" }), ...labels])).toHaveLength(1);
    expect(gridfinityLabelsToFollow(before, [binShape({ gridfinityLabelFont: "Serif" }), ...labels])).toHaveLength(1);
    expect(gridfinityLabelsToFollow(before, [{ ...bin, color: "#f0f0f0" }, ...labels])).toHaveLength(1);
    expect(gridfinityLabelsToFollow(before, [{ ...bin, gridfinityLabelColor: "#e03030" }, ...labels])).toHaveLength(1);
    // Moved and turned, the same, changed where its slots, letters and colours stay as they were, without labels, or with
    // its labels laid out anew in the same step: nothing to follow.
    expect(gridfinityLabelsToFollow(before, [{ ...bin, x: 50, rotation: 90 }, ...labels])).toEqual([]);
    expect(gridfinityLabelsToFollow(before, [bin, ...labels])).toEqual([]);
    expect(gridfinityLabelsToFollow(before, [binShape({ gridfinityMagnets: true }), ...labels])).toEqual([]);
    expect(gridfinityLabelsToFollow(byId([bin]), [narrow])).toEqual([]);
    expect(gridfinityLabelsToFollow(before, [narrow, ...laidOut(narrow)])).toEqual([]);
  });

  it("makes a label again for its slot where it lies, turned as it is, with its id, name and marks", () => {
    const [label] = laidOut(binShape());
    const moved = { ...label, name: "Mine", hidden: true, rotation: 30, x: label.x + 100, z: label.z + 20, elevation: (label.elevation ?? 0) + 5 };
    const narrow = binShape({ gridfinityLabelBackWidth: 10 });
    const { shapes: scene, locked } = follow([narrow, moved], binShape(), narrow);
    expect(locked).toBe(false);
    expect(scene.map((shape) => shape.id)).toEqual(["g", label.id]);
    const [, followed] = scene;
    // 10 mm of shelf less the 1.2 behind the slot and 1 in front.
    expect(followed).toMatchObject({ name: "Mine", hidden: true, rotation: 30, gridfinityLabelShelf: "back", height: expect.closeTo(7.8, 9) });
    const [was, now] = [boundsForShapes([moved]), boundsForShapes([followed])];
    expect((now.minX + now.maxX) / 2).toBeCloseTo((was.minX + was.maxX) / 2, 5);
    expect((now.minZ + now.maxZ) / 2).toBeCloseTo((was.minZ + was.maxZ) / 2, 5);
    expect(now.minY).toBeCloseTo(was.minY, 5);
  });

  it("makes a lettered label again with its new text where it lies", () => {
    const was = binShape({ gridfinityLabelBackText: "M3" });
    const [label] = laidOut(was);
    const moved = { ...label, x: label.x + 100, elevation: 3 };
    const now = binShape({ gridfinityLabelBackText: "M4" });
    const [, followed] = follow([now, moved], was, now).shapes;
    expect(followed).toMatchObject({ id: label.id, groupOperation: "bundle", x: moved.x, z: moved.z, elevation: 3 });
    expect(followed.groupedShapes![1]).toMatchObject({ kind: "text", text: "M4" });
  });

  it("leaves a label whose slot did not change, and one whose slot is gone, as they are", () => {
    const both = binShape({ gridfinityLabelFront: true });
    const [back, front] = laidOut(both).map((label, k) => ({ ...label, x: label.x + 100, z: label.z + 30 * k }));
    // Only the front shelf narrows: the back label is not made again.
    const frontNarrow = binShape({ gridfinityLabelFront: true, gridfinityLabelFrontWidth: 10 });
    const narrowed = follow([frontNarrow, back, front], both, frontNarrow).shapes;
    expect(narrowed[1]).toBe(back);
    expect(narrowed[2]).toMatchObject({ id: front.id, gridfinityLabelShelf: "front", height: expect.closeTo(7.8, 9) });
    // The back shelf goes: its label stays.
    const frontOnly = binShape({ gridfinityLabelBack: false, gridfinityLabelFront: true, gridfinityLabelFrontWidth: 10 });
    const scene = follow([frontOnly, back, front], both, frontOnly).shapes;
    expect(scene.map((shape) => shape.id)).toEqual(["g", back.id, front.id]);
    expect(scene[1]).toBe(back);
  });

  it("leaves a locked label on a slot that changed as it is, says so, and follows the rest", () => {
    const both = binShape({ gridfinityLabelFront: true });
    const [back, front] = laidOut(both);
    const locked = { ...back, locked: true };
    const narrow = binShape({ gridfinityLabelFront: true, gridfinityLabelBackWidth: 10, gridfinityLabelFrontWidth: 10 });
    const followed = follow([narrow, locked, front], both, narrow);
    expect(followed.locked).toBe(true);
    expect(followed.shapes[1]).toBe(locked);
    expect(followed.shapes[2].height).toBeCloseTo(7.8, 9);
    // A locked label on a slot that stays as it was is not in the way.
    const frontNarrow = binShape({ gridfinityLabelFront: true, gridfinityLabelFrontWidth: 10 });
    expect(follow([frontNarrow, locked, front], both, frontNarrow).locked).toBe(false);
  });

  it("leaves a label with parts added to it as it is, and returns the scene given when nothing is made again", () => {
    const was = binShape({ gridfinityLabelBackText: "M3" });
    const [label] = laidOut(was);
    const magnet = canonicalizeShape({ id: "m", name: "magnet", kind: "cylinder", x: 0, z: 0, elevation: 0, size: 6, rotation: 0, color: "#888888" });
    const grown = { ...label, groupedShapes: [...label.groupedShapes!, magnet] };
    const narrow = binShape({ gridfinityLabelBackText: "M3", gridfinityLabelBackWidth: 10 });
    const scene = [narrow, grown];
    expect(follow(scene, was, narrow).shapes).toBe(scene);
  });

  it("lays out no label for a slot without one, keeps labels when the slots go, and takes older labels in the order they were laid out", () => {
    const [back] = laidOut(binShape());
    const both = binShape({ gridfinityLabelFront: true, gridfinityLabelBackWidth: 12 });
    expect(follow([both, back], binShape(), both).shapes.map((shape) => shape.id)).toEqual(["g", back.id]);
    const off = binShape({ gridfinityLabelSwap: false });
    expect(gridfinitySceneWithLabelsFollowed([off, back], binShape(), off, [], "Swappable label", ids()).shapes).toEqual([off, back]);
    // A label laid out before its slot was recorded stands for the first slot.
    const older = { ...back, gridfinityLabelShelf: undefined, x: 200 };
    const narrow = binShape({ gridfinityLabelBackWidth: 12 });
    const [, followed] = follow([narrow, older], binShape(), narrow).shapes;
    expect(followed).toMatchObject({ id: back.id, gridfinityLabelShelf: "back", x: 200 });
  });

  it("takes older labels in the order of the slots they were laid out for, also when one of those goes, and gives a locked one its slot too", () => {
    const both = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A", gridfinityLabelFrontText: "B" });
    const [back, front] = laidOut(both).map((label) => ({ ...label, gridfinityLabelShelf: undefined }));
    // The back shelf goes: the front label, second in the order laid out, is the front slot's, and the back one stays.
    const frontOnly = binShape({ gridfinityLabelBack: false, gridfinityLabelFront: true, gridfinityLabelFrontText: "B2" });
    const scene = follow([frontOnly, back, front], both, frontOnly).shapes;
    expect(scene[1]).toBe(back);
    expect(scene[2]).toMatchObject({ id: front.id, gridfinityLabelShelf: "front" });
    expect(scene[2].groupedShapes![1]).toMatchObject({ text: "B2" });
    // A locked older label is left as it is but learns its slot, so it follows once it is unlocked.
    const backChanged = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A2", gridfinityLabelFrontText: "B" });
    const first = follow([backChanged, back, { ...front, locked: true }], both, backChanged).shapes;
    expect(first[2]).toMatchObject({ locked: true, gridfinityLabelShelf: "front" });
    // So does one on a slot that changed.
    const frontChanged = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A", gridfinityLabelFrontText: "B2" });
    const lockedOnChanged = follow([frontChanged, back, { ...front, locked: true }], both, frontChanged);
    expect(lockedOnChanged.locked).toBe(true);
    expect(lockedOnChanged.shapes[1]).toMatchObject({ gridfinityLabelShelf: "back" });
    expect(lockedOnChanged.shapes[2]).toMatchObject({ locked: true, gridfinityLabelShelf: "front" });
  });

  it("does not guess the slot of an older label when one of the labels was deleted", () => {
    const both = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A", gridfinityLabelFrontText: "B" });
    const [, front] = laidOut(both).map((label) => ({ ...label, gridfinityLabelShelf: undefined }));
    // Two slots, one label left: it could be either, so the back slot's change leaves it alone.
    const backChanged = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A2", gridfinityLabelFrontText: "B" });
    expect(follow([backChanged, front], both, backChanged).shapes[1]).toBe(front);
  });

  it("leaves an older label alone when its bin gains a slot", () => {
    const back = binShape({ gridfinityLabelBackText: "A" });
    const [older] = laidOut(back).map((label) => ({ ...label, gridfinityLabelShelf: undefined }));
    const both = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A", gridfinityLabelFrontText: "B" });
    // Its slot gets its name and nothing else changes; the new slot has no label to follow.
    const [, kept] = follow([both, older], back, both).shapes;
    expect(kept).toMatchObject({ id: older.id, gridfinityLabelShelf: "back" });
    expect(kept.groupedShapes).toBe(older.groupedShapes);
  });

  it("gives older labels their slots on the first follow, so those left as they were still follow later", () => {
    const both = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A", gridfinityLabelFrontText: "B" });
    const [back, front] = laidOut(both).map((label) => ({ ...label, gridfinityLabelShelf: undefined }));
    const backChanged = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A2", gridfinityLabelFrontText: "B" });
    const first = follow([backChanged, back, front], both, backChanged).shapes;
    expect(first[2]).toMatchObject({ id: front.id, gridfinityLabelShelf: "front" });
    expect(first[2].groupedShapes).toBe(front.groupedShapes);
    const frontChanged = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A2", gridfinityLabelFrontText: "B2" });
    const second = follow(first, backChanged, frontChanged).shapes;
    expect(second[2].groupedShapes![1]).toMatchObject({ text: "B2" });
  });

  it("counts the labels made again without their text, as their capitals would be under 3 mm", () => {
    const was = binShape({ gridfinityLabelFront: true, gridfinityLabelBackLength: 30, gridfinityLabelBackText: "M3" });
    const labels = laidOut(was);
    expect(follow([was, ...labels], was, was).blank).toBe(0);
    const long = binShape({ gridfinityLabelFront: true, gridfinityLabelBackLength: 30, gridfinityLabelBackText: "W".repeat(24) });
    expect(follow([long, ...labels], was, long).blank).toBe(1);
    // Only labels made again count: a colour change makes both again, of which only the back one has a text; a change to
    // the front shelf's text leaves the blank back label as it is.
    expect(follow([{ ...long, color: "#f0f0f0" }, ...labels], long, { ...long, color: "#f0f0f0" }).blank).toBe(1);
    const frontChanged = binShape({ gridfinityLabelFront: true, gridfinityLabelBackLength: 30, gridfinityLabelBackText: "W".repeat(24), gridfinityLabelFrontText: "AB" });
    expect(follow([frontChanged, ...laidOut(long)], long, frontChanged).blank).toBe(0);
    const fits = binShape({ gridfinityLabelFront: true, gridfinityLabelBackLength: 30, gridfinityLabelBackText: "M4" });
    expect(follow([fits, ...labels], was, fits).blank).toBe(0);
  });

  it("tells slots that went with a bin made lower than 3 units, or a tray made a bin that low, from others", () => {
    const units = (count: number, fields: Record<string, unknown> = {}) => binShape({ height: 7 * count + GRIDFINITY_LIP_HEIGHT, ...fields });
    expect(gridfinityLabelsTooLow(units(3), units(2))).toBe(true);
    expect(gridfinityLabelsTooLow(units(2, { gridfinityType: "tray" }), units(2))).toBe(true);
    // Without slots before, or still 3 units: nothing went for the height.
    expect(gridfinityLabelsTooLow(units(2), units(1))).toBe(false);
    expect(gridfinityLabelsTooLow(units(3, { gridfinityLabelSwap: false }), units(2))).toBe(false);
    expect(gridfinityLabelsTooLow(units(6), units(3))).toBe(false);
    expect(gridfinityLabelsTooLow(units(3), units(2, { gridfinityType: "tray" }))).toBe(false);
  });

  it("makes every label again when the letters' colour, their font or the bin's colour changes", () => {
    const both = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "A", gridfinityLabelFrontText: "B" });
    const labels = laidOut(both);
    const lettersOf = (shapes: WorkplaneShape[]) => shapes.slice(1).map((label) => label.groupedShapes![1]);
    for (const [changed, letters] of [
      [{ ...both, gridfinityLabelColor: "#e03030" }, { color: "#e03030" }],
      [{ ...both, gridfinityLabelFont: "Serif" }, { font: "Serif" }],
      [{ ...both, color: "#f0f0f0" }, { color: "#111111" }],
    ] as const) {
      expect(lettersOf(follow([changed, ...labels], both, changed).shapes)).toEqual([expect.objectContaining(letters), expect.objectContaining(letters)]);
    }
    // The bin's colour is the plates' too, also where the letters have a colour of their own.
    const lettered = { ...both, gridfinityLabelColor: "#e03030" };
    const recoloured = { ...lettered, color: "#20a020" };
    const plates = follow([recoloured, ...laidOut(lettered)], lettered, recoloured).shapes.slice(1).map((label) => label.groupedShapes![0].color);
    expect(plates).toEqual(["#20a020", "#20a020"]);
  });

  it("puts a text of its own on a label where it lies, and keeps it when its slot changes but not for a new shelf text", () => {
    const was = binShape({ gridfinityLabelBackText: "M3" });
    const [label] = laidOut(was);
    const moved = { ...label, rotation: 30, x: label.x + 100, elevation: 3 };
    const own = gridfinityLabelWithText(moved, was, builtPlates(was), " Washers ", ids())!;
    expect(own).toMatchObject({ id: label.id, rotation: 30, x: moved.x, z: moved.z, elevation: 3, gridfinityLabelOf: "g", gridfinityLabelShelf: "back", gridfinityLabelOwnText: "Washers" });
    expect(own.groupedShapes![1]).toMatchObject({ kind: "text", text: "Washers" });
    // Only the shelf's text changes: nothing to make again.
    const retexted = binShape({ gridfinityLabelBackText: "M4" });
    expect(follow([retexted, own], was, retexted).shapes[1]).toBe(own);
    const narrow = binShape({ gridfinityLabelBackText: "M4", gridfinityLabelBackWidth: 10 });
    const [, followed] = follow([narrow, own], was, narrow).shapes;
    expect(followed).toMatchObject({ id: label.id, gridfinityLabelOwnText: "Washers" });
    // 10 mm of shelf less the 1.2 behind the slot and 1 in front.
    expect(followed.groupedShapes![0].height).toBeCloseTo(7.8, 9);
    expect(followed.groupedShapes![1]).toMatchObject({ text: "Washers" });
  });

  it("gives a label its shelf's text again when its own is emptied, and leaves letters too small out", () => {
    const bin = binShape({ gridfinityLabelBackText: "M3" });
    const [label] = laidOut(bin);
    const own = gridfinityLabelWithText(label, bin, builtPlates(bin), "Washers", ids())!;
    const shelf = gridfinityLabelWithText(own, bin, builtPlates(bin), "  ", ids())!;
    expect(shelf.gridfinityLabelOwnText).toBeUndefined();
    expect(shelf.groupedShapes![1]).toMatchObject({ text: "M3" });
    // Capitals under 3 mm are left out (#1308): a blank plate that keeps its text, and the text is cut to 24 characters.
    const long = gridfinityLabelWithText(label, bin, builtPlates(bin), "W".repeat(30), ids())!;
    expect(long.gridfinityLabelOwnText).toBe("W".repeat(24));
    expect(long.groupedShapes).toBeUndefined();
    // A slot the bin no longer has: no label to make.
    expect(gridfinityLabelWithText(label, binShape({ gridfinityLabelBack: false, gridfinityLabelFront: true }), builtPlates(bin), "Washers", ids())).toBeNull();
  });

  it("gives the label back as the typing found it when the text comes back to its own, so nothing has changed", () => {
    const bin = binShape({ gridfinityLabelBackText: "M3" });
    const [label] = laidOut(bin);
    // Typed, then emptied again: the label as the field found it, not one made again with fresh ids.
    const typed = gridfinityLabelWithText(label, bin, builtPlates(bin), "Wash", ids(), label)!;
    expect(typed.gridfinityLabelOwnText).toBe("Wash");
    expect(gridfinityLabelWithText(typed, bin, builtPlates(bin), "", ids(), label)).toBe(label);
    // The same text again, as an MCP call can send it, or a space typed after it while typing: the label as it is.
    expect(gridfinityLabelWithText(typed, bin, builtPlates(bin), "Wash ", ids())).toBe(typed);
    expect(gridfinityLabelWithText(typed, bin, builtPlates(bin), "Wash ", ids(), label)).toBe(typed);
    // Its own text, become the shelf's too, typed away and back: the label as the typing found it, text and all.
    const shelfNowWash = binShape({ gridfinityLabelBackText: "Wash" });
    expect(gridfinityLabelWithText(typed, shelfNowWash, builtPlates(shelfNowWash), "Wash", ids(), typed)).toBe(typed);
    // A text cut to 24 characters at a space keeps no space at its end.
    expect(gridfinityLabelWithText(label, bin, builtPlates(bin), "Screws and nuts for the shelf", ids())!.gridfinityLabelOwnText).toBe("Screws and nuts for the");
    // The shelf's own text typed back is no text of its own: the label goes on following its shelf.
    expect(gridfinityLabelWithText(typed, bin, builtPlates(bin), "M3", ids(), label)).toBe(label);
    expect(gridfinityLabelWithText(typed, bin, builtPlates(bin), "M3", ids())!.gridfinityLabelOwnText).toBeUndefined();
  });

  it("leaves a label with parts added to the user: no Text field and no text of its own", () => {
    const bin = binShape({ gridfinityLabelBackText: "M3" });
    const [label] = laidOut(bin);
    expect(gridfinityLabelSlot(label, bin)).toMatchObject({ text: "M3" });
    const added = { ...label, groupedShapes: [...label.groupedShapes!, { ...label.groupedShapes![0], id: "hole", hole: true }] };
    expect(gridfinityLabelSlot(added, bin)).toBeUndefined();
    expect(gridfinityLabelWithText(added, bin, builtPlates(bin), "Washers", ids())).toBeNull();
  });

  it("lays new labels out in front of the ones kept for their own text, not on them", () => {
    const bin = binShape();
    const [label] = laidOut(bin);
    const own = gridfinityLabelWithText(label, bin, builtPlates(bin), "Washers", ids())!;
    const box = boundsForShapes([bin]);
    expect(gridfinityLabelLayout([bin], bin)).toEqual(box);
    // The kept label lies where the first new one would: the new ones start past it.
    expect(gridfinityLabelLayout([bin, own], bin)).toEqual({ ...box, maxZ: boundsForShapes([own]).maxZ });
    // A label that only follows its shelf gives way, so it is no reason to lay them out further off.
    expect(gridfinityLabelLayout([bin, label], bin)).toEqual(box);
  });

  it("makes every label of a slot again, its copies too", () => {
    const was = binShape();
    const [label] = laidOut(was);
    const [copy] = cloneWorkplaneShapesWithFreshIds([{ ...label, x: label.x + 50 }], "copy");
    const narrow = binShape({ gridfinityLabelBackWidth: 10 });
    const scene = follow([narrow, label, copy], was, narrow).shapes;
    expect(scene[1]).toMatchObject({ id: label.id, height: expect.closeTo(7.8, 9) });
    expect(scene[2]).toMatchObject({ id: copy.id, x: copy.x, height: expect.closeTo(7.8, 9) });
  });
});

describe("Gridfinity swappable labels: the setting", () => {
  it("carries the switch to every place that builds or keeps the bin", async () => {
    const shape = binShape();
    const off = binShape({ gridfinityLabelSwap: false });
    // The slot's floor, 1.8 mm under the shelves' top, is in the mesh and the view only with the switch.
    const floorAt = (ys: number[]) => ys.some((y) => Math.abs(y - 39.35) < 0.01);
    const viewYs = (s: WorkplaneShape) => {
      const ys: number[] = [];
      createShapeObject(s, false, undefined, false).traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const position = child.geometry.getAttribute("position");
          for (let i = 0; i < position.count; i += 1) ys.push(position.getY(i));
        }
      });
      return ys;
    };
    expect(floorAt(meshForShape(shape).vertices.map(([, y]) => y))).toBe(true);
    expect(floorAt(meshForShape(off).vertices.map(([, y]) => y))).toBe(false);
    expect(floorAt(viewYs(shape))).toBe(true);
    expect(floorAt(viewYs(off))).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(off));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(off));
    expect(workplaneShapesEqual(shape, off)).toBe(false);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityLabelSwap: true });
    expect(sceneShape(shape)).toMatchObject({ gridfinityLabelSwap: true });
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: { gridfinityLabelSwap: true } });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityLabelSwap: true } }, {})).toMatchObject({ gridfinity: { gridfinityLabelSwap: true } });
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinityLabelSwap: true });
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityLabelSwap: true })).toMatchObject({ gridfinityLabelSwap: true });
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "swap", projectName: "Swap", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject({ gridfinityLabelSwap: true });
    await expect(importLylProject(await save([{ ...shape, gridfinityLabelSwap: "yes" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityLabelSwap must be true or false");
  });

  it("keeps the labels' bin, slot and own text through a scene copy, a comparison, Done in an opened bundle and a project file", async () => {
    const label = { ...binShape({ gridfinityLabelSwap: undefined }), id: "l", gridfinityLabelOf: "g", gridfinityLabelShelf: "back" };
    expect(sceneShape(label)).toMatchObject({ gridfinityLabelOf: "g", gridfinityLabelShelf: "back" });
    expect(workplaneShapesEqual(label, { ...label, gridfinityLabelOf: "h" })).toBe(false);
    expect(workplaneShapesEqual(label, { ...label, gridfinityLabelShelf: "front" })).toBe(false);
    expect(groupLinksOf(label, 2)).toMatchObject({ gridfinityLabelOf: "g", gridfinityLabelShelf: "back" });
    const own = { ...label, gridfinityLabelOwnText: "Washers" };
    expect(sceneShape(own)).toMatchObject({ gridfinityLabelOwnText: "Washers" });
    expect(workplaneShapesEqual(own, label)).toBe(false);
    expect(groupLinksOf(own, 2)).toMatchObject({ gridfinityLabelOwnText: "Washers" });
    const shapes = [binShape(), label];
    const project = (fields: Record<string, unknown>) => exportLylProject({ projectId: "swap", projectName: "Swap", createdAt: 1, modifiedAt: 2, shapes: [binShape(), { ...label, ...fields }], history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await project({}))).shapes[1]).toMatchObject({ gridfinityLabelOf: "g", gridfinityLabelShelf: "back" });
    await expect(importLylProject(await project({ gridfinityLabelShelf: 3 }))).rejects.toThrow(/gridfinityLabelShelf/);
    expect((await importLylProject(await project({ gridfinityLabelOwnText: "Washers" }))).shapes[1]).toMatchObject({ gridfinityLabelOwnText: "Washers" });
    await expect(importLylProject(await project({ gridfinityLabelOwnText: 3 }))).rejects.toThrow(/gridfinityLabelOwnText/);
    await expect(importLylProject(await project({ gridfinityLabelOwnText: "W".repeat(25) }))).rejects.toThrow(/gridfinityLabelOwnText/);
  });
});
