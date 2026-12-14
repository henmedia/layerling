import { describe, expect, it } from "vitest";
import { isArithmeticInput, parseMeasurementInput } from "@/lib/measurementUnits";
import { cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import { buildDesignFromSelection } from "@/lib/newDesignFromSelection";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { broughtBackShapes } from "@/lib/historyRestore";
import { withBezierHandles, withBezierStartHandle } from "@/lib/sketchBezierHandles";
import { changesLockedOutline } from "@/lib/sketchLock";
import { canTextureSurface, offersSurfaceTexture } from "@/lib/surfaceTextureShape";
import { sweepPathFromParams } from "@/lib/sweepSketch";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/* Antigravity round 33, part D. */

describe("a minus before a fraction (20)", () => {
  it.each([
    ["100 - 10/2", 95],
    ["20-6/2", 17],
    ["2 - 5/8", 1.375],
    ["2 - ½", 1.5],
    ["2 -½", 1.5],
  ])("works out %s as a difference", (text, value) => {
    expect(parseMeasurementInput(text)).toBeCloseTo(value, 10);
    expect(isArithmeticInput(text)).toBe(true);
  });

  it.each([
    ["1-5/8", 1.625],
    ["1 5/8", 1.625],
    ["1⅝", 1.625],
    ["1 ⅝", 1.625],
    ["1-⅝", 1.625],
    ["-1 5/8", -1.625],
    ["5/8", 0.625],
  ])("still reads %s as one inch measure", (text, value) => {
    expect(parseMeasurementInput(text)).toBeCloseTo(value, 10);
    expect(isArithmeticInput(text)).toBe(false);
  });
});


const body = (id: string, extra: Partial<WorkplaneShape> = {}) =>
  ({ id, name: id, kind: "box", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, color: "#888888", ...extra }) as WorkplaneShape;

describe("links to bodies left behind (24)", () => {
  it("drops a copied rib's link to a body that was not copied", () => {
    const [copy] = cloneWorkplaneShapesWithFreshIds([body("rib-1", { supportRibFor: "base-1" })], "copy");
    expect(copy.supportRibFor).toBeUndefined();
  });

  it("drops links to bodies not taken into a new design", () => {
    const shapes = [body("master-1"), body("half-1", { moldOf: { master: "master-1", group: "g", settings: {} }, surfaceFillOf: "master-1" })];
    const made = buildDesignFromSelection({ shapes, selectedIds: ["half-1"], assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: 1 })!;
    expect(made.shapes[0].moldOf).toBeUndefined();
    expect(made.shapes[0].surfaceFillOf).toBeUndefined();
    const both = buildDesignFromSelection({ shapes, selectedIds: ["master-1", "half-1"], assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: 1 })!;
    expect(both.shapes[1].moldOf?.master).toBe("master-1");
  });
});

describe("restored from history (25)", () => {
  it("comes back shown", () => {
    const [back] = broughtBackShapes([body("a", { hidden: true })], ["a"]);
    expect(back.hidden).toBeUndefined();
  });
});

describe("a Bezier side at a locked corner (27)", () => {
  const profile = (): SketchProfile => ({
    points: [{ id: "a", x: 0, z: 0, locked: true }, { id: "b", x: 10, z: 0 }, { id: "c", x: 10, z: 10, locked: true }],
    segments: [],
  } as SketchProfile);

  it("may start or end there without touching the corner", () => {
    const start = withBezierStartHandle(profile(), "a");
    expect(changesLockedOutline(profile(), start)).toBe(false);
    const ended = withBezierHandles(profile(), "c", null, "b");
    expect(ended === null || !changesLockedOutline(profile(), ended)).toBe(true);
    expect(ended?.points.find((point) => point.id === "b")?.handleOut).toEqual({ x: 10, z: 0 });
  });
});

describe("a texture on a reference image or a shape-locked body (22)", () => {
  it("is not offered", () => {
    expect(canTextureSurface(body("img", { imagePlate: { dataUrl: "data:image/png;base64,", mimeType: "image/png", pixelWidth: 1, pixelHeight: 1 } }))).toBe(false);
    expect(offersSurfaceTexture(body("img", { imagePlate: { dataUrl: "data:image/png;base64,", mimeType: "image/png", pixelWidth: 1, pixelHeight: 1 } }))).toBe(false);
    expect(canTextureSurface(body("held", { shapeLocked: true }))).toBe(false);
    expect(canTextureSurface(body("plain"))).toBe(true);
  });
});

describe("what a body built again keeps (23)", () => {
  it("keeps its Gridfinity and vase links and its texture mask", () => {
    const before = body("a", { vasePartOf: "v", gridfinityKeyOf: "k", gridfinityClipOf: "c", gridfinityLabelOf: "l", gridfinityLabelShelf: "back", gridfinityLabelOwnText: "Washers", surfaceTextureMask: "exclude" });
    const kept = carryPreservedShapeMetadata(before, body("a"));
    expect([kept.vasePartOf, kept.gridfinityKeyOf, kept.gridfinityClipOf, kept.gridfinityLabelOf, kept.gridfinityLabelShelf, kept.gridfinityLabelOwnText]).toEqual(["v", "k", "c", "l", "back", "Washers"]);
    expect(kept.surfaceTextureMask).toBe("exclude");
  });
});

describe("MCP sizes (36)", () => {
  it("refuses a sweep path far out", () => {
    expect(() => sweepPathFromParams([[0, 0], [2e6, 0]])).toThrow();
    expect(sweepPathFromParams([[0, 0], [100, 0]])).toHaveLength(2);
  });
});

describe("round 33, second look", () => {
  it("drops a lid's parts that were not taken into the new design", () => {
    const shapes = [body("b1"), body("p1"), body("p2"), body("lid", { lidFor: { body: "b1", options: {}, parts: ["p1", "p2"] } })];
    const made = buildDesignFromSelection({ shapes, selectedIds: ["b1", "p1", "lid"], assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: 1 })!;
    expect(made.shapes.find((shape) => shape.id === "lid")?.lidFor?.parts).toEqual(["p1"]);
  });

  it("does not carry a texture mask onto a textured body or a mesh", () => {
    const mask = body("m", { surfaceTextureMask: "exclude" });
    expect(carryPreservedShapeMetadata(mask, body("m", { kind: "mesh", importedMesh: { positions: new Float32Array(9), baseWidth: 1, baseDepth: 1, baseHeight: 1, triangleCount: 1, sourceFormat: "json" } } as Partial<WorkplaneShape>)).surfaceTextureMask).toBeUndefined();
    expect(carryPreservedShapeMetadata(mask, body("m")).surfaceTextureMask).toBe("exclude");
  });
});
