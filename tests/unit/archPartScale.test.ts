import { describe, expect, it } from "vitest";
import {
  ARCH_PART_DRAWN_SCALE,
  ARCH_PART_LIMITS,
  ARCH_PART_SCALES,
  archPartModelOf,
  archPartNaturalSize,
  archPartParams,
  archPartProportionPatch,
  archPartScale,
  archPartScalePatch,
  normalizeArchPartScale,
} from "@/lib/archPartShape";
import { ARCH_PART_SCALE_STORAGE_KEY, readArchPartScale, rememberArchPartScale, withArchPartScale } from "@/lib/archPartScaleMemory";
import { archPartModelPatch, archPartSettingsPatch, mcpArchPartFields, mcpArchPartPatch, mcpNamesArchPartFields } from "@/lib/archPartWall";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const MODEL = "rundbogenfenster";

function part(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const natural = archPartNaturalSize({ archPartModel: MODEL, ...overrides });
  return {
    id: "part", name: "Building part", kind: "archPart", color: "#cccccc", x: 0, z: 0, elevation: 0, rotation: 0,
    width: natural.width, depth: natural.depth, height: natural.height, size: Math.max(natural.width, natural.depth),
    archPartModel: MODEL,
    ...overrides,
  } as WorkplaneShape;
}

function fakeStorage(start?: string) {
  const values = new Map<string, string>(start === undefined ? [] : [[ARCH_PART_SCALE_STORAGE_KEY, start]]);
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

describe("a building part's model scale (Discussion #2855)", () => {
  const defaults = archPartModelOf(MODEL).defaults;

  it("offers O, H0, TT and N, the catalogue being drawn at O", () => {
    expect(ARCH_PART_SCALES.map((entry) => `${entry.id} 1:${entry.ratio}`)).toEqual(["O 1:45", "H0 1:87", "TT 1:120", "N 1:160"]);
    expect(ARCH_PART_DRAWN_SCALE).toBe(45);
    expect(archPartScale({})).toBe(45);
  });

  it("keeps a scale as the number behind 1: within its limits, the drawn scale and nonsense as none", () => {
    const [min, max] = ARCH_PART_LIMITS.scale;
    expect(normalizeArchPartScale(87)).toBe(87);
    expect(normalizeArchPartScale(min)).toBe(min);
    expect(normalizeArchPartScale(max)).toBe(max);
    expect(normalizeArchPartScale(min - 1)).toBe(min);
    expect(normalizeArchPartScale(max + 1)).toBe(max);
    expect(normalizeArchPartScale(43.5)).toBe(43.5);
    expect(normalizeArchPartScale(22.504)).toBe(22.5);
    for (const none of [45, 0, -87, Number.NaN, Number.POSITIVE_INFINITY, "87", null, undefined]) expect(normalizeArchPartScale(none), String(none)).toBeUndefined();
  });

  it("builds a part without sizes of its own smaller or larger by the scale", () => {
    const drawn = archPartParams({ archPartModel: MODEL });
    expect([drawn.w, drawn.h, drawn.relief]).toEqual([defaults.w, defaults.h, defaults.relief]);
    const h0 = archPartParams({ archPartModel: MODEL, archPartScale: 87 });
    expect(h0.w).toBeCloseTo((defaults.w * 45) / 87, 2);
    expect(h0.h).toBeCloseTo((defaults.h * 45) / 87, 2);
    expect(h0.relief).toBeCloseTo((defaults.relief * 45) / 87, 2);
    // What is no size of the part as a whole stays: the wall it goes on, the glue gap, the divisions.
    expect([h0.wall, h0.clearance, h0.panes, h0.arch]).toEqual([drawn.wall, drawn.clearance, drawn.panes, drawn.arch]);
    const large = archPartParams({ archPartModel: MODEL, archPartScale: 22.5 });
    expect(large.w).toBeCloseTo(defaults.w * 2, 2);
    // A size set by hand is in millimetres as it stands.
    expect(archPartParams({ archPartModel: MODEL, archPartScale: 87, archPartWidth: 30 }).w).toBe(30);
  });

  it("stays within the limits at the smallest and the largest scale, for every part", () => {
    for (const scale of ARCH_PART_LIMITS.scale) {
      const params = archPartParams({ archPartModel: MODEL, archPartScale: scale });
      expect(params.w).toBeGreaterThanOrEqual(ARCH_PART_LIMITS.width[0]);
      expect(params.w).toBeLessThanOrEqual(ARCH_PART_LIMITS.width[1]);
      expect(params.h).toBeGreaterThanOrEqual(ARCH_PART_LIMITS.height[0]);
      expect(params.h).toBeLessThanOrEqual(ARCH_PART_LIMITS.height[1]);
      expect(params.relief).toBeGreaterThanOrEqual(ARCH_PART_LIMITS.relief[0]);
      expect(params.relief).toBeLessThanOrEqual(ARCH_PART_LIMITS.relief[1]);
    }
  });

  it("takes the sizes set by hand along to another scale and leaves the others to follow by themselves", () => {
    expect(archPartScalePatch({ archPartModel: MODEL }, 87)).toEqual({ archPartScale: 87 });
    const own = archPartScalePatch({ archPartModel: MODEL, archPartWidth: 45, archPartHeight: 90 }, 90);
    expect(own).toEqual({ archPartScale: 90, archPartWidth: 22.5, archPartHeight: 45 });
    // And back again: the scale drawn at is kept as no scale.
    const back = archPartScalePatch({ archPartModel: MODEL, ...own }, 45);
    expect(back).toEqual({ archPartScale: undefined, archPartWidth: 45, archPartHeight: 90 });
    expect("archPartScale" in back).toBe(true);
    // A size that would leave its limits stops at them.
    expect(archPartScalePatch({ archPartModel: MODEL, archPartWidth: 300, archPartRelief: 1 }, 10)).toEqual({ archPartScale: 10, archPartWidth: 400, archPartRelief: 4.5 });
    expect(archPartScalePatch({ archPartModel: MODEL, archPartRelief: 1 }, 500).archPartRelief).toBe(ARCH_PART_LIMITS.relief[0]);
  });

  it("fits the box to the new scale, stretched as much as it was", () => {
    const shape = part();
    const stretched = { ...shape, width: shape.width * 2 };
    const scaled = { ...stretched, ...archPartSettingsPatch(stretched, archPartScalePatch(stretched, 90)) };
    expect(scaled.archPartScale).toBe(90);
    const natural = archPartNaturalSize(scaled);
    expect(natural.width).toBeLessThan(archPartNaturalSize(shape).width * 0.7);
    expect(scaled.width / natural.width).toBeCloseTo(2, 6);
    expect(scaled.height / natural.height).toBeCloseTo(1, 6);
  });

  it("keeps the scale when the part becomes another part of the catalogue", () => {
    const shape = part({ archPartScale: 87, archPartWidth: 30 });
    const other = { ...shape, ...archPartModelPatch(shape, "spitzbogenfenster") };
    expect(other.archPartScale).toBe(87);
    expect(other.archPartWidth).toBeUndefined();
    expect(archPartParams(other).w).toBeCloseTo((archPartModelOf("spitzbogenfenster").defaults.w * 45) / 87, 2);
  });

  it("starts a new part from the library in the scale asked for", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "archPart")!;
    const drawn = makeShapeFromAsset(asset);
    expect(drawn.archPartScale).toBeUndefined();
    const n = makeShapeFromAsset(asset, undefined, { archPartScale: 160 });
    expect(n.archPartScale).toBe(160);
    // Its box is the size the part has by itself at that scale: much smaller, though sills and frames keep a printable width.
    expect(n.width).toBe(archPartNaturalSize({ archPartModel: n.archPartModel, archPartScale: 160 }).width);
    expect(n.width).toBeLessThan(drawn.width / 2);
    expect(makeShapeFromAsset(asset, undefined, { archPartScale: 45 }).archPartScale).toBeUndefined();
    const box = libraryShapeAssets.find((entry) => entry.kind !== "archPart")!;
    expect(makeShapeFromAsset(box, undefined, { archPartScale: 160 }).archPartScale).toBeUndefined();
  });

  it("tells two parts apart by their scale, and saves and opens it", async () => {
    expect(workplaneShapesEqual(part(), { ...part(), archPartScale: 87 })).toBe(false);
    const shapes = [part({ archPartScale: 87 }), part({ id: "own", archPartScale: 100, archPartWidth: 12 })];
    const bytes = await exportLylProject({
      projectId: "p", projectName: "House", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    expect(JSON.stringify(restored.shapes)).toBe(JSON.stringify(shapes.map(canonicalizeShape)));
    expect(restored.shapes.map((shape) => shape.archPartScale)).toEqual([87, 100]);
  });

  it("takes the scale from an assistant within its documented range, the ends included", () => {
    const [min, max] = ARCH_PART_LIMITS.scale;
    expect(mcpNamesArchPartFields({ archPartScale: 87 })).toBe(true);
    expect(mcpArchPartFields({ archPartScale: min }).archPartScale).toBe(min);
    expect(mcpArchPartFields({ archPartScale: max }).archPartScale).toBe(max);
    for (const bad of [min - 0.01, max + 0.01, 0, -87, Number.NaN, "87"]) expect(() => mcpArchPartFields({ archPartScale: bad }), String(bad)).toThrow(/archPartScale must be a number from 10 to 500/);
    const shape = part({ archPartWidth: 45 });
    const scaled = { ...shape, ...mcpArchPartPatch(shape, { archPartScale: 90 }) };
    expect([scaled.archPartScale, scaled.archPartWidth]).toEqual([90, 22.5]);
    // A size given in the same call is taken as given.
    expect(mcpArchPartPatch(shape, { archPartScale: 90, archPartWidth: 30 }).archPartWidth).toBe(30);
    // Back to the scale the catalogue is drawn at.
    const back = { ...scaled, ...mcpArchPartPatch(scaled, { archPartScale: 45 }) };
    expect([back.archPartScale, back.archPartWidth]).toEqual([undefined, 45]);
    // Another part in the same call starts from its own sizes, in the scale given.
    const other = { ...shape, ...mcpArchPartPatch(shape, { archPartModel: "spitzbogenfenster", archPartScale: 160 }) };
    expect([other.archPartScale, other.archPartWidth]).toEqual([160, undefined]);
    // A change that names no scale leaves it alone.
    expect({ ...scaled, ...mcpArchPartPatch(scaled, { archPartPanes: 2 }) }.archPartScale).toBe(90);
  });
});

describe("a building part's width and height with the proportions kept (Discussion #2855)", () => {
  it("takes the other of the two and the relief along by the same factor", () => {
    const fields = { archPartModel: MODEL, archPartWidth: 20, archPartHeight: 30, archPartRelief: 2 };
    expect(archPartProportionPatch(fields, { archPartWidth: 40 })).toEqual({ archPartWidth: 40, archPartHeight: 60, archPartRelief: 4 });
    expect(archPartProportionPatch(fields, { archPartHeight: 15 })).toEqual({ archPartWidth: 10, archPartHeight: 15, archPartRelief: 1 });
  });

  it("starts from the part's own sizes where none is set by hand", () => {
    const params = archPartParams({ archPartModel: MODEL });
    const patch = archPartProportionPatch({ archPartModel: MODEL }, { archPartWidth: params.w * 2 });
    expect(patch.archPartHeight).toBeCloseTo(params.h * 2, 2);
    expect(patch.archPartRelief).toBeCloseTo(params.relief * 2, 2);
  });

  it("stops where the width or the height would leave its limits, the ratio kept", () => {
    const fields = { archPartModel: MODEL, archPartWidth: 100, archPartHeight: 200, archPartRelief: 4 };
    // The height is at its end at twice the size: the width asked for is not reached.
    expect(archPartProportionPatch(fields, { archPartWidth: 400 })).toEqual({ archPartWidth: 200, archPartHeight: 400, archPartRelief: 8 });
    const small = archPartProportionPatch(fields, { archPartHeight: 2 });
    expect([small.archPartWidth, small.archPartHeight]).toEqual([2, 4]);
    // The relief, whose limits are narrower, is only held within them.
    expect(small.archPartRelief).toBe(ARCH_PART_LIMITS.relief[0]);
    expect(archPartProportionPatch({ ...fields, archPartRelief: 10 }, { archPartWidth: 200 }).archPartRelief).toBe(ARCH_PART_LIMITS.relief[1]);
  });

  it("passes on every other change as it is", () => {
    const fields = { archPartModel: MODEL, archPartWidth: 20, archPartHeight: 30 };
    for (const patch of [{ archPartPanes: 2 }, { archPartRelief: 3 }, { archPartWidth: 40, archPartHeight: 40 }, { archPartWidth: undefined }, {}]) expect(archPartProportionPatch(fields, patch)).toBe(patch);
  });
});

describe("the scale kept for the next building part (Discussion #2855)", () => {
  it("has none before one was chosen, and without a storage", () => {
    expect(readArchPartScale(fakeStorage())).toBeUndefined();
    expect(readArchPartScale(null)).toBeUndefined();
  });

  it("keeps the scale chosen, and forgets it at the scale the catalogue is drawn at", () => {
    const storage = fakeStorage();
    rememberArchPartScale(87, storage);
    expect(readArchPartScale(storage)).toBe(87);
    rememberArchPartScale(100, storage);
    expect(readArchPartScale(storage)).toBe(100);
    rememberArchPartScale(undefined, storage);
    expect(readArchPartScale(storage)).toBeUndefined();
    expect(storage.values.size).toBe(0);
    rememberArchPartScale(45, storage);
    expect(storage.values.size).toBe(0);
  });

  it("ignores what is no scale in the storage and brings one outside the limits within them", () => {
    for (const start of ["nonsense", "null", "[87]", '"87"', "-87", "0"]) expect(readArchPartScale(fakeStorage(start)), start).toBeUndefined();
    expect(readArchPartScale(fakeStorage("9000"))).toBe(ARCH_PART_LIMITS.scale[1]);
  });

  it("gives the scale to a new building part only", () => {
    expect(withArchPartScale("archPart", undefined, 87)).toEqual({ archPartScale: 87 });
    expect(withArchPartScale("archPart", { color: "#112233" }, 87)).toEqual({ color: "#112233", archPartScale: 87 });
    const saved = { width: 10 };
    expect(withArchPartScale("box", saved, 87)).toBe(saved);
    expect(withArchPartScale("archPart", saved, undefined)).toBe(saved);
  });
});
