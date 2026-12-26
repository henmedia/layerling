import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CAD_PROFILE_SHAPE_KINDS, cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { validateCadProfile } from "@/lib/cadProfileSolid";
import { guideSectionForShape } from "@/lib/guideLinks";
import { mcpProfileBarTypeChange } from "@/lib/mcpShapeSettings";
import { printerPlayShapeStart } from "@/lib/printerPlay";
import {
  createProfileBarGeometry,
  profileBarClearancePatch,
  profileBarDefaultsForType,
  profileBarInsertPatch,
  profileBarInsertSize,
  profileBarIsStretched,
  profileBarStartSize,
  PROFILE_BAR_TYPES,
  profileBarLayout,
  profileBarLoops,
  profileBarOmegaHeight,
  profileBarOmegaPatch,
  profileBarOutline,
  profileBarScaledPatch,
  profileBarSlottedPatch,
  profileBarSlottedSize,
  profileBarStartFields,
  profileBarTypePatch,
  type ProfileBarSection,
  type ProfileBarType,
} from "@/lib/profileBar";
import { makeShapeFromAsset, shapeAssetDefaultDimensions, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { meshForShape } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/** Area of a loop, its sign gone. */
function area(loop: { x: number; y: number }[]) {
  return Math.abs(loop.reduce((sum, p, i) => sum + p.x * loop[(i + 1) % loop.length].y - loop[(i + 1) % loop.length].x * p.y, 0)) / 2;
}

/** Closed mesh: every edge met once each way. Returns its volume. */
function closedVolume(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = flat.getAttribute("position");
  const key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join(",");
  const edges = new Map<string, number>();
  let volume = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    volume += a.dot(b.clone().cross(c)) / 6;
    const keys = [key(i), key(i + 1), key(i + 2)];
    if (new Set(keys).size < 3) continue;
    for (let k = 0; k < 3; k += 1) {
      const forward = `${keys[k]}|${keys[(k + 1) % 3]}`;
      const back = `${keys[(k + 1) % 3]}|${keys[k]}`;
      if (edges.get(back)) edges.set(back, edges.get(back)! - 1);
      else edges.set(forward, (edges.get(forward) ?? 0) + 1);
    }
  }
  expect([...edges.values()].filter((count) => count !== 0)).toEqual([]);
  return volume;
}

function crosses(loop: { x: number; y: number }[]) {
  const side = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 0; i < loop.length; i += 1) {
    for (let j = i + 2; j < loop.length; j += 1) {
      if (i === 0 && j === loop.length - 1) continue;
      const [a, b, c, d] = [loop[i], loop[i + 1], loop[j], loop[(j + 1) % loop.length]];
      if (side(a, b, c) * side(a, b, d) < -1e-12 && side(c, d, a) * side(c, d, b) < -1e-12) return true;
    }
  }
  return false;
}

/** Shortest distance from a point to the loop. */
function distance(point: { x: number; y: number }, loop: { x: number; y: number }[]) {
  return Math.min(...loop.map((a, i) => {
    const b = loop[(i + 1) % loop.length];
    const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / l2));
    return Math.hypot(point.x - a.x - t * (b.x - a.x), point.y - a.y - t * (b.y - a.y));
  }));
}

function section(type: ProfileBarType, width = 20, height = width, extra: Partial<ProfileBarSection> = {}): ProfileBarSection {
  return { ...profileBarStartFields(type, width, height), width, height, ...extra };
}

function bar(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "bar-1", name: "Profile bar", kind: "profileBar", x: 0, z: 0, elevation: 0, size: 60, width: 20, depth: 60, height: 20, rotation: 0, color: "#8794a0", ...extra } as WorkplaneShape;
}

describe("profile bar (Discussion #3039)", () => {
  it.each(PROFILE_BAR_TYPES)("%s: a closed body that fills its frame and holds its section times its length", (type) => {
    for (const [width, height] of [[20, 20], [30, 30], [40, 40], [12, 50], [50, 12], [1, 1]]) {
      const shape = section(type, width, height);
      const [outline, bore] = profileBarLoops(shape);
      expect(crosses(outline)).toBe(false);
      const geometry = createProfileBarGeometry({ ...shape, depth: 60 });
      const volume = closedVolume(geometry);
      expect(volume).toBeCloseTo((area(outline) - (bore ? area(bore) : 0)) * 60, 1);
      const box = geometry.boundingBox!;
      expect([box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z].map((v) => +v.toFixed(4) + 0)).toEqual([-width / 2, width / 2, 0, height, -30, 30]);
    }
  });

  it("has the areas of the plain sections, sharp inside", () => {
    const sharp = { profileBarRadius: 0 };
    const of = (type: ProfileBarType) => area(profileBarLoops(section(type, 20, 30, sharp))[0]);
    expect(of("i")).toBeCloseTo(2 * 20 * 3 + 24 * 3, 6);
    expect(of("t")).toBeCloseTo(20 * 3 + 27 * 3, 6);
    expect(of("u")).toBeCloseTo(20 * 3 + 2 * 27 * 3, 6);
    // A U upside down with two lips that reach 3 mm in beyond the sides.
    expect(of("c")).toBeCloseTo(20 * 3 + 2 * 27 * 3 + 2 * 3 * 3, 6);
    expect(of("z")).toBeCloseTo(2 * 11.5 * 3 + 24 * 3, 6);
    expect(of("l")).toBeCloseTo(20 * 3 + 27 * 3, 6);
    // A root radius adds r² (1 - π/4) in each inner corner.
    expect(area(profileBarLoops(section("i", 20, 30))[0]) - of("i")).toBeCloseTo(4 * 4 * (1 - Math.PI / 4), 1);
  });

  it("starts the usual slotted profiles with their slot, lips, web and bore", () => {
    const rows = ([20, 30, 40] as const).map((size) => {
      const l = profileBarLayout(section("slotted", size));
      return [l.slot, l.flange, l.web, l.bore, l.radius];
    });
    expect(rows).toEqual([[6.2, 1.8, 1.5, 5, 1.5], [8.2, 2, 2, 6.8, 1.5], [10, 4, 2.4, 10, 1.5]]);
    // The slot's chamber: 11 mm wide behind the lips and 6 mm deep on the 20 mm profile.
    const points = profileBarLoops(section("slotted"))[0];
    expect(points.some((p) => Math.abs(p.x - 5.5) < 1e-9 && Math.abs(p.y - 18.2) < 1e-9)).toBe(true);
    expect(points.some((p) => p.x > 0 && Math.abs(p.y - 14) < 1e-9)).toBe(true);
    expect([profileBarSlottedSize(30, 30), profileBarSlottedSize(30, 20)]).toEqual([30, null]);
  });

  it("starts the omega as the 35 mm DIN rail, 7.5 or 15 mm high (Discussion #1959)", () => {
    const rail = (height: number) => profileBarLayout(section("omega", 35, height));
    expect(rail(7.5)).toMatchObject({ slot: 27, web: 1, flange: 1, radius: 0.5, bore: 0 });
    expect(rail(15)).toMatchObject({ slot: 27, web: 1.5, flange: 1.5, radius: 0.5 });
    expect([profileBarOmegaHeight(35, 7.5), profileBarOmegaHeight(35, 15), profileBarOmegaHeight(35, 10), profileBarOmegaHeight(30, 15)]).toEqual([7.5, 15, null, null]);
    // Two flanges of 5 mm, their sheet running into the sides, and a crown of 27 mm on two sides.
    const sharp = profileBarLoops(section("omega", 35, 7.5, { profileBarRadius: 0 }))[0];
    expect(area(sharp)).toBeCloseTo(2 * 5 + 2 * 5.5 + 27, 6);
    // The flanges lie on the plate and it is open below: nothing between the two sides at the bottom.
    expect(sharp.filter((p) => p.y === 0).map((p) => p.x).sort((a, b) => a - b)).toEqual([-17.5, -12.5, 12.5, 17.5]);
    // Where the clearance takes the room below the crown, the hole is closed there.
    expect(profileBarLoops(section("omega", 8, 10, { hole: true, profileBarClearance: 2, profileBarSlot: 6, profileBarWeb: 1, profileBarRadius: 0 }))[0]).toHaveLength(8);
  });

  it.each(PROFILE_BAR_TYPES)("%s: extreme measures stay a body", (type) => {
    for (const value of [0, 0.1, 5, 1000]) {
      for (const hole of [false, true]) {
        for (const clearance of [0, 0.2, 2]) {
          for (const [width, height] of [[20, 20], [8, 60], [60, 8], [2, 2]]) {
            const shape = section(type, width, height, { profileBarWeb: value, profileBarFlange: value, profileBarRadius: value, profileBarSlot: value, profileBarBore: value, profileBarClearance: clearance, hole });
            expect(crosses(profileBarLoops(shape)[0]), JSON.stringify(shape)).toBe(false);
            expect(closedVolume(createProfileBarGeometry({ ...shape, depth: 10 }))).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it.each(PROFILE_BAR_TYPES)("%s: as a hole every side stands off by the clearance, the length stays and no bore is left", (type) => {
    for (const size of [20, 30, 40]) {
      const solid = profileBarLoops(section(type, size))[0];
      const loops = profileBarLoops(section(type, size, size, { hole: true, profileBarClearance: 0.3 }));
      expect(loops).toHaveLength(1);
      expect(area(loops[0])).toBeGreaterThan(area(solid));
      // Measured at the middle of every straight side of the slot, not only at its corners.
      loops[0].forEach((p, i) => {
        const q = loops[0][(i + 1) % loops[0].length];
        if (Math.hypot(q.x - p.x, q.y - p.y) < 1) return;
        expect(distance({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, solid)).toBeCloseTo(0.3, 2);
      });
      const box = createProfileBarGeometry({ ...section(type, size, size, { hole: true, profileBarClearance: 0.3 }), depth: 60 }).boundingBox!;
      expect([box.min.y, box.max.y, box.min.z, box.max.z].map((v) => +v.toFixed(3))).toEqual([-0.3, size + 0.3, -30, 30]);
    }
    // A solid pays no heed to it.
    expect(profileBarLoops(section(type, 20, 20, { profileBarClearance: 1 }))).toEqual(profileBarLoops(section(type)));
  });

  it("gives the kernel the same section: one outline of lines and true arcs along the depth", () => {
    expect(CAD_PROFILE_SHAPE_KINDS.has("profileBar")).toBe(true);
    const arcs = (type: ProfileBarType) => profileBarOutline(section(type)).outline.filter((piece) => piece.kind === "arc").length;
    expect(PROFILE_BAR_TYPES.map(arcs)).toEqual([4, 2, 2, 4, 2, 1, 4, 4, 0]);
    for (const type of PROFILE_BAR_TYPES) {
      for (const hole of [false, true]) {
        const part = cadModifierProfileForShape(bar({ ...section(type), hole } as Partial<WorkplaneShape>));
        expect(part, type).toMatchObject({ kind: "extrusion", height: 60 });
        expect(part!.loops).toHaveLength(type === "slotted" && !hole ? 2 : 1);
        expect(() => validateCadProfile(part!)).not.toThrow();
      }
    }
  });

  it("changes type: walls are kept between the rolled ones, a slotted profile takes the nearest usual size", () => {
    const own = section("i", 24, 33, { profileBarWeb: 5 });
    expect(profileBarTypePatch(own, "t")).toEqual({ profileBarType: "t" });
    expect(profileBarTypePatch(own, "i")).toEqual({});
    expect(profileBarTypePatch(own, "slotted")).toEqual(profileBarSlottedPatch(20));
    expect(profileBarTypePatch(section("slotted", 40), "u")).toMatchObject({ profileBarType: "u", profileBarWeb: 3, profileBarFlange: 3, profileBarSlot: undefined, profileBarBore: undefined });
    expect(profileBarTypePatch(own, "omega")).toEqual(profileBarOmegaPatch(7.5));
    expect(profileBarTypePatch(section("omega", 35, 7.5), "l")).toMatchObject({ profileBarType: "l", profileBarWeb: 3, profileBarSlot: undefined });
  });

  it("keeps its section when stretched", () => {
    expect(profileBarScaledPatch(section("i"), 2, 3)).toMatchObject({ profileBarWeb: 6, profileBarFlange: 9 });
    expect(profileBarScaledPatch(section("u"), 2, 3)).toMatchObject({ profileBarWeb: 9, profileBarFlange: 6 });
    expect(profileBarScaledPatch(section("omega", 35, 7.5), 2, 2)).toMatchObject({ profileBarWeb: 2, profileBarFlange: 2, profileBarRadius: 1, profileBarSlot: 54 });
    const twice = { ...section("slotted"), width: 40, height: 40, ...profileBarScaledPatch(section("slotted"), 2, 2) } as ProfileBarSection;
    expect(profileBarLayout(twice)).toMatchObject({ slot: 12.4, flange: 3.6, web: 3, bore: 10 });
  });

  it("stands in the library, starts from its settings and follows the printer's play", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "profileBar")!;
    const basic = SHAPE_LIBRARY_SECTIONS.find((entry) => entry.id === "basic")!.shapes;
    expect(basic.indexOf("profileBar")).toBe(basic.indexOf("cove") + 1);
    expect(shapeAssetDefaultDimensions("profileBar")).toEqual({ width: 20, depth: 60, height: 20 });
    expect(makeShapeFromAsset(asset)).toMatchObject({ profileBarType: "i", profileBarWeb: 3, profileBarFlange: 3, profileBarRadius: 2, profileBarClearance: 0.2, width: 20, depth: 60, height: 20 });
    expect(makeShapeFromAsset(asset, undefined, { profileBarType: "slotted", width: 30 })).toMatchObject({ width: 30, height: 30, profileBarSlot: 8.2, profileBarBore: 6.8 });
    expect(makeShapeFromAsset(asset, undefined, { profileBarType: "slotted", profileBarBore: 0 })).toMatchObject({ width: 20, height: 20, profileBarBore: 0 });
    expect(makeShapeFromAsset(asset, undefined, { profileBarType: "omega" })).toMatchObject({ width: 35, depth: 60, height: 7.5, profileBarWeb: 1, profileBarSlot: 27 });
    expect(makeShapeFromAsset(asset, undefined, { profileBarType: "omega", height: 15 })).toMatchObject({ width: 35, height: 15, profileBarWeb: 1.5, profileBarFlange: 1.5 });
    expect(normalizeShapeCustomizations({ profileBar: { profileBarType: "omega" } } as never).profileBar?.profileBarType).toBe("omega");
    expect(printerPlayShapeStart("profileBar", 0.15)).toEqual({ profileBarClearance: 0.15 });
    expect(guideSectionForShape(bar() as never)).toBe("profileBar");
    expect(normalizeShapeCustomizations({ profileBar: { profileBarType: "z", profileBarWeb: 2.5, profileBarClearance: 9 } } as never).profileBar).toMatchObject({ profileBarType: "z", profileBarWeb: 2.5, profileBarClearance: 2 });
    expect(normalizeShapeCustomizations({ profileBar: { profileBarType: "q" } } as never).profileBar?.profileBarType).toBeUndefined();
  });

  it("an omega with measures of its own comes back from a saved design as it was", async () => {
    const rail = bar({ ...section("omega", 40, 12, { profileBarWeb: 2.2, profileBarSlot: 29 }) } as Partial<WorkplaneShape>);
    const saved = await exportLylProject({
      projectId: "rail", projectName: "Rail", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [rail], history: [editorHistoryEntry([rail], [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = (await importLylProject(saved)).shapes[0];
    expect(restored).toMatchObject({ profileBarType: "omega", profileBarWeb: 2.2, profileBarSlot: 29 });
    expect(meshForShape(restored)).toEqual(meshForShape(rail));
  });

  it("another type over the AI bridge brings its measures, and what is asked for wins", () => {
    const beam = bar(section("i") as Partial<WorkplaneShape>);
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "slotted" })).toMatchObject({ width: 20, height: 20, profileBarSlot: 6.2 });
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "slotted", width: 40, profileBarBore: 0 })).toMatchObject({ width: 40, height: 40, profileBarSlot: 10, profileBarBore: 0 });
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "omega" })).toMatchObject({ width: 35, height: 7.5, profileBarWeb: 1, profileBarSlot: 27 });
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "omega", height: 15, profileBarFlange: 2 })).toMatchObject({ width: 35, height: 15, profileBarWeb: 1.5, profileBarFlange: 2 });
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "l", profileBarWeb: 4 })).toMatchObject({ profileBarType: "l", profileBarWeb: 4 });
    expect(mcpProfileBarTypeChange(beam, { profileBarWeb: 4 })).toEqual({});
  });
});

const DOUBLE = { ...profileBarSlottedPatch(20, true) } as ProfileBarSection;

/** A profile bar with everything that goes through it taken off, and its section as loops. */
const inner = (shape: ProfileBarSection) => profileBarLoops(shape).slice(1);

describe("the slotted profile of two cells, 20 x 40 mm (Discussion #3039)", () => {
  it("has two slots on each high side, one below and above, two bores and a cavity between the cells", () => {
    expect(DOUBLE).toMatchObject({ width: 20, height: 40, profileBarDouble: true, profileBarSlot: 6.2, profileBarBore: 5 });
    const outline = profileBarLoops({ ...DOUBLE, profileBarRadius: 0 })[0];
    const openings = (side: (p: { x: number; y: number }) => boolean, along: "x" | "y") => outline.filter(side).map((p) => +p[along].toFixed(3)).sort((a, b) => a - b);
    expect(openings((p) => Math.abs(p.x - 10) < 1e-9, "y")).toEqual([0, 6.9, 13.1, 26.9, 33.1, 40]);
    expect(openings((p) => Math.abs(p.x + 10) < 1e-9, "y")).toEqual([0, 6.9, 13.1, 26.9, 33.1, 40]);
    expect(openings((p) => Math.abs(p.y - 40) < 1e-9, "x")).toEqual([-10, -3.1, 3.1, 10]);
    expect(openings((p) => Math.abs(p.y) < 1e-9, "x")).toEqual([-10, -3.1, 3.1, 10]);
    expect(profileBarOutline(DOUBLE).bores.map(({ x, z, r }) => [x, z, r])).toEqual([[0, 10, 2.5], [0, 30, 2.5]]);
    expect(profileBarOutline(DOUBLE).cavity).toHaveLength(8);
    // Its upper slot is that of the 20 mm profile, 20 mm higher.
    const single = profileBarLoops(section("slotted"))[0];
    for (const p of single.filter((q) => q.y > 10.001)) expect(distance({ x: p.x, y: p.y + 20 }, profileBarLoops(DOUBLE)[0])).toBeLessThan(1e-9);
  });

  it("is a closed body, and as a hole one loop without the pins of bores and cavity", () => {
    for (const extra of [{}, { profileBarBore: 0 }, { width: 30, height: 60 }, { width: 40, height: 40 }, { width: 8, height: 90 }]) {
      for (const value of [undefined, 0, 1000]) {
        const own = value === undefined ? {} : { profileBarWeb: value, profileBarFlange: value, profileBarRadius: value, profileBarSlot: value, profileBarBore: value };
        const shape = { ...DOUBLE, ...own, ...extra } as ProfileBarSection;
        const [outline, ...holes] = profileBarLoops(shape);
        expect(crosses(outline)).toBe(false);
        for (const hole of holes) for (const p of hole) expect(distance(p, outline), JSON.stringify(shape)).toBeGreaterThan(0.05);
        expect(closedVolume(createProfileBarGeometry({ ...shape, depth: 60 }))).toBeCloseTo((area(outline) - holes.reduce((sum, hole) => sum + area(hole), 0)) * 60, 0);
      }
    }
    expect(inner(DOUBLE)).toHaveLength(3);
    const hole = profileBarLoops({ ...DOUBLE, hole: true, profileBarClearance: 0.3 });
    expect(hole).toHaveLength(1);
    const solid = profileBarLoops(DOUBLE)[0];
    hole[0].forEach((p, i) => {
      const q = hole[0][(i + 1) % hole[0].length];
      if (Math.hypot(q.x - p.x, q.y - p.y) >= 1) expect(distance({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, solid)).toBeCloseTo(0.3, 2);
    });
  });

  it("leaves a bar of 20 x 40 mm made before it as it was: one cell, stretched", () => {
    const old = { profileBarType: "slotted", width: 20, height: 40, profileBarWeb: 1.5, profileBarFlange: 1.8, profileBarRadius: 1.5, profileBarSlot: 6.2, profileBarBore: 5 } as ProfileBarSection;
    const outline = profileBarLoops({ ...old, profileBarRadius: 0 })[0];
    // One slot on the high side, in its middle.
    expect(outline.filter((p) => Math.abs(p.x - 10) < 1e-9).map((p) => +p.y.toFixed(3)).sort((a, b) => a - b)).toEqual([0, 16.9, 23.1, 40]);
    expect(inner(old)).toHaveLength(1);
    expect(profileBarIsStretched(old, DOUBLE)).toBe(false);
  });

  it("starts twice as high as wide, keeps its cells when stretched and loses them with another size or type", () => {
    const start = (asked: Parameters<typeof profileBarStartSize>[0]) => { const { width, height } = profileBarStartSize({ profileBarType: "slotted", profileBarDouble: true, ...asked }); return [width, height]; };
    expect([start({}), start({ width: 30 }), start({ height: 40 })]).toEqual([[20, 40], [30, 60], [20, 40]]);
    const asset = toolbarShapeAssets.find((entry) => entry.id === "profileBar")!;
    expect(makeShapeFromAsset(asset, undefined, { profileBarType: "slotted", profileBarDouble: true })).toMatchObject({ width: 20, height: 40, profileBarDouble: true, profileBarSlot: 6.2 });
    expect(makeShapeFromAsset(asset, undefined, { profileBarType: "i", profileBarDouble: true }).profileBarDouble).toBeUndefined();
    // Up to 30 mm a chamber is the same share of its side, as on one cell.
    const twice = { ...DOUBLE, width: 28, height: 56, ...profileBarScaledPatch(DOUBLE, 1.4, 1.4) } as ProfileBarSection;
    expect(profileBarIsStretched(DOUBLE, twice)).toBe(true);
    expect(profileBarIsStretched(DOUBLE, { ...twice, height: 40 })).toBe(false);
    const cleared = (patch: Partial<WorkplaneShape>) => "profileBarDouble" in patch && patch.profileBarDouble === undefined;
    expect([profileBarSlottedPatch(30), profileBarTypePatch(DOUBLE, "i"), profileBarTypePatch(DOUBLE, "omega"), profileBarTypePatch(DOUBLE, "insert")].map(cleared)).toEqual([true, true, true, true]);
    expect(profileBarDefaultsForType({ profileBarType: "slotted", profileBarDouble: true }, "u").profileBarDouble).toBeUndefined();
    expect(normalizeShapeCustomizations({ profileBar: { profileBarType: "slotted", profileBarDouble: true } } as never).profileBar).toMatchObject({ profileBarDouble: true });
  });
});

describe("the insert for the slots of the slotted profile (Discussion #3039)", () => {
  const insert = (size: 20 | 30 | 40, clearance = 0.2) => ({ ...profileBarInsertPatch(size, clearance), profileBarClearance: clearance }) as ProfileBarSection;
  /** The insert as it sits in the slot on top of a profile: turned over it has its flange below already, so it is only raised. */
  const seated = (shape: ProfileBarSection, top: number) => profileBarLoops(shape)[0].map((p) => ({ x: p.x, y: p.y + top - shape.height }));
  const within = (p: { x: number; y: number }, loop: { x: number; y: number }[]) => loop.reduce((odd, a, i) => {
    const b = loop[(i + 1) % loop.length];
    return (a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !odd : odd;
  }, false);

  it.each([[20, false], [30, false], [40, false], [20, true]] as const)("%i mm (two cells: %s): lies in the slot with the clearance all round and closes it flush", (size, double) => {
    const profile = profileBarSlottedPatch(size, double) as ProfileBarSection;
    const outline = profileBarLoops(profile)[0];
    for (const clearance of [0.1, 0.2, 0.3]) {
      const loop = seated(insert(size, clearance), profile.height);
      expect(Math.max(...loop.map((p) => p.y))).toBeCloseTo(profile.height, 9);
      const samples = loop.flatMap((p, i) => { const q = loop[(i + 1) % loop.length]; return Array.from({ length: 40 }, (_, k) => ({ x: p.x + ((q.x - p.x) * k) / 40, y: p.y + ((q.y - p.y) * k) / 40 })); });
      const gaps = samples.map((p) => distance(p, outline));
      expect(Math.min(...gaps)).toBeCloseTo(clearance, 6);
      expect(samples.filter((p) => p.y < profile.height - 1e-6 && within(p, outline))).toEqual([]);
      // Its flange is wider than the opening, so it cannot fall out.
      expect(insert(size, clearance).width).toBeGreaterThan(profileBarLayout(profile).slot + 2);
    }
  });

  it("takes the size of the profile it fits, and goes back and forth with it", () => {
    expect(insert(20)).toMatchObject({ width: 10.6, height: 3.2, profileBarWeb: 5.8, profileBarFlange: 1.2, profileBarRadius: 0 });
    for (const size of [20, 30, 40] as const) {
      expect(profileBarInsertSize(insert(size, 0.35).width, insert(size, 0.35).height, 0.35)).toBe(size);
      expect(profileBarTypePatch(section("slotted", size), "insert")).toMatchObject({ width: insert(size).width, height: insert(size).height });
      expect(profileBarTypePatch(insert(size), "slotted")).toMatchObject({ width: size, height: size });
    }
    expect(profileBarInsertSize(12, 3.2, 0.2)).toBeNull();
    expect(profileBarTypePatch(insert(20), "i")).toMatchObject({ profileBarType: "i", width: 20, height: 20, profileBarWeb: 3 });
    const asset = toolbarShapeAssets.find((entry) => entry.id === "profileBar")!;
    expect(makeShapeFromAsset(asset, undefined, { profileBarType: "insert", profileBarClearance: 0.3 })).toMatchObject({ width: 10.4, height: 3.3, profileBarWeb: 5.6, profileBarClearance: 0.3 });
    expect(makeShapeFromAsset(asset, undefined, { profileBarType: "insert", width: 16.1 })).toMatchObject({ width: 16.1, height: 4.6, profileBarWeb: 7.8 });
  });

  it("changes its size with the clearance, on its own measures too; as a hole only the clearance changes", () => {
    for (const size of [20, 30, 40] as const) {
      expect({ ...insert(size), ...profileBarClearancePatch(insert(size), 0.45) }).toMatchObject(profileBarInsertPatch(size, 0.45));
    }
    const own = { ...insert(20), width: 12, profileBarWeb: 5 };
    expect(profileBarClearancePatch(own, 0.3)).toMatchObject({ width: 11.8, profileBarWeb: 4.8, height: 3.3 });
    // There and back again.
    expect({ ...own, ...profileBarClearancePatch({ ...own, ...profileBarClearancePatch(own, 0.7) } as ProfileBarSection, 0.2) }).toMatchObject({ width: 12, profileBarWeb: 5, height: 3.2, profileBarClearance: 0.2 });
    // The neck keeps a wall.
    expect(profileBarClearancePatch({ ...own, profileBarWeb: 1 }, 2)).toMatchObject({ profileBarClearance: 0.5, profileBarWeb: 0.4 });
    expect(profileBarClearancePatch({ ...own, hole: true }, 0.7)).toEqual({ profileBarClearance: 0.7 });
    expect(profileBarClearancePatch(section("t"), 0.7)).toEqual({ profileBarClearance: 0.7 });
    // As a hole it has the width of the slot and its chamber again.
    const cut = profileBarLoops({ ...insert(30, 0.3), hole: true })[0].map((p) => p.x);
    expect(Math.max(...cut)).toBeCloseTo(16.5 / 2, 9);
    expect(cut.some((x) => Math.abs(x - 4.1) < 1e-9)).toBe(true);
  });

  it("is reached over the AI bridge, with its size, and so are the two cells", () => {
    const beam = bar(section("i") as Partial<WorkplaneShape>);
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "insert" })).toMatchObject({ width: 10.6, height: 3.2, profileBarWeb: 5.8 });
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "insert", width: 19.6, profileBarClearance: 0.2 })).toMatchObject({ width: 19.6, height: 7.4, profileBarWeb: 9.6 });
    expect(mcpProfileBarTypeChange(bar(section("slotted", 40) as Partial<WorkplaneShape>), { profileBarType: "insert" })).toMatchObject({ width: 19.6, height: 7.4 });
    expect(mcpProfileBarTypeChange(bar(insert(20) as Partial<WorkplaneShape>), { profileBarClearance: 0.3 })).toMatchObject({ width: 10.4, height: 3.3, profileBarClearance: 0.3 });
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "slotted", profileBarDouble: true })).toMatchObject({ width: 20, height: 40, profileBarDouble: true, profileBarSlot: 6.2 });
    const slotted = bar(section("slotted") as Partial<WorkplaneShape>);
    expect(mcpProfileBarTypeChange(slotted, { profileBarDouble: true })).toMatchObject({ width: 20, height: 40 });
    expect(mcpProfileBarTypeChange(bar(DOUBLE as Partial<WorkplaneShape>), { profileBarDouble: false })).toMatchObject({ width: 20, height: 20 });
    expect(mcpProfileBarTypeChange(slotted, { profileBarDouble: true, height: 60 })).toMatchObject({ width: 30, height: 60 });
    // One cell is the field left out, not a false that would pass for a setting of its own.
    for (const target of [slotted, bar(DOUBLE as Partial<WorkplaneShape>)]) {
      const change = mcpProfileBarTypeChange(target, { profileBarDouble: false });
      expect("profileBarDouble" in change && change.profileBarDouble === undefined).toBe(true);
    }
  });

  it("both come back from the saved defaults in the size they had", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "profileBar")!;
    for (const shape of [DOUBLE, { ...DOUBLE, height: 20 }, { ...DOUBLE, width: 40, height: 40 }, insert(20), insert(40, 0.35), { ...insert(30), width: 20 }]) {
      const kept = shapeDefaultsFromShape({ ...makeShapeFromAsset(asset), ...shape } as WorkplaneShape)!;
      const { width, height, profileBarDouble, profileBarClearance = 0.2 } = shape;
      const made = makeShapeFromAsset(asset, undefined, kept);
      expect(made).toMatchObject({ width, height, profileBarType: shape.profileBarType, profileBarClearance, profileBarWeb: shape.profileBarWeb });
      expect(made.profileBarDouble).toBe(profileBarDouble);
    }
  });

  it("both come back from a saved design as they were", async () => {
    const shapes = [bar({ ...DOUBLE, id: "double" } as Partial<WorkplaneShape>), bar({ ...insert(30, 0.3), id: "insert" } as Partial<WorkplaneShape>)];
    const saved = await exportLylProject({
      projectId: "slots", projectName: "Slots", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = (await importLylProject(saved)).shapes;
    expect(restored.map(meshForShape)).toEqual(shapes.map(meshForShape));
    expect(restored[0].profileBarDouble).toBe(true);
  });
});

describe("the C purlin (Discussion #3082)", () => {
  const purlin = (extra: Partial<ProfileBarSection> = {}) => section("c", 20, 20, extra);
  const sharp = (extra: Partial<ProfileBarSection> = {}) => profileBarLoops(purlin({ profileBarRadius: 0, ...extra }))[0];
  const at = (loop: { x: number; y: number }[], y: number) => loop.filter((p) => Math.abs(p.y - y) < 1e-9).map((p) => +p.x.toFixed(6)).sort((a, b) => a - b);

  it("stands on its two lips, open below, the web on top", () => {
    expect(profileBarLayout(purlin())).toMatchObject({ web: 3, flange: 3, slot: 6, radius: 2 });
    const loop = sharp();
    expect(loop).toHaveLength(12);
    expect(at(loop, 0)).toEqual([-10, -4, 4, 10]);
    expect(at(loop, 3)).toEqual([-7, -4, 4, 7]);
    expect(at(loop, 17)).toEqual([-7, 7]);
    expect(at(loop, 20)).toEqual([-10, 10]);
  });

  it("measures a lip from the outside: as long as the side is thick nothing of it reaches in", () => {
    const channel = profileBarLoops(section("u", 20, 20, { profileBarRadius: 0 }))[0];
    for (const lip of [0, 1, 3]) {
      expect(profileBarLayout(purlin({ profileBarSlot: lip })).slot).toBe(3);
      expect(sharp({ profileBarSlot: lip })).toHaveLength(8);
      expect(area(sharp({ profileBarSlot: lip }))).toBeCloseTo(area(channel), 9);
    }
    // The longest leaves a tenth of the width open.
    expect(profileBarLayout(purlin({ profileBarSlot: 100 })).slot).toBe(9);
    expect(at(sharp({ profileBarSlot: 100 }), 0)).toEqual([-10, -1, 1, 10]);
  });

  it("a short lip takes a smaller radius, the corners below the web keep theirs", () => {
    const radii = (lip: number) => profileBarOutline(purlin({ profileBarSlot: lip })).outline.flatMap((piece) => (piece.kind === "arc" ? [+piece.r.toFixed(6)] : []));
    expect(radii(6)).toEqual([2, 2, 2, 2]);
    expect(radii(4)).toEqual([0.95, 2, 2, 0.95]);
    expect(radii(3)).toEqual([2, 2]);
  });

  it("as a hole it is closed where the clearance leaves no opening or no room inside, so no loose core stays", () => {
    const hole = (extra: Partial<ProfileBarSection>) => sharp({ hole: true, ...extra });
    expect(hole({ profileBarClearance: 0.3 })).toHaveLength(12);
    expect(hole({ profileBarClearance: 1, profileBarSlot: 9 })).toHaveLength(4);
    expect(profileBarLoops(section("c", 40, 8, { hole: true, profileBarClearance: 1.5, profileBarRadius: 0 }))[0]).toHaveLength(4);
    // Without lips it is open below at any clearance.
    expect(hole({ profileBarClearance: 2, profileBarSlot: 3 })).toHaveLength(8);
  });

  it("shares its walls with the other rolled sections, and only its lips come and go", () => {
    const own = section("u", 24, 33, { profileBarWeb: 5, profileBarFlange: 4 });
    expect(profileBarTypePatch(own, "c")).toEqual({ profileBarType: "c", profileBarSlot: 6 });
    const back = profileBarTypePatch({ ...own, ...profileBarTypePatch(own, "c") } as ProfileBarSection, "u");
    expect(back).toEqual({ profileBarType: "u", profileBarSlot: undefined });
    expect("profileBarSlot" in back).toBe(true);
    expect(profileBarTypePatch(section("omega", 35, 7.5), "c")).toMatchObject({ profileBarType: "c", profileBarWeb: 3, profileBarSlot: 6 });
    expect(profileBarTypePatch(purlin({ profileBarSlot: 8 }), "omega")).toEqual(profileBarOmegaPatch(7.5));
    // A wall thickness saved for a U holds for a C too, its lips start at their own length.
    expect(profileBarDefaultsForType({ profileBarType: "u", profileBarWeb: 4 }, "c")).toEqual({ profileBarType: "c", profileBarWeb: 4 });
    // A lip saved for a C goes with it: it does not wait behind a U for the next C.
    const left = profileBarDefaultsForType({ profileBarType: "c", profileBarWeb: 4, profileBarSlot: 8 }, "u");
    expect(left).toEqual({ profileBarType: "u", profileBarWeb: 4 });
    expect("profileBarSlot" in left).toBe(true);
    expect(profileBarDefaultsForType({ profileBarType: "c", profileBarSlot: 8 }, "c").profileBarSlot).toBe(8);
  });

  it("is stretched with its lips, evenly as the same body", () => {
    const from = purlin();
    const to = (x: number, y: number) => ({ ...from, width: 20 * x, height: 20 * y, ...profileBarScaledPatch(from, x, y) }) as ProfileBarSection;
    expect(to(2, 2)).toMatchObject({ profileBarWeb: 6, profileBarFlange: 6, profileBarSlot: 12, profileBarRadius: 4 });
    expect(profileBarIsStretched(from, to(2, 2))).toBe(true);
    // Sides and lips have one thickness: stretched one way only, it is no bar any more.
    expect(profileBarIsStretched(from, to(2, 1))).toBe(false);
  });

  it("is made from the library, the saved defaults and the AI bridge with its lips, and comes back from a design", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "profileBar")!;
    expect(makeShapeFromAsset(asset, undefined, { profileBarType: "c" })).toMatchObject({ width: 20, height: 20, profileBarWeb: 3, profileBarSlot: 6 });
    expect(normalizeShapeCustomizations({ profileBar: { profileBarType: "c", profileBarSlot: 7 } } as never).profileBar).toMatchObject({ profileBarType: "c", profileBarSlot: 7 });
    const own = bar({ ...section("c", 40, 24, { profileBarFlange: 2, profileBarSlot: 8 }) } as Partial<WorkplaneShape>);
    const kept = shapeDefaultsFromShape({ ...makeShapeFromAsset(asset), ...own } as WorkplaneShape)!;
    expect(makeShapeFromAsset(asset, undefined, kept)).toMatchObject({ width: 40, height: 24, profileBarType: "c", profileBarFlange: 2, profileBarSlot: 8 });
    const beam = bar(section("i") as Partial<WorkplaneShape>);
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "c" })).toMatchObject({ profileBarType: "c", profileBarSlot: 6 });
    expect(mcpProfileBarTypeChange(beam, { profileBarType: "c", width: 40, profileBarSlot: 9 })).toMatchObject({ width: 40, profileBarSlot: 9 });
    const saved = await exportLylProject({
      projectId: "purlin", projectName: "Purlin", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [own], history: [editorHistoryEntry([own], [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = (await importLylProject(saved)).shapes[0];
    expect(restored).toMatchObject({ profileBarType: "c", profileBarFlange: 2, profileBarSlot: 8 });
    expect(meshForShape(restored)).toEqual(meshForShape(own));
  });
});
