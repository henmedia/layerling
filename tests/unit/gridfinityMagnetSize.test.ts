import { describe, expect, it } from "vitest";
import { GRIDFINITY_BASEPLATE_HEIGHT, GRIDFINITY_FLOOR, gridfinityMagnetHole, gridfinityMagnetSizes, gridfinityPaddingStrips, gridfinityPaddingStripShapes, gridfinityPlan, gridfinityPlatePieces, gridfinityPlateSplit, gridfinityShapePatch, gridfinityTriangles, withoutStaleBaseplateMagnets, type GridfinityShapeFields } from "@/lib/gridfinityGeometry";
import { gridfinityPlateMagnetHintValues } from "@/lib/gridfinityMagnetHint";
import { shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const bin = (fields: Partial<GridfinityShapeFields> = {}): GridfinityShapeFields => ({ width: 41.5, depth: 41.5, height: 25.4, gridfinityType: "bin", gridfinityMagnets: true, ...fields });
const plate = (fields: Partial<GridfinityShapeFields> = {}): GridfinityShapeFields => ({ width: 42, depth: 42, height: 8.6, gridfinityType: "baseplate", gridfinityMagnets: true, ...fields });

/** A closed mesh's volume in mm3. */
function volume(shape: GridfinityShapeFields) {
  return Math.abs(gridfinityTriangles(shape).reduce((sum, [a, b, c]) => sum + a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]), 0) / 6);
}
/** The area of a regular polygon of n sides with this radius over its corners. */
const polygon = (n: number, radius: number) => (n / 2) * radius * radius * Math.sin((2 * Math.PI) / n);

/** How many edges of the mesh have no partner running the other way, in the 32-bit numbers the view keeps. */
function openEdges(shape: GridfinityShapeFields) {
  const edges = new Map<string, number>();
  const key = (p: number[]) => p.map((v) => Math.fround(v)).join(",");
  for (const tri of gridfinityTriangles(shape)) tri.forEach((p, i) => { const edge = `${key(p)}|${key(tri[(i + 1) % 3])}`; edges.set(edge, (edges.get(edge) ?? 0) + 1); });
  return [...edges].filter(([edge, count]) => edges.get(edge.split("|").reverse().join("|")) !== count).length;
}

describe("the size of the magnets in Gridfinity parts (Discussion #2987)", () => {
  it("leaves the holes as they were without a setting: 6.5 mm wide, 2.4 mm deep, round", () => {
    for (const shape of [bin(), plate()]) expect(gridfinityMagnetHole(shape)).toMatchObject({ shape: "round", diameter: 6, height: 2, gap: 0.25, width: 6.5, widest: 6.5, depth: 2.4, tooWide: false, tooTall: false });
  });

  it("gives half a millimetre more with 0.5 mm play, and a press fit below 0", () => {
    expect(gridfinityMagnetHole(bin({ gridfinityMagnetGap: 0.5 })).width).toBeCloseTo(7, 9);
    expect(gridfinityMagnetHole(bin({ gridfinityMagnetGap: -0.1 })).width).toBeCloseTo(5.8, 9);
    expect(gridfinityMagnetHole(bin({ gridfinityMagnetGap: -2 })).gap).toBe(-0.3);
  });

  it("starts a six-sided hole at the Magnet pocket tool's press fit: 5.9 mm over the flat sides, 6.81 over the corners", () => {
    const hole = gridfinityMagnetHole(bin({ gridfinityMagnetShape: "hex" }));
    expect(hole.gap).toBe(-0.05);
    expect(hole.width).toBeCloseTo(5.9, 9);
    expect(hole.widest).toBeCloseTo(6.8127, 4);
  });

  it("keeps 1 mm of wall: 7.6 mm at most in a bin's foot, 8.3 mm in a baseplate's socket", () => {
    expect(gridfinityMagnetHole(bin({ gridfinityMagnetDiameter: 8 }))).toMatchObject({ tooWide: true, width: 7.6, maxWidth: 7.6 });
    expect(gridfinityMagnetHole(plate({ gridfinityMagnetDiameter: 7.8 }))).toMatchObject({ tooWide: false });
    expect(gridfinityMagnetHole(plate({ gridfinityMagnetDiameter: 8 }))).toMatchObject({ tooWide: true, width: 8.3 });
    const hex = gridfinityMagnetHole(bin({ gridfinityMagnetDiameter: 8, gridfinityMagnetShape: "hex" }));
    expect(hex.widest).toBeCloseTo(7.6, 9);
    expect(hex.maxWidth).toBeCloseTo(6.5818, 4);
  });

  it("stops a bin's hole at its foot's top and lets a baseplate grow", () => {
    expect(gridfinityMagnetHole(bin({ gridfinityMagnetHeight: 5 }))).toMatchObject({ tooTall: true, depth: 4.75 });
    expect(gridfinityMagnetHole(plate({ gridfinityMagnetHeight: 5 }))).toMatchObject({ tooTall: false, depth: 5.4 });
    const patch = gridfinityShapePatch(plate({ gridfinityMagnetHeight: 3 }), { magnets: true });
    expect(patch.height).toBeCloseTo(GRIDFINITY_BASEPLATE_HEIGHT + GRIDFINITY_FLOOR + 3.4, 9);
    expect(gridfinityPlan(plate({ gridfinityMagnetHeight: 3, height: 9.6 })).plateFloor).toBeCloseTo(4.6, 9);
  });

  it("keeps Swallowtail's own floor over its key pockets under a shallow magnet: 2.4 mm, 0.4 over the 2 mm pockets", () => {
    const heightOf = (fields: Partial<GridfinityShapeFields>) => gridfinityShapePatch(plate(fields), { magnets: true }).height;
    expect(heightOf({ gridfinitySwallowtail: true, gridfinityMagnetHeight: 0.5 })).toBe(7.4);
    expect(gridfinityPlan(plate({ gridfinitySwallowtail: true, gridfinityMagnetHeight: 0.5, height: 7.4 })).plateFloor).toBe(2.4);
    expect(heightOf({ gridfinitySwallowtail: true, gridfinityMagnetHeight: 1 })).toBe(7.6);
    expect(heightOf({ gridfinityMagnetHeight: 0.5 })).toBe(7.1);
    // The inspector's hints name the floor and height that are built.
    expect(gridfinityPlateMagnetHintValues(plate({ gridfinitySwallowtail: true, gridfinityMagnetHeight: 0.5 }))).toMatchObject({ floor: 2.4, height: 7.4 });
    expect(gridfinityPlateMagnetHintValues(plate({ gridfinityMagnetHeight: 3 }))).toMatchObject({ floor: 4.6, height: 9.6 });
  });

  it("stores a plate, its pieces and its padding strips as tall as the magnet makes them: 9.6 mm with 3 mm", () => {
    const made = canonicalizeShape({ id: "p", name: "plate", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 460, rotation: 0, color: "#4f7fa8", ...plate({ width: 460, depth: 376, height: 5, gridfinityLargePlate: true, gridfinityPaddingLeft: 20, gridfinityPaddingRight: 20, gridfinityPaddingFront: 20, gridfinityPaddingBack: 20, gridfinityMagnetHeight: 3 }) } as WorkplaneShape);
    const bed = { width: 250, depth: 220 };
    const split = gridfinityPlateSplit(made, bed, false, true)!;
    let id = 0;
    const newId = () => `part${(id += 1)}`;
    const pieces = gridfinityPlatePieces(made, split, "Plate", newId, () => []);
    const strips = gridfinityPaddingStripShapes(made, gridfinityPaddingStrips(made, split, bed, false), "Padding", newId, () => []);
    expect(pieces.length).toBeGreaterThan(1);
    expect(strips.length).toBeGreaterThan(1);
    for (const part of [made, ...pieces, ...strips]) {
      expect(part.height).toBe(9.6);
      expect(canonicalizeShape(part).height).toBe(9.6);
      const levels = gridfinityTriangles(part).flat().map((point) => point[1]);
      expect(levels.reduce((top, y) => Math.max(top, y), -Infinity) - levels.reduce((low, y) => Math.min(low, y), Infinity)).toBeCloseTo(9.6, 6);
    }
  });

  it("offers only the common sizes that fit", () => {
    const sizes = (shape: GridfinityShapeFields) => gridfinityMagnetSizes(shape).map((size) => `${size.diameter}x${size.height}`);
    const upTo6 = ["2x1", "3x1", "3x2", "4x2", "5x1", "5x2", "5x3", "6x2", "6x3"];
    expect(sizes(bin())).toEqual(upTo6);
    expect(sizes(plate())).toEqual(upTo6);
    expect(sizes(plate({ gridfinityMagnetGap: 0.15 }))).toEqual([...upTo6, "8x2", "8x3"]);
  });

  it("takes exactly the holes' volume out of the mesh", () => {
    const solid = volume(bin({ gridfinityMagnets: false }));
    expect(solid - volume(bin({ gridfinityMagnetGap: 0.5, gridfinityMagnetHeight: 3 }))).toBeCloseTo(4 * 3.4 * polygon(32, 3.5), 3);
    expect(solid - volume(bin({ gridfinityMagnetShape: "hex" }))).toBeCloseTo(4 * 2.4 * polygon(6, 2.95 / Math.cos(Math.PI / 6)), 3);
  });

  it("keeps a plate closed for a magnet measured in inches, whose height is no whole hundredth of a millimetre", () => {
    for (const [height, tall] of [[3.175, 9.78], [1.5875, 8.19], [2.125, 8.73], [1.333, 7.93]]) {
      const made = gridfinityShapePatch(plate({ width: 84, gridfinityMagnetHeight: height }), { magnets: true });
      expect(made.height).toBe(tall);
      expect(openEdges(plate({ width: 84, height: made.height, gridfinityMagnetHeight: height })), String(height)).toBe(0);
    }
  });

  it("leaves no gap between six-sided holes, whose flat sides lie in one line, at any size", () => {
    for (let tenths = 20; tenths <= 80; tenths += 1) {
      const magnet = { gridfinityMagnetShape: "hex" as const, gridfinityMagnetDiameter: tenths / 10 };
      for (const shape of [bin(magnet), bin({ ...magnet, width: 83.5 }), plate(magnet), bin({ ...magnet, gridfinityHalfGrid: true })]) expect(openEdges(shape), JSON.stringify(shape)).toBe(0);
    }
  });

  it("keeps the magnets of a plate saved lower than today's for a shallower hole", () => {
    const low = { ...plate({ gridfinityMagnetHeight: 1, height: 7.6 }), kind: "gridfinity" };
    expect(withoutStaleBaseplateMagnets(low).gridfinityMagnets).toBe(true);
    expect(withoutStaleBaseplateMagnets({ ...plate({ gridfinityMagnetHeight: 3, height: 9.6 }), kind: "gridfinity" }).gridfinityMagnets).toBe(true);
    expect(withoutStaleBaseplateMagnets({ ...plate({ height: 5 }), kind: "gridfinity" }).gridfinityMagnets).toBe(false);
  });

  it("keeps a press fit in the shape's own defaults", () => {
    const kept = normalizeShapeCustomizations({ gridfinity: { gridfinityMagnetGap: -0.05, gridfinityMagnetShape: "hex" } } as never) as Record<string, { gridfinityMagnetGap?: number; gridfinityMagnetShape?: string }>;
    expect(kept.gridfinity).toMatchObject({ gridfinityMagnetGap: -0.05, gridfinityMagnetShape: "hex" });
  });

  it("names a magnet's settings that change nothing in the AI bridge's answer, and a hole made smaller than asked", () => {
    const made = (fields: Partial<WorkplaneShape>) => ({ id: "a", kind: "gridfinity", width: 41.5, depth: 41.5, height: 25.4, gridfinityType: "bin", ...fields } as WorkplaneShape);
    const note = (params: Partial<WorkplaneShape>, more: Partial<WorkplaneShape> = {}) => idleSettingNote("update_object", params, { object: { id: "a" } }, [made({ ...more, ...params })]);
    expect(note({ gridfinityMagnetDiameter: 5, gridfinityMagnetShape: "hex" })).toBe("gridfinityMagnetDiameter, gridfinityMagnetShape had no effect: this part has no magnet holes, which need gridfinityMagnets: true on a bin or a baseplate without an outline.");
    expect(note({ gridfinityMagnetDiameter: 10 }, { gridfinityType: "baseplate", gridfinityMagnets: true, width: 84, depth: 84, height: 5, gridfinityOutline: [{ x: -42, z: -42 }, { x: 42, z: -42 }, { x: 42, z: 42 }, { x: -42, z: 42 }] })).toContain("gridfinityMagnetDiameter had no effect");
    // A plate's separate padding has no holes, but stands on the plate's floor, which follows the magnet's height.
    expect(note({ gridfinityMagnetDiameter: 10, gridfinityMagnetHeight: 3 }, { gridfinityType: "baseplate", gridfinityMagnets: true, width: 84, depth: 10, gridfinityStrip: { back: [1] } })).toMatch(/^gridfinityMagnetDiameter had no effect/);
    expect(note({ gridfinityMagnetHeight: 3 }, { gridfinityType: "tray", gridfinityMagnets: true })).toContain("gridfinityMagnetHeight had no effect");
    expect(note({ gridfinityMagnetDiameter: 5, gridfinityMagnetHeight: 3 }, { gridfinityMagnets: true })).toBeNull();
    expect(note({ gridfinityMagnetDiameter: 10, gridfinityMagnetHeight: 5 }, { gridfinityMagnets: true })).toBe("The magnet holes are 7.6 mm wide: no wider one leaves 1 mm of wall. The magnet holes are 4.75 mm deep, up to the foot's top: a magnet may be 4.35 mm tall at most.");
    // Left as it was, a magnet too wide is not named again.
    expect(note({ height: 30 }, { gridfinityMagnets: true, gridfinityMagnetDiameter: 10 })).toBeNull();
    const floor = (params: Record<string, unknown>) => idleSettingNote("hollow_object", params, { object: { id: "a" } }, []);
    expect(floor({ gridMagnetGap: 0.1 })).toBe("gridMagnetGap had no effect: the floor has no magnet holes, which need gridCells and gridMagnets: true.");
    expect(floor({ gridCells: 0.4, gridMagnets: true, gridMagnetGap: 0.1 })).toContain("gridMagnetGap had no effect");
    expect(floor({ gridCells: 4, gridMagnets: true, gridMagnetDiameter: 5 })).toBeNull();
    expect(floor({ gridCells: 4, gridMagnets: true, gridMagnetDiameter: 10, gridMagnetHeight: 9 })).toBe("The magnet holes are 8.3 mm wide: no wider one leaves 1 mm of wall.");
    expect(floor({ gridMagnetGap: 0.1, insertKnob: "bar" })).toMatch(/^insertKnob had no effect.* gridMagnetGap had no effect/);
    // An empty text is a field left out.
    expect(mcpShapeParams("hollow_object", { gridMagnetDiameter: "", gridMagnetHeight: " ", gridMagnetGap: "", gridMagnetShape: "" })).toEqual({});
    expect(floor({ gridMagnetDiameter: "", gridMagnetHeight: " ", gridMagnetGap: "", gridMagnetShape: "" })).toBeNull();
  });

  it("carries the four settings to every place that keeps a bin", async () => {
    const settings = { gridfinityMagnetDiameter: 5, gridfinityMagnetHeight: 3, gridfinityMagnetGap: -0.05, gridfinityMagnetShape: "hex" as const };
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    const made = makeShapeFromAsset(asset, undefined, { gridfinityType: "bin", gridfinityMagnets: true, ...settings });
    expect(made).toMatchObject(settings);
    const shape = canonicalizeShape(made);
    for (const other of [{ gridfinityMagnetDiameter: 4 }, { gridfinityMagnetHeight: 2 }, { gridfinityMagnetGap: 0 }, { gridfinityMagnetShape: "round" as const }].map((fields) => ({ ...shape, ...fields }))) {
      expect(workplaneShapesEqual(shape, other)).toBe(false);
      expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(other));
      expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(other));
    }
    expect(sceneShape(shape)).toMatchObject(settings);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(settings);
    expect(shapeDefaultsFromShape(shape)).toMatchObject(settings);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "magnets", projectName: "Magnets", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    await expect(importLylProject(await save([{ ...shape, gridfinityMagnetDiameter: -1 }]))).rejects.toThrow("gridfinityMagnetDiameter is outside the supported range");
    await expect(importLylProject(await save([{ ...shape, gridfinityMagnetShape: "square" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityMagnetShape is invalid");
  });
});
