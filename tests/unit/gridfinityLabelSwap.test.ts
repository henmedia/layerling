import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { createShapeObject, shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { exportColorOrder } from "@/lib/editorBooleans";
import { colorUses } from "@/lib/exportColors";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { meshForShape } from "@/lib/editorMeshCore";
import {
  GRIDFINITY_LIP_HEIGHT,
  GRIDFINITY_SWAP_LABEL_THICKNESS,
  gridfinityCompartmentLabelCell,
  gridfinityCompartmentLabelMaxWidth,
  gridfinityCompartmentPieces,
  gridfinityHasLabelText,
  gridfinityLabelMaxWidth,
  gridfinityLabelPieces,
  gridfinityLabelSlotCuts,
  gridfinityLabelTextPlaces,
  gridfinityPlan,
  gridfinitySceneWithLabels,
  gridfinitySwapLabelPlaces,
  gridfinitySwapLabels,
} from "@/lib/gridfinityGeometry";
import { gridfinityLabelTextLeftOut, gridfinitySwapLabelLetterBox } from "@/lib/gridfinityLabelText";
import { gridfinitySwapLabelShapes } from "@/lib/gridfinitySwapLabelShapes";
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

describe("Gridfinity swappable labels: the slots", () => {
  it("cuts a slot into the back shelf between rails clear of the corners' rounding, 0.4 mm in front of the lip's support", () => {
    const pieces = gridfinityLabelPieces(swap())!;
    expect(pieces.land).toBe(2.6);
    // The room runs to 40.8 - 2.8 = 38 mm either side; the rails take 1.2 mm of it, and the slot starts 0.4 + 0.8 mm out.
    // Its label 0.4 mm shorter at each end, 73.6 - 0.8; 14 mm of shelf less the 1.2 behind the slot and 1 in front.
    expect(pieces.shelves[0].slot).toEqual({ from: -36.8, to: 36.8, back: expect.closeTo(1.2, 9), label: { length: expect.closeTo(72.8, 9), width: expect.closeTo(11.8, 9) } });
    const [under, open] = gridfinityLabelSlotCuts(pieces, pieces.shelves[0]);
    // Under the 0.6 mm lips from 1.8 mm under the top, open at the front past the shelf's 14 mm; between the lips open at the top.
    expect(under[0]).toEqual([-36.8, expect.closeTo(39.35, 9), expect.closeTo(-60.6, 9)]);
    expect(under[1]).toEqual([36.8, expect.closeTo(40.55, 9), expect.closeTo(-46.8, 9)]);
    expect(open[0][0]).toBeCloseTo(-35.8, 9);
    expect(open[1][1]).toBeGreaterThan(41.15);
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

  it("makes each label a 1 mm plate in the bin's colour, with its letters on it in their own colour as a bundle, marked as the bin's", () => {
    const shape = binShape({ gridfinityLabelFront: true, gridfinityLabelBackText: "Screws", gridfinityLabelColor: "#ffffff" });
    const [lettered, plain] = gridfinitySwapLabelShapes(shape, { minX: -41.75, maxZ: 62.75, minY: 0 }, "Swappable label", (() => {
      let n = 0;
      return () => `l${(n += 1)}`;
    })());
    expect(lettered).toMatchObject({ name: "Swappable label", groupOperation: "bundle", gridfinityLabelOf: "g" });
    const [plate, text] = lettered.groupedShapes!;
    expect(plate).toMatchObject({ kind: "box", color: "#4f7fa8", height: GRIDFINITY_SWAP_LABEL_THICKNESS });
    expect(text).toMatchObject({ kind: "text", text: "Screws", color: "#ffffff", textKerning: true, elevation: GRIDFINITY_SWAP_LABEL_THICKNESS });
    expect(plain).toMatchObject({ kind: "box", name: "Swappable label", gridfinityLabelOf: "g", width: expect.closeTo(72.8, 9), depth: expect.closeTo(11.8, 9) });
  });

  it("keeps a label its bin's through Done in an opened bundle", () => {
    const label = { ...binShape(), id: "l", gridfinityLabelOf: "g" };
    expect(groupLinksOf(label, 2)).toMatchObject({ gridfinityLabelOf: "g" });
  });

  it("gives copied labels the copied bin, and a label copied on its own none", () => {
    const label = { ...binShape(), id: "l", gridfinityLabelOf: "g" };
    const [copy, copied] = cloneWorkplaneShapesWithFreshIds([binShape(), label], "copy");
    expect(copied.gridfinityLabelOf).toBe(copy.id);
    expect(cloneWorkplaneShapesWithFreshIds([label], "copy")[0].gridfinityLabelOf).toBeUndefined();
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

  it("keeps the labels' bin through a scene copy, a comparison and a project file", async () => {
    const label = { ...binShape({ gridfinityLabelSwap: undefined }), id: "l", gridfinityLabelOf: "g" };
    expect(sceneShape(label)).toMatchObject({ gridfinityLabelOf: "g" });
    expect(workplaneShapesEqual(label, { ...label, gridfinityLabelOf: "h" })).toBe(false);
    const shapes = [binShape(), label];
    const project = await exportLylProject({ projectId: "swap", projectName: "Swap", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(project)).shapes[1]).toMatchObject({ gridfinityLabelOf: "g" });
  });
});
