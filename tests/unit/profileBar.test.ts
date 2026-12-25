import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CAD_PROFILE_SHAPE_KINDS, cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { validateCadProfile } from "@/lib/cadProfileSolid";
import { guideSectionForShape } from "@/lib/guideLinks";
import { mcpProfileBarTypeChange } from "@/lib/mcpShapeSettings";
import { printerPlayShapeStart } from "@/lib/printerPlay";
import {
  createProfileBarGeometry,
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
    expect(PROFILE_BAR_TYPES.map(arcs)).toEqual([4, 2, 2, 2, 1, 4, 4]);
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
